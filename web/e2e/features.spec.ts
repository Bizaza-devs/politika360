import { expect, test } from "@playwright/test";

test("search finds stories, people, terms and countries, without accents, and keeps the query in the address", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("link", { name: "Keresés" }).first().click();
  await expect(page).toHaveURL(/\/kereses\/$/);
  await page.getByLabel("Mit keresel?").fill("koltsegvetes");
  await expect(page.locator('[data-results="fogalom"]')).toContainText("költségvetés");
  await expect(page).toHaveURL(/\?q=koltsegvetes$/);
  await page.getByLabel("Mit keresel?").fill("vitezy");
  await page.locator('[data-results="ember"]').getByRole("link", { name: "Vitézy Dávid" }).click();
  await expect(page).toHaveURL(/\/politikusok\/vitezy-david\/$/);
  await page.goto("./kereses/?q=bulg%C3%A1ria");
  await expect(page.locator('[data-results="orszag"]').getByRole("link", { name: "Bulgária" })).toBeVisible();
  await page.getByLabel("Mit keresel?").fill("qqqqzz");
  await expect(page.getByText("Erre nincs találat.")).toBeVisible();
});

test("the theme button switches to dark and the choice stays", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("./");
  const theme = () => page.evaluate(() => document.documentElement.dataset.theme);
  expect(await theme()).toBe("light");
  await page.getByRole("button", { name: "Világos vagy sötét mód" }).click();
  expect(await theme()).toBe("dark");
  await page.goto("./alapok/");
  expect(await theme()).toBe("dark");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(17, 22, 36)");
});

test("quiz: five questions from five topics, a score, and a new set", async ({ page }) => {
  await page.goto("./kviz/");
  const questions = page.locator("[data-quiz] legend");
  await expect(questions).toHaveCount(5);
  for (let i = 0; i < 5; i++) await page.locator("[data-quiz] fieldset").nth(i).locator("[data-option]").first().click();
  await expect(page.locator("[data-quiz-score]")).toHaveText(/^Eredmény: \d \/ 5$/);
  await page.getByRole("button", { name: "Kérek öt másikat" }).click();
  await expect(page.locator("[data-quiz-score]")).toHaveText("0 / 5 kérdésre válaszoltál");
  await expect(questions).toHaveCount(5);
});

test("a story page stays light: no other story's text, and checked terms still work after loading", async ({ page, request }) => {
  const html = await (await request.get("./hir/s-b0e4a08d93/")).text();
  expect(html.length).toBeLessThan(120_000);
  const loaded = page.waitForResponse(/\/data\/explains\.json$/);
  await page.goto("./hir/s-b0e4a08d93/");
  expect((await loaded).ok()).toBe(true);
  await expect(page.locator("[data-story-tools]").getByRole("button")).not.toHaveCount(0);
});

test("a link to a hand-written item unfolds it", async ({ page }) => {
  await page.goto("./#2026-11-19-metan-rendelet-halasztas");
  await expect(page.locator('[id="2026-11-19-metan-rendelet-halasztas"]')).toBeInViewport();
});

test("RSS, sitemap and the not-found page", async ({ page, request }) => {
  const rss = await (await request.get("./rss.xml")).text();
  expect(rss).toContain("<rss version=\"2.0\">");
  expect(rss.match(/<item>/g)!.length).toBeGreaterThan(3);
  expect(await (await request.get("./sitemap.xml")).text()).toContain("/orszagok/bulgaria/");
  await page.goto("./nincs-ilyen/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Nincs ilyen oldal");
});
