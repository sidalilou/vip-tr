import{test,expect}from"@playwright/test";
test("address suggestions support keyboard selection, remote results and manual entry",async({page})=>{
 await page.route("**/api/addresses",async route=>{
  const {query}=route.request().postDataJSON();
  await route.fulfill(query==="test road"?{json:{places:["Test Road, Example City"]}}:{status:503,json:{error:"Unavailable"}});
 });
 await page.goto("/book");
 const pickup=page.getByPlaceholder("Address or airport");
 await pickup.fill("sfo");
 await pickup.press("ArrowDown");
 await pickup.press("Enter");
 await expect(pickup).toHaveValue(/International Airport \(SFO\)/);
 const destination=page.getByPlaceholder("Destination address");
 await destination.fill("Test Road");
 await page.getByRole("option",{name:"Test Road, Example City"}).click();
 await expect(destination).toHaveValue("Test Road, Example City");
 await destination.fill("My own address");
 await expect(page.getByText(/Live search unavailable/)).toBeVisible();
 await expect(destination).toHaveValue("My own address");
});
test("SFO airport scenario summary",async({page})=>{
 await page.route("**/api/bookings",async route=>{if(route.request().method()==="POST")await route.fulfill({json:{reference:"VIP-SFO1420",status:"REQUESTED"},status:201});else await route.continue()});
 await page.goto("/book");
 await page.getByPlaceholder("Address or airport").fill("SFO airport");
 await page.getByPlaceholder("Destination address").fill("Ritz-Carlton, San Francisco");
 await page.getByPlaceholder("UA1420").fill("UA1420");
 await page.locator('input[type="datetime-local"]').first().fill("2026-11-18T15:15");
 await page.getByLabel("Passengers").fill("8");await page.getByLabel("Large bags").fill("8");
 await page.getByLabel("Contact name").fill("Test Guest");await page.getByLabel("Phone").fill("+1 555 555 0100");await page.getByLabel("Email").fill("guest@example.com");
 await page.getByRole("button",{name:"Review summary"}).click();
 await expect(page.getByText(/SFO airport →/)).toBeVisible();await expect(page.getByText(/UA1420/)).toBeVisible();await expect(page.getByText(/8 passengers/)).toBeVisible();await expect(page.getByText(/Executive Sprinter/)).toBeVisible();
});
test("45-person 10-hour charter scenario",async({page})=>{
 await page.route("**/api/bookings",route=>route.fulfill({json:{reference:"VIP-NAPA45",status:"REQUESTED"},status:201}));
 await page.goto("/book");await page.getByLabel("Hourly / group charter").check();
 await page.getByPlaceholder("Address or airport").fill("726 East 23rd Street, Oakland");await page.getByPlaceholder("Destination address").fill("726 East 23rd Street, Oakland");
 await page.locator('input[type="datetime-local"]').nth(0).fill("2026-12-05T08:00");await page.locator('input[type="datetime-local"]').nth(1).fill("2026-12-05T18:00");
 const stops=page.getByLabel("Itinerary stops");await stops.fill("Napa winery 1\n");await expect(stops).toHaveValue("Napa winery 1\n");await stops.fill("Napa winery 1\nNapa winery 2");await expect(stops).toHaveValue("Napa winery 1\nNapa winery 2");await page.getByLabel("Passengers").fill("45");await page.getByLabel("Large bags").fill("45");
 await page.getByLabel("Contact name").fill("Test Guest");await page.getByLabel("Phone").fill("+1 555 555 0100");await page.getByLabel("Email").fill("guest@example.com");
 await page.getByRole("button",{name:"Review summary"}).click();await expect(page.getByText(/10-hour charter/)).toBeVisible();await expect(page.getByText(/56-passenger motorcoach/)).toBeVisible();
});
