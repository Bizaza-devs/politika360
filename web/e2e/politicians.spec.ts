import { expect, test, type Page } from "@playwright/test";

// The politicians' pages and the news archive, against the fixture build (e2e/run.mjs): the fixture archive holds
// one written story that is no longer in the feed (s-archiv0001, about Magyar Péter) and one headline cluster.
// Runs on desktop and on a 375 px wide phone.

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(`console: ${m.text()}`));
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("response", (r) => {
    if (r.url().startsWith("http://localhost") && r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`);
  });
  return errors;
}

test.beforeEach(async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 375, height: 812 });
});

test("the menu leads to the politicians' list", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("link", { name: "Politikusok", exact: true }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/politikusok\/$/);
  await expect(page.getByRole("heading", { level: 1, name: "Politikusok" })).toBeVisible();
});

test("list: grouped by office, searchable, every card opens a page", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("politikusok/");
  for (const g of ["Állami vezetők", "Kormány", "Pártok és frakciók", "Európai Parlament", "Budapest", "Korábbi miniszterelnökök", "Korábbi köztársasági elnökök"]) {
    await expect(page.getByRole("heading", { level: 2, name: g })).toBeVisible();
  }
  const cards = page.locator("[data-person]");
  expect(await cards.count()).toBeGreaterThanOrEqual(15);
  // No group is named after a political side.
  await expect(page.getByRole("heading", { level: 2, name: /oldal|kormánypárt|ellenzék/i })).toHaveCount(0);

  await page.getByLabel("Keresés név vagy tisztség szerint").fill("vitezy");
  await expect(cards).toHaveCount(1);
  await expect(page.getByText("1 találat")).toBeVisible();
  await page.getByLabel("Keresés név vagy tisztség szerint").fill("nincs ilyen ember");
  await expect(page.getByText("Nincs ilyen nevű vagy tisztségű politikus")).toBeVisible();
  await page.getByLabel("Keresés név vagy tisztség szerint").fill("");

  await page.locator('[data-person="magyar-peter"]').click();
  await expect(page).toHaveURL(/\/politikusok\/magyar-peter\/$/);
  await expect(page.getByRole("heading", { level: 1, name: "Magyar Péter" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("person page: facts, a timeline that reveals as you scroll, sources and archived stories", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("politikusok/magyar-peter/");
  await expect(page.getByText("Született")).toBeVisible();
  await expect(page.getByRole("link", { name: "Wikidata" })).toHaveAttribute("href", /wikidata\.org\/wiki\/Q\d+/);

  const periods = page.locator("[data-period]");
  const n = await periods.count();
  expect(n).toBeGreaterThanOrEqual(3);
  // Every period has a title beside it, at least one source, and footnote links.
  for (let i = 0; i < n; i++) {
    const p = periods.nth(i);
    await expect(p.locator("h3")).not.toBeEmpty();
    expect(await p.locator('a[href^="https://"]').count()).toBeGreaterThan(0);
  }
  // Scrolling to the end reveals the last period.
  const last = periods.last();
  await last.scrollIntoViewIfNeeded();
  await expect(last).toHaveAttribute("data-shown", "true");

  // The current period lists the archived story from November, which opens on our own page.
  const archived = page.getByRole("link", { name: /Archivált teszthír/ }).first();
  await expect(archived).toBeVisible();
  await expect(page.getByText("Cikkek ebből az időszakból").first()).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Legutóbbi cikkek róla" })).toBeVisible();
  // A headline cluster links straight to the outlet, in a new tab.
  await expect(page.getByRole("link", { name: /Archivált címsor/ }).first()).toHaveAttribute("target", "_blank");

  await archived.click();
  await expect(page).toHaveURL(/\/hir\/s-archiv0001\/$/);
  await expect(page.getByRole("heading", { level: 1, name: /Archivált teszthír/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test("with reduced motion every period is shown at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("politikusok/orban-viktor/");
  const periods = page.locator("[data-period]");
  expect(await periods.count()).toBeGreaterThanOrEqual(3);
  await expect(page.locator('[data-period][data-shown="false"]')).toHaveCount(0);
});

test("a person without a portrait gets initials, never an empty frame", async ({ page }) => {
  await page.goto("politikusok/lakos-eszter/");
  await expect(page.getByRole("heading", { level: 1, name: "Lakos Eszter" })).toBeVisible();
  await expect(page.locator("main img")).toHaveCount(0);
});

test("names in a story link to the person's page, once", async ({ page }) => {
  await page.goto("hir/s-archiv0001/");
  const links = page.locator('[data-person-link="magyar-peter"]');
  await expect(links).toHaveCount(1);
  await links.first().click();
  await expect(page).toHaveURL(/\/politikusok\/magyar-peter\/$/);
});

test("today's stories still have their pages next to the archived ones", async ({ page }) => {
  const r = await page.goto("hir/s-8736d9df1f/");
  expect(r?.status()).toBe(200);
  await expect(page.locator("h1")).toBeVisible();
});

test("the office chart lists prime ministers and presidents since 1990 and links to their pages", async ({ page }) => {
  await page.goto("politikusok/");
  const chart = page.locator("[data-offices]");
  await expect(chart.locator("ul").nth(0).locator("li")).toHaveCount(9);
  await expect(chart.locator("ul").nth(1).locator("li")).toHaveCount(8);
  await chart.getByText("Pontos dátumok és források").click();
  await expect(chart.locator("ol").first()).toContainText("Antall József 1990. május 23.");
  await chart.getByRole("link", { name: /^Horn Gyula/ }).click();
  await expect(page).toHaveURL(/\/politikusok\/horn-gyula\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Horn Gyula");
});
