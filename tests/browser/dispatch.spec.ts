import{test,expect}from"@playwright/test";
test("dispatch can log in and confirm a quoted request",async({page})=>{
 const booking={id:"1",reference:"VIP-TEST",status:"QUOTED",input:{service:"TRANSFER",pickup:"SFO",destination:"San Francisco",flightNumber:"UA1420",pickupLocal:"2026-11-18T15:15",timezone:"America/Los_Angeles",endLocal:"",stops:[],passengers:8,luggage:8,vehicleId:"sprinter",contactName:"Test Guest",phone:"+1 555 555 0100",email:"guest@example.com",company:"",notes:""},vehicle:{id:"sprinter",name:"Executive Sprinter",passengers:14,largeBags:14,amenities:[]},quoteCents:120000,currency:"USD",version:2,internalNotes:"",availabilityCheckedAt:null,createdAt:new Date().toISOString(),notifications:[]};
 await page.route("**/api/admin/login",route=>route.fulfill({json:{ok:true},status:200}));
 await page.route("**/api/admin/bookings*",route=>route.fulfill({json:[booking],status:200}));
 await page.route("**/api/admin/bookings/1",route=>route.fulfill({json:booking,status:200}));
 await page.goto("/dispatch");await page.getByLabel("Password").fill("test-password");await page.getByRole("button",{name:"Sign in"}).click();
 await expect(page.getByText("VIP-TEST")).toBeVisible();await page.getByText("VIP-TEST").click();await expect(page.getByRole("button",{name:"Confirm"})).toBeVisible();
 await page.getByLabel("I verified this vehicle is available in the operator’s fleet schedule.").check();
 const update=page.waitForRequest(request=>request.url().endsWith("/api/admin/bookings/1")&&request.method()==="PATCH");
 await page.getByRole("button",{name:"Confirm"}).click();
 expect(JSON.parse((await update).postData()||"{}")).toMatchObject({status:"CONFIRMED",version:2,quoteCents:120000});
});
