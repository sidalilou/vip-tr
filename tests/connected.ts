import {randomBytes, scryptSync} from "node:crypto";
import {existsSync} from "node:fs";
import {spawn} from "node:child_process";
import {chromium,expect} from "@playwright/test";
import {buildApp} from "../apps/api/src/server";

if(process.env.CI!=="true" || new URL(process.env.DATABASE_URL ?? "").hostname!=="localhost" ||
   process.env.NEXT_PUBLIC_API_URL!=="http://127.0.0.1:3001"){
  throw new Error("Run only in CI against the disposable PostgreSQL service and local API.");
}

const password=randomBytes(24).toString("hex");
const salt=randomBytes(16).toString("hex");
process.env.ADMIN_PASSWORD_HASH=`scrypt$${salt}$${scryptSync(password,salt,64).toString("hex")}`;
process.env.CORS_ORIGINS="http://127.0.0.1:3000";
delete process.env.SMTP_HOST;
const api=buildApp();
await api.listen({host:"127.0.0.1",port:3001});
const web=spawn(process.execPath,["../../node_modules/next/dist/bin/next","start","-H","127.0.0.1"],{
  cwd:"apps/web",stdio:"inherit",env:{PATH:process.env.PATH,NODE_ENV:"production"},
});
try{
  const origin="http://127.0.0.1:3000";
  await expect.poll(async()=>fetch(origin).then(r=>r.status,()=>0),{timeout:30000}).toBe(200);
  const browser=await chromium.launch({executablePath:existsSync("/usr/bin/google-chrome")?"/usr/bin/google-chrome":undefined});
  try{
    const guest=await browser.newPage({viewport:{width:390,height:844}});
    await guest.goto(`${origin}/book`);
    await guest.getByLabel("Airport pickup",{exact:true}).check();
    await guest.getByLabel("Airline",{exact:true}).fill("United");
    await guest.getByPlaceholder("Address or airport").fill("SFO");
    await guest.getByRole("option",{name:/International Airport \(SFO\)/}).click();
    await guest.getByPlaceholder("Destination address").fill("Union Sq");
    await guest.getByRole("option",{name:/Union Square/}).click();
    await guest.getByPlaceholder("UA1420").fill("UA1420");
    await guest.locator('input[type="datetime-local"]').fill("2099-11-18T15:15");
    await guest.getByLabel("Passengers",{exact:true}).fill("8");
    await guest.getByLabel("Large bags",{exact:true}).fill("8");
    await guest.getByLabel("Contact name").fill("Test guest");
    await guest.getByLabel("Phone",{exact:true}).fill("+1 555 555 0100");
    await guest.getByLabel("Email",{exact:true}).fill("test@example.invalid");
    await guest.getByRole("button",{name:"Review summary"}).click();
    await guest.getByRole("button",{name:"Submit request"}).click();
    const receipt=guest.getByRole("heading",{name:/^VIP-[0-9A-F]{32}$/});
    await expect(receipt).toBeVisible();
    const reference=await receipt.innerText();
    const staff=await browser.newPage();
    await staff.goto(`${origin}/dispatch`);
    await staff.getByLabel("Password").fill(password);
    await staff.getByRole("button",{name:"Sign in"}).click();
    await staff.getByText(reference,{exact:true}).click();
    await staff.getByLabel("Quote (USD cents)").fill("18000");
    await staff.getByRole("button",{name:"Save quote"}).click();
    const confirm=staff.getByRole("button",{name:"Confirm"});
    await expect(confirm).toBeDisabled();
    await staff.getByLabel(/I verified this vehicle/).check();
    await confirm.click();
    await expect(staff.getByRole("button",{name:"Complete"})).toBeVisible();
    await guest.getByRole("link",{name:"Check my trip"}).click();
    await guest.getByLabel("Private reference").fill(reference);
    await guest.getByLabel("Booking email").fill("test@example.invalid");
    await guest.getByRole("button",{name:"View trip"}).click();
    await expect(guest.getByText("Confirmed · Scheduled")).toBeVisible();
    await expect(guest.getByText("Quote: 180.00 USD")).toBeVisible();
    await expect(guest.getByText(/Internal notes/)).toHaveCount(0);
    await guest.getByLabel("Message",{exact:true}).fill("Waiting in arrivals");
    await guest.getByRole("button",{name:"Send message"}).click();
    await expect(guest.getByText(/Waiting in arrivals/)).toBeVisible();
    await staff.getByRole("button",{name:"Reload trip & messages"}).click();
    await expect(staff.getByText(/Waiting in arrivals/)).toBeVisible();
    await staff.getByLabel("Message",{exact:true}).fill("Meet near the exit");
    await staff.getByRole("button",{name:"Send message"}).click();
    await expect(staff.getByText(/Meet near the exit/)).toBeVisible();
    await staff.getByLabel("Chauffeur display name").fill("Example chauffeur");
    await staff.getByLabel("Vehicle ID (private)").fill("Private-01");
    await staff.getByRole("button",{name:"Assign vehicle & chauffeur"}).click();
    for(const status of ["Driver en route","Arrived at pickup","Passenger onboard"]){
      await staff.getByRole("button",{name:`Mark: ${status}`}).click();
      await expect(staff.getByRole("heading",{name:status})).toBeVisible();
    }
    await guest.getByRole("button",{name:"Refresh trip"}).click();
    await expect(guest.getByText(/Meet near the exit/)).toBeVisible();
    await expect(guest.getByText(/Passenger onboard/)).toBeVisible();
    await expect(guest.getByText(/Private-01/)).toHaveCount(0);
    await staff.getByRole("button",{name:"Complete",exact:true}).click();
    await expect(staff.getByRole("button",{name:"Complete",exact:true})).toHaveCount(0);
    await guest.getByRole("button",{name:"Refresh trip"}).click();
    await guest.getByLabel("Rate the chauffeur").selectOption("5");
    await guest.getByLabel("Simulated tip").selectOption("15");
    await guest.getByRole("button",{name:"Send feedback"}).click();
    await expect(guest.getByText(/Rating: 5\/5 · Simulated tip: 15%/)).toBeVisible();
    await staff.getByRole("button",{name:"Reload trip & messages"}).click();
    await expect(staff.getByText(/Chauffeur rating: 5\/5/)).toBeVisible();
  }finally{await browser.close()}
}finally{
  web.kill();
  await api.close();
}
