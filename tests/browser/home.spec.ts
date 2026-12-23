import { expect, test } from "@playwright/test";

test("mobile menu supports keyboard navigation and returns focus on Escape", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const menu = page.getByRole("button", { name: "Menu" });
  await menu.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Services", exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await menu.click();
  await page.getByRole("link", { name: "Fleet", exact: true }).click();
  await expect(page.locator("#fleet")).toBeInViewport();
  await expect(menu).toHaveAttribute("aria-expanded", "false");
});

test("the landing page switches scenes and opens the booking flow on a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  const night = page.getByRole("button", { name: "Night view" });
  await night.click();
  await expect(night).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.getByRole("link", { name: "Plan your journey" }).click();
  await expect(page.getByLabel("Hourly / group charter")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});
