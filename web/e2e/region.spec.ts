import { expect, test, type Page } from "@playwright/test";

const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test.describe("a reader in Italy", () => {
  test.use({ locale: "it-IT", timezoneId: "Europe/Rome" });
  test("lands on Italian news in Italian, then switches the country and keeps the language", async ({ page }) => {
    await page.goto("./");
    await expect(page).toHaveURL(/\/orszagok\/olaszorszag\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Italia");
    await expect(page.locator("html")).toHaveAttribute("lang", "it");
    await expect(page.getByRole("navigation").getByRole("link", { name: "Politici", exact: true }).filter({ visible: true }).first()).toBeVisible();

    await page.locator("[data-region-button]").click();
    await page.locator("[data-region-country]").selectOption("LU");
    await expect(page).toHaveURL(/\/orszagok\/luxemburg\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lussemburgo");
    await page.locator("[data-country-politicians]").click();
    await expect(page.locator("[data-country-people]")).toContainText("Luc Frieden");
    await expect(page.locator("[data-country-people]")).toContainText("Primo ministro");
    expect(await noSideScroll(page)).toBe(true);

    await page.locator("[data-region-button]").click();
    await page.locator("[data-region-country]").selectOption("HU");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ungheria");
    await expect(page.locator("[data-country-people]")).toContainText("Magyar Péter");
  });
  test("the choice stays, and Hungarian brings the original texts back", async ({ page }) => {
    await page.goto("./orszagok/bulgaria/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Bulgaria");
    await expect(page.locator('[data-country-story="c-1"]').getByRole("heading")).toHaveText("Правителството внесе бюджета");
    await page.locator("[data-region-button]").click();
    await page.locator("[data-region-lang]").selectOption("hu");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Bulgária");
    await page.reload();
    await expect(page.locator('[data-country-story="c-1"]').getByRole("heading")).toHaveText("Benyújtották a költségvetést Szófiában");
    await expect(page.locator("[data-translate-bar]")).toHaveCount(0);
  });
});

test("the one map of Europe works on every screen: zoom, choose, open the news", async ({ page }) => {
  await page.goto("./terkep/europa/");
  await expect(page.locator("svg [data-country]")).toHaveCount(42);
  await page.getByRole("button", { name: "Térkép nagyítása" }).click();
  expect(await page.locator("[data-map-scroll]").evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true);
  expect(await noSideScroll(page)).toBe(true);
  await page.locator('svg [data-country="PL"]').click();
  const panel = page.locator("[data-country-panel]");
  await expect(panel).toContainText("Donald Tusk");
  await panel.locator("[data-country-news]").click();
  await expect(page).toHaveURL(/\/orszagok\/lengyelorszag\/$/);
});

test("the old map addresses lead to the new one and keep the chosen country", async ({ page }) => {
  await page.goto("./eu/#AT");
  await expect(page).toHaveURL(/\/terkep\/europa\/#AT$/);
  await expect(page.locator("[data-country-panel]")).toContainText("Ausztria");
  await page.goto("./foldgomb/");
  await expect(page).toHaveURL(/\/terkep\/$/);
});

test("the header fits the screen with every button in it", async ({ page }) => {
  for (const width of [340, 375, 412, 768]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("./orszagok/");
    const right = await page.locator("header button, header > div a").evaluateAll((els) => Math.max(...els.map((e) => e.getBoundingClientRect().right)));
    expect(right, `${width}px`).toBeLessThanOrEqual(width);
  }
});

test("politicians of any country, searchable, with sources", async ({ page }) => {
  await page.goto("./politikusok/");
  await page.locator("[data-country-picker]").selectOption("nemetorszag");
  await expect(page).toHaveURL(/\/nemetorszag\/politikusok\/$/);
  await expect(page.locator('[data-politician="mep"]')).toHaveCount(96);
  await page.getByRole("searchbox").fill("barley");
  await expect(page.locator("[data-politician]")).toHaveCount(1);
  await expect(page.locator("[data-politician]").getByRole("link", { name: "Európai Parlament" })).toHaveAttribute("href", /europarl\.europa\.eu\/meps/);
});
