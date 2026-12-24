import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";

// The "Alapok" topic pages (content/topics/), their links from the news, and the EU map (content/eu-countries.json).
// Runs against the fixture build made by e2e/run.mjs, on desktop and mobile.

const content = (file: string) => JSON.parse(readFileSync(join(process.cwd(), "..", "content", file), "utf8")); // Playwright runs from web/
const index: { slug: string; title: string }[] = content("topics/index.json");
const eu: { verifiedAt: string; countries: { code: string; name: string; source: string; epSeats: number }[] } = content("eu-countries.json");
const note = (page: Page) => page.getByRole("complementary", { name: "Magyarázat" });

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(`console: ${m.text()}`));
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("response", (r) => {
    if (r.url().startsWith("http://localhost") && r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`);
  });
  return errors;
}

// No test reaches the real network: the explain Worker and Wikipedia are refused.
test.beforeEach(async ({ page }) => {
  await page.route("https://explain.test/**", (r) => r.abort("failed"));
  await page.route(/wikipedia\.org|wikidata\.org/, (r) => r.abort("failed"));
});

test.describe("Alapok", () => {
  test("the overview lists every topic, grouped Magyarország / EU, and opens one", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto("./alapok/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hogyan működik az állam és az EU?");
    await expect(page.locator("[data-topic-card]")).toHaveCount(index.length);
    const hu = page.locator('[data-topic-group="Magyarország"] [data-topic-card]');
    const euCards = page.locator('[data-topic-group="EU"] [data-topic-card]');
    expect((await hu.count()) + (await euCards.count())).toBe(index.length);
    await expect(page.locator('[data-topic-group="Magyarország"] [data-topic-card="orszaggyules"]')).toHaveCount(1);
    await expect(page.locator('[data-topic-group="EU"] [data-topic-card="europai-parlament"]')).toHaveCount(1);
    for (const link of await page.locator('a[href^="/politika360"]').all()) if (await link.isVisible()) await link.hover();
    await page.locator('[data-topic-card="orszaggyules"]').click();
    await expect(page).toHaveURL(/\/alapok\/orszaggyules\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mit csinál pontosan az Országgyűlés?");
    await page.waitForLoadState("networkidle");
    expect(errors).toEqual([]);
  });

  test("every topic page is generated, with its text and every source as an external link", async ({ page }) => {
    test.slow();
    for (const t of index) {
      const topic = content(`topics/${t.slug}.json`);
      await page.goto(`./alapok/${t.slug}/`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.title);
      await expect(page.locator("[data-summary30s]")).toHaveText(topic.summary30s);
      const sources = page.locator("[data-sources] a");
      await expect(sources).toHaveCount(topic.sources.length);
      for (const [i, s] of topic.sources.entries()) {
        await expect(sources.nth(i)).toHaveAttribute("href", s.url);
        await expect(sources.nth(i)).toHaveAttribute("target", "_blank");
      }
      // Every table-of-contents entry points at a heading on the page.
      for (const href of await page.getByRole("navigation", { name: "Tartalom" }).locator("a").evaluateAll((as) => as.map((a) => a.getAttribute("href")!))) {
        await expect(page.locator(`[id="${href.slice(1)}"]`), `${t.slug} ${href}`).toHaveCount(1);
      }
      if (topic.perspectives?.length) await expect(page.locator("[data-perspectives] li")).toHaveCount(topic.perspectives.length);
      await expect(page.getByRole("complementary", { name: "Fogalmak" }).locator("dt")).toHaveCount(topic.keyTerms.length);
    }
  });

  test("the quiz shows the right answer and its explanation, counts the score and resets", async ({ page }) => {
    const topic = content("topics/orszaggyules.json");
    await page.goto("./alapok/orszaggyules/");
    const quiz = page.locator("[data-quiz]");
    const first = quiz.locator("fieldset").first();
    const wrong = topic.quiz[0].options.findIndex((_: string, i: number) => i !== topic.quiz[0].answerIndex);
    await first.locator(`[data-option="${wrong}"]`).click();
    await expect(first.getByRole("status")).toContainText("Nem ez.");
    await expect(first.getByRole("status")).toContainText(topic.quiz[0].explanation);
    await expect(first.locator(`[data-option="${topic.quiz[0].answerIndex}"]`)).toBeDisabled();
    for (const [i, q] of topic.quiz.entries()) {
      if (i === 0) continue;
      await quiz.locator("fieldset").nth(i).locator(`[data-option="${q.answerIndex}"]`).click();
      await expect(quiz.locator("fieldset").nth(i).getByRole("status")).toContainText("Helyes.");
    }
    await expect(page.locator("[data-quiz-score]")).toHaveText(`Eredmény: ${topic.quiz.length - 1} / ${topic.quiz.length}`);
    await page.getByRole("button", { name: "Újrakezdem" }).click();
    await expect(page.locator("[data-quiz-score]")).toHaveText(`0 / ${topic.quiz.length} kérdésre válaszoltál`);
  });

  test("a story's term links to its topic: on the story page and in the explanation note", async ({ page }) => {
    await page.goto("./hir/s-b0e4a08d93/"); // fixture story with the term "törvényjavaslat"
    const basics = page.locator("main article[data-story] [data-basics]");
    await expect(basics.getByRole("link")).toHaveText(["Hogyan lesz egy ötletből törvény Magyarországon?"]);
    const chip = page.locator("main article[data-story] [data-term-chip]").filter({ hasText: "törvényjavaslat" });
    await chip.click();
    const link = note(page).locator('[data-basics-link="torvenyalkotas-magyarorszagon"] a');
    await expect(link).toHaveText("Hogyan lesz egy ötletből törvény Magyarországon?");
    await link.click();
    await expect(page).toHaveURL(/\/alapok\/torvenyalkotas-magyarorszagon\/$/);
  });

  test("a term with no matching topic shows no Alapok link", async ({ page }) => {
    await page.goto("./");
    await page.locator('section[aria-labelledby="elmagyarazva"]').getByRole("button", { name: /^Mind mutatása/ }).click();
    await page.locator('[data-term="kata"]').first().click();
    await expect(note(page).getByRole("heading", { level: 3 })).toBeVisible();
    await expect(note(page).locator("[data-basics-link]")).toHaveCount(0);
  });
});

test.describe("map of Europe", () => {
  test("desktop: clicking a country on the map shows its data, source and check date", async ({ page, isMobile }) => {
    test.skip(isMobile, "covered by the phone test");
    const errors = watchErrors(page);
    await page.goto("./terkep/europa/");
    const members = page.locator("svg [data-country]");
    await expect(members).toHaveCount(42);
    const panel = page.getByRole("complementary", { name: "A kiválasztott ország" });
    await expect(panel).toContainText("Válassz egy országot.");
    const hu = eu.countries.find((c) => c.code === "HU")!;
    await page.locator('svg [data-country="HU"]').click();
    await expect(panel.getByRole("heading", { level: 2 })).toHaveText(hu.name);
    await expect(panel).toContainText(`${hu.epSeats} fő`);
    await expect(panel.getByRole("link", { name: /Forrás/ })).toHaveAttribute("href", hu.source);
    await expect(panel.locator("[data-verified]")).toHaveText(`ellenőrizve: ${eu.verifiedAt}`);
    await expect(page.locator('svg [data-country="HU"]')).toHaveAttribute("aria-pressed", "true");
    await expect(page).toHaveURL(/#HU$/);
    expect(errors).toEqual([]);
  });

  test("desktop: the map works with the keyboard and the selection is linkable", async ({ page, isMobile }) => {
    test.skip(isMobile, "covered by the phone test");
    await page.goto("./terkep/europa/#AT");
    const panel = page.getByRole("complementary", { name: "A kiválasztott ország" });
    await expect(panel.getByRole("heading", { level: 2 })).toHaveText("Ausztria");
    const fi = eu.countries.find((c) => c.code === "FI")!;
    await page.locator('svg [data-country="FI"]').focus();
    await page.keyboard.press("Enter");
    await expect(panel.getByRole("heading", { level: 2 })).toHaveText(fi.name);
    await page.keyboard.press("Tab"); // the next country in alphabetical order gets focus
    await page.keyboard.press(" ");
    await expect(panel.getByRole("heading", { level: 2 })).not.toHaveText(fi.name);
    await panel.getByRole("button", { name: "Ország bezárása" }).click();
    await expect(panel).toContainText("Válassz egy országot.");
  });

  test("phones: the map and the list of the 27 countries are both there, and a tap shows the panel", async ({ page, isMobile }) => {
    test.skip(!isMobile, "mobile only");
    const errors = watchErrors(page);
    await page.goto("./terkep/europa/");
    await expect(page.locator("figure svg[role=group]")).toBeVisible();
    const buttons = page.locator("[data-country-button]");
    await expect(buttons).toHaveCount(42);
    await page.getByRole("button", { name: "Az EU 27 tagállama" }).click();
    await expect(buttons).toHaveCount(27);
    const mt = eu.countries.find((c) => c.code === "MT")!;
    await page.locator('[data-country-button="MT"]').click();
    const panel = page.getByRole("complementary", { name: "A kiválasztott ország" });
    await expect(panel.getByRole("heading", { level: 2 })).toHaveText(mt.name);
    await expect(panel).toBeInViewport();
    await expect(panel.locator("[data-verified]")).toHaveText(`ellenőrizve: ${eu.verifiedAt}`);
    // Nothing sticks out sideways on a phone.
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(errors).toEqual([]);
  });

  test("the front page links to the map next to the category tabs", async ({ page }) => {
    await page.goto("./");
    await page.getByRole("navigation", { name: "Rovatok" }).locator("[data-map-link]").click();
    await expect(page).toHaveURL(/\/terkep\/europa\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Európa térképe");
  });
});

test.describe("menu", () => {
  test("the header menu reaches Alapok and Térkép (desktop nav, phone bar)", async ({ page, isMobile }) => {
    await page.goto("./");
    const nav = page.getByRole("navigation", { name: isMobile ? "Menü" : "Fő navigáció", exact: true });
    await nav.getByRole("link", { name: "Alapok" }).click();
    await expect(page).toHaveURL(/\/alapok\/$/);
    await page.getByRole("navigation", { name: isMobile ? "Menü" : "Fő navigáció", exact: true }).getByRole("link", { name: "Térkép" }).click();
    await expect(page).toHaveURL(/\/terkep\/$/);
    if (isMobile) expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
});
