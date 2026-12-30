import { expect, test } from "@playwright/test";

test.describe("globe", () => {
  test("wars, alliances and countries, on desktop and phone", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("./terkep/");
    await expect(page.locator("[data-globe]")).toHaveAttribute("data-globe", "ready", { timeout: 40_000 });
    const panel = page.locator("[data-globe-panel]");
    await page.locator('[data-pin="ukrajna"]').focus();
    await page.keyboard.press("Enter");
    await expect(panel.getByRole("heading", { level: 2 })).toHaveText("Orosz–ukrán háború");
    await expect(panel.getByRole("link").first()).toHaveAttribute("href", /^https:/);
    await panel.getByRole("button", { name: "Bezárás" }).click();
    await page.locator('[data-alliance="nato"]').click();
    await expect(panel).toContainText("Magyarország");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(errors).toEqual([]);
  });

  test("the list under the globe says the same without 3D", async ({ page }) => {
    await page.route("**/globe/**", (r) => r.abort());
    await page.goto("./terkep/");
    await expect(page.locator("[data-globe]")).toHaveAttribute("data-globe", "off");
    await expect(page.locator("[data-conflict]")).toHaveCount(22);
    await expect(page.locator('[data-conflict="kuba"]')).toContainText("Hogyan jutottunk ide?"); // the featured one is open
    await page.locator('[data-conflict="szudan"] summary').click();
    await expect(page.locator('[data-conflict="szudan"]')).toContainText("RSF");
  });
});
