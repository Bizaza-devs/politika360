import { expect, test } from "@playwright/test";

test.describe("news per country", () => {
  test("the list has the 27 members and the rest of Europe, and opens a country", async ({ page }) => {
    await page.goto("./orszagok/");
    await expect(page.locator("[data-country-row]")).toHaveCount(42);
    await page.locator('[data-country-row="BG"]').click();
    await expect(page).toHaveURL(/\/orszagok\/bulgaria\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Bulgária");
  });

  test("a story shows our Hungarian headline and each outlet's own one as the link", async ({ page }) => {
    await page.goto("./orszagok/bulgaria/");
    const story = page.locator('[data-country-story="c-1"]');
    await expect(story.getByRole("heading")).toHaveText("Benyújtották a költségvetést Szófiában");
    await expect(story.getByRole("link", { name: "Правителството внесе бюджета" })).toHaveAttribute("href", "https://example.org/bg-dnevnik/1");
    await expect(page.locator("[data-country-sources]")).toContainText("Fakti.bg (most nem elérhető)");
    await page.getByRole("button", { name: "Külpolitika" }).click();
    await expect(page.locator("[data-country-story]")).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test("untranslated headlines are shown as they are and said to be so; no news is said plainly", async ({ page }) => {
    await page.goto("./orszagok/irorszag/");
    await expect(page.getByRole("link", { name: "Dáil debates budget" })).toBeVisible();
    await expect(page.locator("main")).toContainText("még nem fordítottuk le");
    await page.goto("./orszagok/egyesult-kiralysag/");
    await expect(page.locator("main")).toContainText("Hamarosan jönnek a hírek");
  });

  test("the picker works on the front page and on a country page; Hungary uses the main feed", async ({ page }) => {
    await page.goto("./");
    await page.locator("[data-country-picker]").selectOption("bulgaria");
    await expect(page).toHaveURL(/\/orszagok\/bulgaria\/$/);
    await page.locator("[data-country-picker]").selectOption("magyarorszag");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Magyarország");
    expect(await page.locator("[data-country-story]").count()).toBeGreaterThan(0);
  });

  test("the map panel links to the country's news", async ({ page }) => {
    await page.goto("./terkep/europa/#BG");
    await page.locator("[data-country-news]").click();
    await expect(page).toHaveURL(/\/orszagok\/bulgaria\/$/);
  });
});
