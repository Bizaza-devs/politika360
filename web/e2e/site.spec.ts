import { expect, test, type Page } from "@playwright/test";

// Interaction audit for the static site: every button and link must work, with no console errors.
// Runs against the build made by e2e/run.mjs (fixture data with test AI text).

/** Collects console errors, page errors and failed same-origin requests while a test runs. */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(`console: ${m.text()}`));
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("response", (r) => {
    if (r.url().startsWith("http://localhost") && r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`);
  });
  page.on("requestfailed", (r) => {
    if (r.url().startsWith("http://localhost")) errors.push(`failed ${r.url()} ${r.failure()?.errorText}`);
  });
  return errors;
}

/**
 * Selects text and fires the pointerup the reader listens for. `mode`:
 * - "node": the whole content of the first element matching `selector`
 * - "lead-in": ~30 characters before the element plus the element itself (a phrase that touches a term)
 * - "start": the first 40 characters of the element's first text (a phrase of plain text)
 * Scrolls first and lets the scroll settle, because the reader hides its button on scroll.
 */
async function selectText(page: Page, selector: string, mode: "node" | "lead-in" | "start" = "node") {
  await page.locator(selector).first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.evaluate(
    ({ selector, mode }) => {
      const el = document.querySelector(selector)!;
      const range = document.createRange();
      if (mode === "start") {
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        const text = walker.nextNode()!;
        range.setStart(text, 0);
        range.setEnd(text, Math.min(40, text.textContent!.length));
      } else if (mode === "lead-in" && el.previousSibling?.firstChild) {
        const text = el.previousSibling.firstChild;
        range.setStart(text, Math.max(0, text.textContent!.length - 30));
        range.setEndAfter(el);
      } else {
        range.selectNodeContents(el);
      }
      const sel = window.getSelection()!;
      sel.removeAllRanges();
      sel.addRange(range);
      document.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
    },
    { selector, mode },
  );
}

const note = (page: Page) => page.getByRole("complementary", { name: "Magyarázat" });

const WORKER = "https://explain.test/explain";
type WorkerReply = { status?: number; body?: unknown; delayMs?: number; abort?: boolean };

/** Fakes the explain Worker (CORS preflight included). Returns the request bodies it received. */
async function mockWorker(page: Page, reply: WorkerReply) {
  const bodies: Record<string, unknown>[] = [];
  await page.unroute(WORKER);
  await page.route(WORKER, async (route) => {
    const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type", "access-control-allow-methods": "POST, OPTIONS" };
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    bodies.push(route.request().postDataJSON());
    if (reply.delayMs) await new Promise((r) => setTimeout(r, reply.delayMs));
    if (reply.abort) return route.abort("failed");
    return route.fulfill({ status: reply.status ?? 200, headers: { ...cors, "content-type": "application/json" }, body: JSON.stringify(reply.body ?? {}) });
  });
  return bodies;
}

const WIKI = /https:\/\/(hu|en)\.wikipedia\.org\//;
type WikiPage = { title: string; description?: string; extract: string; thumbnail?: boolean; qid?: string };
type WikidataEntity = { claims?: Record<string, unknown[]>; labels?: Record<string, { value: string }> };
const WIKIDATA = /https:\/\/www\.wikidata\.org\//;
const fold = (t: string) => t.toLocaleLowerCase("hu").replace(/"/g, "").trim();

/**
 * Fakes Wikipedia (hu and en): the search API finds a page whose title equals, or contains as a word, one of the
 * OR-ed candidates; page/summary returns it. Returns the search queries it received.
 */
async function mockWiki(page: Page, pages: Record<"hu" | "en", WikiPage[]> = { hu: [], en: [] }, wikidata: Record<string, WikidataEntity> = {}) {
  const queries: string[] = [];
  await page.unroute(WIKIDATA);
  await page.route(WIKIDATA, (route) => {
    const ids = (new URL(route.request().url()).searchParams.get("ids") ?? "").split("|");
    const entities = Object.fromEntries(ids.filter((id) => wikidata[id]).map((id) => [id, wikidata[id]]));
    return route.fulfill({ headers: { "access-control-allow-origin": "*", "content-type": "application/json" }, body: JSON.stringify({ entities }) });
  });
  await page.unroute(WIKI);
  await page.route(WIKI, async (route) => {
    const url = new URL(route.request().url());
    const lang = url.hostname.slice(0, 2) as "hu" | "en";
    const cors = { "access-control-allow-origin": "*", "content-type": "application/json" };
    if (url.pathname === "/w/api.php") {
      const q = url.searchParams.get("srsearch") ?? "";
      queries.push(`${lang}:${q}`);
      const parts = q.split(" OR ").map(fold);
      const hits = pages[lang].filter((p) => parts.some((c) => fold(p.title) === c || fold(p.title).split(" ").includes(c)));
      return route.fulfill({ headers: cors, body: JSON.stringify({ query: { search: hits.map((p) => ({ title: p.title })) } }) });
    }
    const title = decodeURIComponent(url.pathname.split("/").pop()!).replace(/_/g, " ");
    const hit = pages[lang].find((p) => p.title === title);
    if (!hit) return route.fulfill({ status: 404, headers: cors, body: "{}" });
    return route.fulfill({
      headers: cors,
      body: JSON.stringify({
        type: "standard",
        title: hit.title,
        description: hit.description,
        ...(hit.qid ? { wikibase_item: hit.qid } : {}),
        extract: hit.extract,
        content_urls: { desktop: { page: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(hit.title.replace(/ /g, "_"))}` } },
        ...(hit.thumbnail
          ? { thumbnail: { source: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='100'%3E%3Crect width='80' height='100' fill='%23c9ccd4'/%3E%3C/svg%3E", width: 80, height: 100 } }
          : {}),
      }),
    });
  });
  return queries;
}

/** The front page shows two hand-written items; this unfolds the rest. */
async function openAllNews(page: Page) {
  await page.locator('section[aria-labelledby="elmagyarazva"]').getByRole("button", { name: /^Mind mutatása/ }).click();
}

/** Selects the first occurrence of `word` in a text node inside `scope`, then fires pointerup. */
async function selectWord(page: Page, scope: string, word: string) {
  const handle = page.locator(scope, { hasText: word }).first();
  await handle.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await handle.evaluate((el, word) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const i = n.textContent!.indexOf(word);
      if (i < 0) continue;
      const range = document.createRange();
      range.setStart(n, i);
      range.setEnd(n, i + word.length);
      window.getSelection()!.removeAllRanges();
      window.getSelection()!.addRange(range);
      document.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
      return;
    }
    throw new Error(`"${word}" not found`);
  }, word);
}

const SHOTS = process.env.SHOTS_DIR;

// By default the Worker is "not configured", like a fresh deployment without the secret, and Wikipedia
// finds nothing. No test reaches the real network.
test.beforeEach(async ({ page }) => {
  await mockWorker(page, { status: 503, body: { error: "not_configured", message: "A magyarázó szolgáltatás még nincs beállítva." } });
  await mockWiki(page);
});

test.describe("pages load cleanly", () => {
  for (const path of ["./", "./iskolaknak/", "./hir/s-b0e4a08d93/", "./hir/s-8736d9df1f/", "./hogyan-dolgozunk/"]) {
    test(`no console errors or broken requests on ${path}`, async ({ page }) => {
      const errors = watchErrors(page);
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      // Hovering internal links triggers Next's prefetch, which used to 404 on the static export.
      for (const link of await page.locator("a[href^='/politika360']:not([data-hero-pin])").all()) {
        if (await link.isVisible()) await link.hover();
      }
      await page.waitForLoadState("networkidle");
      expect(errors).toEqual([]);
    });
  }

  test("every internal link and in-page anchor resolves", async ({ page, request }) => {
    test.slow(); // visits every page once per link
    for (const path of ["./", "./iskolaknak/", "./hir/s-b0e4a08d93/", "./hir/s-8736d9df1f/", "./hogyan-dolgozunk/"]) {
      await page.goto(path);
      const hrefs = await page.$$eval("a[href]", (as) => as.map((a) => a.getAttribute("href")!));
      for (const href of new Set(hrefs.filter((h) => h.startsWith("/")))) {
        const [pathname, hash] = href.split("#");
        const res = await request.get(pathname);
        expect(res.status(), href).toBe(200);
        if (hash) {
          await page.goto(pathname);
          await expect(page.locator(`[id="${hash}"]`), href).toHaveCount(1);
          await page.goto(path);
        }
      }
    }
  });

  test("external links are absolute and news links open in a new tab", async ({ page }) => {
    await page.goto("./");
    const links = await page.$$eval('a[href^="http"]', (as) =>
      as.map((a) => ({ href: a.getAttribute("href")!, target: a.getAttribute("target"), rel: a.getAttribute("rel") })),
    );
    expect(links.length).toBeGreaterThan(15);
    for (const l of links) {
      expect(() => new URL(l.href)).not.toThrow();
      if (!l.href.includes("github.com")) {
        expect(l.target, l.href).toBe("_blank");
        expect(l.rel, l.href).toContain("noopener");
      }
    }
  });

  test("the pipeline data is published for reuse", async ({ request }) => {
    const res = await request.get("./data/articles.json");
    expect(res.status()).toBe(200);
    const data = await res.json();
    const inGroup = (g: string) => data.outlets.filter((o: { group: string }) => o.group === g).length;
    expect([inGroup("hu"), inGroup("eu"), inGroup("world")]).toEqual([13, 3, 4]);
    expect(data.stories.length).toBeGreaterThan(0);
  });
});

test.describe("navigation", () => {
  test("header links reach their sections and pages", async ({ page, isMobile }) => {
    test.skip(isMobile, "the header nav is hidden on small screens; the footer covers it");
    await page.goto("./");
    const nav = page.getByRole("navigation", { name: "Fő navigáció" });
    await nav.getByRole("link", { name: "Hírek" }).click();
    await expect(page.locator("#friss")).toBeInViewport();
    await nav.getByRole("link", { name: "Politikusok" }).click();
    await expect(page).toHaveURL(/\/politikusok\/$/);
    await page.goto("./");
    const footer = page.getByRole("contentinfo");
    await footer.getByRole("link", { name: "Mi ez?" }).click();
    await expect(page).toHaveURL(/#mi-ez$/);
    await expect(page.locator("#mi-ez")).toBeInViewport();
    await footer.getByRole("link", { name: "Iskoláknak" }).click();
    await expect(page).toHaveURL(/\/iskolaknak\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Aktuális politika");
    await page.getByRole("link", { name: "Politika360, a mai hírek" }).click();
    await expect(page).toHaveURL(/\/politika360\/$/);
  });

  test("schools page: pilot button leads to the waitlist", async ({ page }) => {
    await page.goto("./iskolaknak/");
    await page.getByRole("link", { name: "Jelentkezem a pilotra" }).click();
    await expect(page).toHaveURL(/\/politika360\/#varolista$/);
    await expect(page.locator("#varolista")).toBeInViewport();
  });

  test("footer links work", async ({ page }) => {
    await page.goto("./iskolaknak/");
    await page.getByRole("contentinfo").getByRole("link", { name: "Hogyan dolgozunk" }).click();
    await expect(page).toHaveURL(/\/hogyan-dolgozunk\/$/);
    await page.getByRole("contentinfo").getByRole("link", { name: "Iskoláknak" }).click();
    await expect(page).toHaveURL(/\/iskolaknak\/$/);
  });
});

test.describe("explanations", () => {
  test("a marked term opens its explanation, which can be closed", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto("./");
    const term = page.locator("[data-news] button.term-mark").first();
    const label = (await term.textContent())!.trim();
    await term.click();
    const panel = note(page);
    await expect(panel.getByRole("heading", { level: 3 })).toBeVisible();
    await expect(panel.getByText("Forrás:")).toBeVisible();
    await expect(term).toHaveAttribute("data-active", "");
    await panel.getByRole("button", { name: "Magyarázat bezárása" }).click();
    await expect(panel.getByText("Itt jelenik meg a magyarázat.")).toBeVisible();
    expect(label.length).toBeGreaterThan(1);
    expect(errors).toEqual([]);
  });

  test("connection chips open the related term or news item", async ({ page }) => {
    await page.goto("./");
    // "többéves pénzügyi keret" links to other terms and to a news item.
    await page.locator('[data-term="tobbeves-penzugyi-keret"]').first().click();
    const chips = note(page).locator("button.chip");
    await expect(chips.first()).toBeVisible();
    const termChip = note(page).locator("button.chip:not(.chip-news)").first();
    const before = await note(page).getByRole("heading", { level: 3 }).textContent();
    await termChip.click();
    await expect(note(page).getByRole("heading", { level: 3 })).not.toHaveText(before!);
    const newsChip = note(page).locator("button.chip-news").first();
    if (await newsChip.count()) {
      await newsChip.click();
      await expect(page.locator("article:target, article").first()).toBeVisible();
    }
  });

  test("selecting a known term explains it", async ({ page }) => {
    await page.goto("./");
    await openAllNews(page);
    await selectText(page, '[data-term="kata"]');
    const btn = page.getByRole("button", { name: "Magyarázd el" });
    await expect(btn).toBeVisible();
    await btn.click();
    await expect(note(page).getByRole("heading", { level: 3 })).toContainText(/kata/i);
  });

  test("selecting text that is not covered gives an honest answer with suggestions", async ({ page }) => {
    await page.goto("./");
    // A timestamp in the live list: no explanation exists for it.
    await selectText(page, 'section[aria-labelledby="friss"] li time');
    await page.getByRole("button", { name: "Magyarázd el" }).click();
    const panel = note(page);
    await expect(panel.getByText(/nem találtam szócikket a Wikipédián/)).toBeVisible();
    const chip = panel.locator("button.chip").first();
    if (await chip.count()) {
      const label = (await chip.textContent())!;
      await chip.click();
      await expect(panel.getByRole("heading", { level: 3 })).toContainText(label);
    }
  });

  test("a phrase that only touches a term is explained as the phrase, with the term offered", async ({ page }) => {
    await page.goto("./");
    const term = page.locator("[data-news] .space-y-4 p button[data-term]").first();
    const label = (await term.textContent())!.trim();
    await selectText(page, "[data-news] .space-y-4 p button[data-term]", "lead-in");
    await page.getByRole("button", { name: "Magyarázd el" }).click();
    const panel = note(page);
    await expect(panel.getByRole("heading", { level: 3 })).not.toHaveText(label);
    await panel.locator("button.chip", { hasText: label }).first().click();
    await expect(panel.getByRole("heading", { level: 3 })).toHaveText(label);
  });
});

test.describe("written-out stories (pipeline output)", () => {
  const kiirva = (page: Page) => page.locator('section[aria-labelledby="kiirva"]');
  const V5 = "./hir/s-b0e4a08d93/"; // v5 write-up: subheads, background, source check
  const V2 = "./hir/s-5325884def/"; // older write-up with paragraph notes
  const DIFFER = "./hir/s-8736d9df1f/"; // hand-assembled v5 example where the outlets diverge
  const story = (page: Page) => page.locator("main article[data-story]");

  test("written-out stories come first, then the latest headlines, each list newest first", async ({ page }) => {
    await page.goto("./");
    const sections = await page.$$eval("main section[aria-labelledby]", (els) => els.map((e) => e.getAttribute("aria-labelledby")));
    expect(sections.indexOf("kiirva")).toBeLessThan(sections.indexOf("friss"));
    for (const sel of ['section[aria-labelledby="kiirva"] article > p time', 'section[aria-labelledby="friss"] li time']) {
      const times = await page.$$eval(sel, (ts) => ts.map((t) => t.getAttribute("datetime")!));
      expect(times.length, sel).toBeGreaterThan(1);
      expect(times, sel).toEqual([...times].sort().reverse());
    }
  });

  test("the list shows compact cards: title, a short summary, category, time, coverage and Olvasd el", async ({ page }) => {
    await page.goto("./");
    const card = kiirva(page).locator("article").first();
    await expect(card.getByRole("heading", { level: 3 })).toBeVisible();
    await expect(card.locator("p time")).toBeVisible();
    await expect(card.getByRole("img", { name: /forrás írt róla/ })).toBeVisible();
    await expect(card.locator("[data-para]")).toHaveCount(0);
    await expect(card.getByText("Miért fontos?")).toHaveCount(0);
    const read = card.getByRole("link", { name: /^Olvasd el/ });
    await read.click();
    await expect(page).toHaveURL(/\/hir\/s-[0-9a-f]+\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("a story page has the full text, a table of contents, Háttér with sources, the terms, every source and an error link", async ({ page }) => {
    await page.goto(V5);
    const a = story(page);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Tesztcím 1/);
    await expect(a.locator("[data-para]")).toHaveCount(4);
    // Empty paragraph notes ("") never show a note button.
    await expect(a.getByRole("button", { name: /^Mit jelent ez itt\?/ })).toHaveCount(0);
    await expect(a.locator("[data-reading-time]")).toHaveText(/^\d+ perc olvasás$/);
    const toc = page.getByRole("navigation", { name: "Tartalom" });
    await toc.getByRole("link", { name: "A menetrend" }).click();
    await expect(page.getByRole("heading", { level: 3, name: "A menetrend" })).toBeInViewport();
    await expect(page.getByRole("heading", { level: 2, name: /^Amit tudunk/ })).toBeVisible();
    expect(await page.getByRole("heading", { level: 3, name: "Mit mondanak a felek?" }).evaluate((h) => h.nextElementSibling?.getAttribute("data-para"))).toBe("1");

    const bg = a.locator("[data-background]");
    await expect(bg.getByRole("heading", { name: "Háttér" })).toBeVisible();
    await expect(bg.getByRole("link", { name: "Wikipédia: Országgyűlés" })).toHaveAttribute("href", /wikipedia\.org/);
    await bg.getByRole("button", { name: "Politika360-magyarázat: költségvetés" }).click();
    await expect(note(page).getByRole("heading", { level: 3 })).toHaveText(/költségvetés/i);

    await expect(a.getByText("Miért fontos?")).toBeVisible();
    await expect(a.getByText("Fogalmak ebben a hírben")).toBeVisible();
    await expect(a.locator("[data-sources] li")).toHaveCount(5);
    await expect(a.getByText(/2 mondatot kivettünk, mert a források nem támasztották alá/)).toBeVisible();
    const report = a.locator("[data-report-error]");
    await expect(report).toHaveAttribute("href", /^https:\/\/github\.com\/Bizaza-devs\/politika360\/issues\/new\?title=Hiba/);
    expect(decodeURIComponent((await report.getAttribute("href"))!.replace(/\+/g, " "))).toContain("/hir/s-b0e4a08d93/");
    await expect(a.getByRole("img", { name: "Joey, a Politika360 kabalája" })).toBeVisible();
  });

  test("Ki mit ír: each outlet's version side by side, attributed, with author and a link to the original", async ({ page }, info) => {
    await page.goto(DIFFER);
    const a = story(page);
    await expect(page.getByRole("heading", { level: 2, name: /^Amit tudunk/ })).toBeVisible();
    const views = a.locator("[data-views]");
    await expect(views.getByRole("heading", { level: 2, name: "Ki mit ír" })).toBeVisible();
    await expect(views.getByText(/eltérően írják le/)).toBeVisible();
    await expect(views.getByText("A figyelt 13 lap közül 3 írt róla: Magyar Hang, HVG, Telex.")).toBeVisible();
    await expect(views.locator("[data-view]")).toHaveCount(3);
    // v5 write-ups have no notes at all.
    await expect(a.getByRole("button", { name: /^Mit jelent ez itt\?/ })).toHaveCount(0);
    const telex = views.locator('[data-view="telex"]');
    await expect(telex.getByText("Szerző: Aradi Hanga Zsófia")).toBeVisible();
    await expect(telex.getByText(/^A Telex szerint/)).toBeVisible();
    await expect(telex.getByRole("link", { name: /^Az eredeti cikk:/ })).toHaveAttribute("href", /^https:\/\/telex\.hu\//);
    // Every outlet sentence names its outlet, or refers back to "the outlet".
    for (const t of await views.locator("[data-view] li").allTextContents()) expect(t).toMatch(/Telex|HVG|Magyar Hang|A lap/);
    // Side by side on wide screens, stacked on phones.
    const [b0, b1] = await Promise.all([0, 1].map((i) => views.locator("[data-view]").nth(i).boundingBox()));
    if (info.project.name === "mobile") expect(b1!.y).toBeGreaterThan(b0!.y + b0!.height - 1);
    else expect(Math.abs(b1!.y - b0!.y)).toBeLessThan(2);
    await page.getByRole("navigation", { name: "Tartalom" }).getByRole("link", { name: "Ki mit ír" }).click();
    await expect(views.getByRole("heading", { name: "Ki mit ír" })).toBeInViewport();
    await expect(a.locator("[data-sources]").getByText("Aradi Hanga Zsófia")).toBeVisible();
    // No political labels for outlets anywhere on the page.
    expect(await a.textContent()).not.toMatch(/kormánypárti|kormányközeli|ellenzéki (lap|portál|sajtó|média)/);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/ki-mit-ir-${info.project.name}.png`, fullPage: true });
  });

  test("a highlighted term explains what it means in this story and in general", async ({ page }) => {
    await page.goto(V5);
    const term = story(page).locator('[data-term^="ai:"]').first();
    await term.scrollIntoViewIfNeeded();
    await term.click();
    const panel = note(page);
    await expect(panel.getByText("AI-magyarázat, nem ellenőriztük kézzel")).toBeVisible();
    await expect(panel.getByText("Ebben a hírben:", { exact: true })).toBeVisible();
    await expect(panel.getByRole("heading", { name: "Általában" })).toHaveCount(0);
    await expect(panel.getByText("A hírről írt:")).toBeVisible();
    await expect(panel.locator("[data-report-error]")).toHaveAttribute("href", /issues\/new\?title=Hiba/);
    await panel.getByRole("button", { name: "Mentés" }).click();
    await expect(panel.getByRole("button", { name: "Elmentve" })).toBeVisible();
  });

  test("a term chip opens the same explanation", async ({ page }) => {
    await page.goto(V5);
    const chip = story(page).locator("[data-term-chip]").first();
    const label = (await chip.textContent())!.trim();
    await chip.click();
    await expect(note(page).getByRole("heading", { level: 3 })).toHaveText(label);
  });

  test("selecting a whole paragraph explains what it means and why it matters", async ({ page }) => {
    await page.goto(V2);
    await selectText(page, 'main article [data-para="0"]');
    await page.getByRole("button", { name: "Magyarázd el" }).click();
    const panel = note(page);
    await expect(panel.getByRole("heading", { name: "Mit jelent ez itt?" })).toBeVisible();
    await expect(panel.getByRole("heading", { name: "Miért fontos?" })).toBeVisible();
    await expect(panel.getByText(/^A hír:/)).toBeVisible();
    await panel.locator("button.chip").first().click();
    await expect(panel.getByText("Ebben a hírben:", { exact: true })).toBeVisible();
  });

  test("a paragraph's note button opens the same note", async ({ page }) => {
    await page.goto(V2);
    await story(page).getByRole("button", { name: /^Mit jelent ez itt\? \(1\. bekezdés\)/ }).click();
    await expect(note(page).getByRole("heading", { name: "Mit jelent ez itt?" })).toBeVisible();
  });

  test("selecting a few words never shows the paragraph note", async ({ page }) => {
    await page.goto(V2);
    await selectText(page, 'main article [data-para="0"]', "start");
    await page.getByRole("button", { name: "Magyarázd el" }).click();
    await expect(note(page).getByText(/nem találtam szócikket/)).toBeVisible();
    await expect(note(page).getByRole("heading", { name: "Mit jelent ez itt?" })).toHaveCount(0);
  });

  test("selecting a highlighted term explains that term, not its paragraph", async ({ page }) => {
    await page.goto(V2);
    await selectText(page, 'main article [data-para="0"] button[data-term]');
    await page.getByRole("button", { name: "Magyarázd el" }).click();
    await expect(note(page).getByText("Ebben a hírben:", { exact: true })).toBeVisible();
    await expect(note(page).getByRole("heading", { name: "Mit jelent ez itt?" })).toHaveCount(0);
  });

  test("the hero and the top three link to the story pages", async ({ page }) => {
    await page.goto("./");
    const link = page.getByRole("link", { name: "Olvasd el, elmagyarázva" });
    if ((await link.count()) === 0) test.skip(true, "the lead story is not written out in this data");
    const hrefs = await page.getByRole("region", { name: "Mai kiemelések" }).locator("[data-top] a[href*='/hir/']").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
    expect(hrefs.length).toBeGreaterThanOrEqual(3);
    await link.click();
    await expect(page).toHaveURL(/\/hir\/s-[0-9a-f]+\/$/);
    await page.getByRole("link", { name: "Vissza a hírekhez" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ma ennyit érdemes tudni.");
  });
});

test.describe("how we work", () => {
  test("the page explains sources, the AI checks, neutrality and how to report errors", async ({ page }) => {
    await page.goto("./hogyan-dolgozunk/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hogyan dolgozunk");
    for (const h of ["Honnan jönnek a hírek?", "Mire használjuk az AI-t?", "Hogyan ellenőrizzük?", "Semlegesség", "Amit soha", "Kapcsolat és hibajelentés"]) {
      await expect(page.getByRole("heading", { level: 2, name: h })).toBeVisible();
    }
    await expect(page.getByText(/Telex/).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "írj nekünk itt" })).toHaveAttribute("href", /github\.com\/Bizaza-devs\/politika360\/issues\/new/);
  });
});

test.describe("landing: today's highlights and Joey", () => {
  const hero = (page: Page) => page.getByRole("region", { name: "Mai kiemelések" });

  test("shows today's top written stories, numbered, with tappable terms", async ({ page }) => {
    await page.goto("./");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ma ennyit érdemes tudni.");
    const items = hero(page).locator("[data-top]");
    await expect(items).toHaveCount(5);
    await items.first().locator("button.term-mark").first().click();
    await expect(note(page).getByText("Ebben a hírben:", { exact: true })).toBeVisible();
  });

  test("Joey is drawn in 3D when WebGL is available, or as the 2D Joey otherwise", async ({ page }) => {
    await page.goto("./");
    const joey = hero(page).getByRole("img", { name: "Joey, a Politika360 kabalája" });
    await expect(joey).toBeVisible();
    await expect(joey).toHaveAttribute("data-joey3d", /^(2d|3d)$/);
  });

  test("with reduced motion, Joey stays the 2D Avatar Lab figure", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("./");
    await page.waitForTimeout(1200);
    await expect(hero(page).locator("[data-joey3d]")).toHaveAttribute("data-joey3d", "2d");
    await expect(hero(page).locator("[data-joey3d] canvas")).toHaveCSS("opacity", "0");
  });
});

test.describe("sections and sources", () => {
  test("category tabs filter every list", async ({ page }) => {
    await page.goto("./");
    const tabs = page.getByRole("navigation", { name: "Rovatok" });
    for (const cat of ["EU", "Világ", "Magyarország"]) {
      await tabs.getByRole("button", { name: new RegExp(`^${cat}`) }).click();
      await expect(tabs.getByRole("button", { name: new RegExp(`^${cat}`) })).toHaveAttribute("aria-pressed", "true");
      const shown = await page.$$eval("main [data-story] > p:first-child > span:first-child, main [data-news] > p > span:first-child", (els) =>
        els.map((e) => e.textContent),
      );
      for (const c of shown) expect(c).toBe(cat);
    }
    await tabs.getByRole("button", { name: /^Mind/ }).click();
    await expect(page.locator('section[aria-labelledby="friss"] li').first()).toBeVisible();
  });

  test("EU and international sources are listed, with the language noted", async ({ page }) => {
    await page.goto("./");
    const friss = page.locator('section[aria-labelledby="friss"]');
    await friss.getByText("Honnan jönnek a címek?").click();
    await expect(friss.locator("dt", { hasText: "Az EU intézményei" }).locator("xpath=following-sibling::dd[1]")).toContainText("Európai Parlament");
    await expect(friss.locator("dt", { hasText: "Nemzetközi lapok" }).locator("xpath=following-sibling::dd[1]")).toContainText("BBC");
    await page.getByRole("navigation", { name: "Rovatok" }).getByRole("button", { name: /^Világ/ }).click();
    await expect(friss.getByText("(angolul)").first()).toBeVisible();
  });

  test("an unreachable source is reported, not hidden: its dot is faded with a tooltip", async ({ page }) => {
    await page.goto("./");
    await expect(page.getByText(/Most nem érhető el: Telex/)).toBeVisible();
    const dot = page.locator('[data-down][title="Telex: nem elérhető most"]').first();
    await expect(dot).toBeVisible();
    expect(Number(await dot.evaluate((d) => getComputedStyle(d).opacity))).toBeLessThan(1);
  });

  test("few items at once: 6 written stories and 10 headlines, each with Továbbiak", async ({ page }) => {
    await page.goto("./");
    const stories = page.locator('section[aria-labelledby="kiirva"] article');
    await expect(stories).toHaveCount(6);
    await page.locator('section[aria-labelledby="kiirva"]').getByRole("button", { name: /^Továbbiak/ }).click();
    expect(await stories.count()).toBeGreaterThan(6);

    const rows = page.locator('section[aria-labelledby="friss"] li');
    await expect(rows).toHaveCount(10);
    await page.locator('section[aria-labelledby="friss"]').getByRole("button", { name: /^Továbbiak/ }).click();
    expect(await rows.count()).toBeGreaterThan(10);
    const times = await page.$$eval('section[aria-labelledby="friss"] li time', (ts) => ts.map((t) => t.getAttribute("datetime")!));
    expect(times).toEqual([...times].sort().reverse());
    // Switching tabs starts again from the first few.
    await page.getByRole("navigation", { name: "Rovatok" }).getByRole("button", { name: /^Mind/ }).click();
    expect(await rows.count()).toBeLessThanOrEqual(10);
  });

  test("both lists show when the data was last updated", async ({ page }) => {
    await page.goto("./");
    for (const id of ["kiirva", "friss"]) {
      await expect(page.locator(`section[aria-labelledby="${id}"]`).getByText(/^Frissítve: .+$/)).toBeVisible();
    }
  });
});

test.describe("live explanations (explain Worker, mocked)", () => {
  const select = (page: Page) => selectText(page, 'section[aria-labelledby="friss"] li time');

  test("when nothing pre-written fits, Joey thinks and shows the Worker's answer in context", async ({ page }) => {
    const bodies = await mockWorker(page, {
      delayMs: 600,
      body: {
        term: "Időpont",
        kind: "concept",
        text: "Egy hír megjelenésének ideje, óra és perc pontossággal. Itt azt mutatja, mikor írt a hírről utoljára egy lap.",
        inStory: "Itt azt mutatja, mikor írt a hírről utoljára egy lap.",
        example: "09:21 azt jelenti, reggel kilenc óra huszonegy perc.",
        facts: [{ label: "Formátum", value: "óra:perc" }],
      },
    });
    await page.goto("./");
    await select(page);
    await page.getByRole("button", { name: "Magyarázd el" }).click();
    const panel = note(page);
    await expect(panel.getByText("Gondolkodom…")).toBeVisible();
    await expect(panel.getByText("Élő AI-magyarázat, nem ellenőriztük kézzel")).toBeVisible();
    await expect(panel.getByRole("heading", { level: 3 })).toHaveText("Időpont");
    // One short piece of prose, quick facts and an example: no fixed headings.
    await expect(panel.getByText(/^Egy hír megjelenésének ideje, óra és perc pontossággal\. Itt azt mutatja/)).toBeVisible();
    await expect(panel.locator("dt", { hasText: "Formátum" })).toBeVisible();
    await expect(panel.getByText("Például:", { exact: true })).toBeVisible();
    await expect(panel.getByRole("heading", { level: 4 })).toHaveCount(0);
    await expect(panel.getByText("A hírről írt:")).toBeVisible();
    expect(bodies).toHaveLength(1);
    expect(bodies[0]).toMatchObject({ text: expect.any(String), storyId: expect.stringMatching(/^s-/), title: expect.any(String) });
  });

  test("a headline that is not written out sends its outlets and date as context (and the Worker's earlier answer shape still works)", async ({ page }) => {
    const bodies = await mockWorker(page, {
      body: { term: "Magyar Péter", inGeneral: "Magyar politikus; a cikk idején a hír szereplője.", inContext: "A címben ő a hír főszereplője.", example: "" },
    });
    await page.goto("./");
    await selectText(page, 'section[aria-labelledby="friss"] li h4', "start");
    await page.getByRole("button", { name: "Magyarázd el" }).click();
    await expect(note(page).getByText("Élő AI-magyarázat, nem ellenőriztük kézzel")).toBeVisible();
    await expect(note(page).getByText(/^Magyar politikus; a cikk idején a hír szereplője\. A címben/)).toBeVisible();
    expect(bodies[0]).toMatchObject({ outlets: expect.stringMatching(/\w/), date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), title: expect.any(String) });
  });

  test("plain words in a written story get a live answer, without the paragraph note", async ({ page }) => {
    const bodies = await mockWorker(page, {
      body: { term: "Tesztbekezdés", kind: "other", text: "Egy próbaszöveg, amely a felület működését mutatja be.", inStory: "", example: "", facts: [] },
    });
    await page.goto("./hir/s-b0e4a08d93/");
    await selectText(page, 'main article [data-para="0"]', "start");
    await page.getByRole("button", { name: "Magyarázd el" }).click();
    await expect(note(page).getByText("Élő AI-magyarázat, nem ellenőriztük kézzel")).toBeVisible();
    await expect(note(page).getByRole("heading", { name: "Mit jelent ez itt?" })).toHaveCount(0);
    expect(String(bodies[0].paragraph).length).toBeGreaterThan(20);
  });

  test("pre-written explanations come first: no Worker call for a known term", async ({ page }) => {
    const bodies = await mockWorker(page, { body: {} });
    await page.goto("./");
    await openAllNews(page);
    await selectText(page, '[data-term="kata"]');
    await page.getByRole("button", { name: "Magyarázd el" }).click();
    await expect(note(page).getByText("Forrás:")).toBeVisible();
    expect(bodies).toHaveLength(0);
  });

  test("rate limits show the Worker's message; failures fall back to the honest answer", async ({ page }) => {
    await mockWorker(page, { status: 429, body: { error: "rate_limited", message: "Túl sok kérés egyszerre. Próbáld újra egy perc múlva." } });
    await page.goto("./");
    await select(page);
    await page.getByRole("button", { name: "Magyarázd el" }).click();
    await expect(note(page).getByText("Túl sok kérés egyszerre. Próbáld újra egy perc múlva.")).toBeVisible();

    await mockWorker(page, { abort: true });
    await select(page);
    await page.getByRole("button", { name: "Magyarázd el" }).click();
    await expect(note(page).getByText(/nem találtam szócikket/)).toBeVisible();
  });
});

test.describe("Wikipedia lookups", () => {
  const rubio: WikiPage = {
    title: "Marco Rubio",
    description: "amerikai politikus",
    extract: "Marco Rubio amerikai politikus, a Republikánus Párt tagja. Korábban Florida szenátora volt.",
    thumbnail: true,
    qid: "Q1",
  };
  const item = (id: string) => ({ mainsnak: { datavalue: { value: { id } } } });
  const hu = (v: string) => ({ labels: { hu: { value: v } } });
  const wikidata = {
    Q1: {
      labels: { hu: { value: "Marco Rubio" } },
      claims: {
        P31: [item("Q5")],
        P106: [item("Q82955")],
        P39: [{ ...item("Q11"), qualifiers: { P580: [{ datavalue: { value: { time: "+2025-01-21T00:00:00Z" } } }] } }, { ...item("Q12"), qualifiers: { P582: [{ datavalue: { value: { time: "+2025-01-20T00:00:00Z" } } }] } }],
        P102: [item("Q29468")],
        P569: [{ mainsnak: { datavalue: { value: { time: "+1971-05-28T00:00:00Z", precision: 11 } } } }],
        P19: [item("Q8652")],
      },
    },
    Q82955: hu("politikus"),
    Q11: hu("az Egyesült Államok külügyminisztere"),
    Q12: hu("szenátor"),
    Q29468: hu("Republikánus Párt"),
    Q8652: hu("Miami"),
  };
  const amerika: WikiPage = { title: "Amerikai Egyesült Államok", description: "állam Észak-Amerikában", extract: "Az Amerikai Egyesült Államok szövetségi köztársaság Észak-Amerikában." };
  const amerikaShort: WikiPage = { title: "Amerika", description: "kontinens", extract: "Amerika a nyugati félteke két kontinensének együttes neve." };

  test("a selected person gets an infobox (Wikipedia + Wikidata) with attribution, and the live note says what it means here", async ({ page }, info) => {
    const queries = await mockWiki(page, { hu: [rubio], en: [] }, wikidata);
    const bodies = await mockWorker(page, {
      body: {
        term: "Marco Rubio",
        kind: "person",
        text: "Amerikai politikus. A hírben ő figyelmeztette a NATO-t az orosz–ukrán háború terjedésének kockázatára.",
        inStory: "Ő figyelmeztette a NATO-t az orosz–ukrán háború terjedésének kockázatára.",
        example: "",
        facts: [],
      },
    });
    await page.goto("./");
    await page.locator('section[aria-labelledby="friss"]').getByRole("button", { name: /^Továbbiak/ }).click();
    await selectWord(page, 'section[aria-labelledby="friss"] li h4', "Marco Rubio");
    await page.getByRole("button", { name: "Magyarázd el" }).click();
    const panel = note(page);
    await expect(panel.getByRole("heading", { level: 3 })).toHaveText("Marco Rubio");
    await expect(panel.getByText("amerikai politikus", { exact: true })).toBeVisible();
    const box = panel.getByRole("region", { name: "Adatlap" });
    await expect(box.locator("dt", { hasText: "Tisztség" }).locator("xpath=following-sibling::dd[1]")).toHaveText("az Egyesült Államok külügyminisztere");
    await expect(box.locator("dt", { hasText: "Párt" }).locator("xpath=following-sibling::dd[1]")).toHaveText("Republikánus Párt");
    await expect(box.locator("dt", { hasText: "Született" }).locator("xpath=following-sibling::dd[1]")).toHaveText("1971. május 28., Miami");
    await expect(box.locator("dt", { hasText: "Foglalkozás" }).locator("xpath=following-sibling::dd[1]")).toHaveText("politikus");
    await expect(box.getByRole("img", { name: "Marco Rubio" })).toBeVisible();
    await expect(panel.getByRole("link", { name: /Wikipédia: Marco Rubio/ })).toHaveAttribute("href", /hu\.wikipedia\.org\/wiki\/Marco_Rubio/);
    await expect(panel.getByRole("link", { name: "CC BY-SA 4.0" })).toBeVisible();
    // Under the card only the person's part in this story, introduced to fit a person.
    await expect(panel.getByText("Szerepe ebben a hírben:", { exact: true })).toBeVisible();
    await expect(panel.getByText(/^Szerepe ebben a hírben: Ő figyelmeztette a NATO-t/)).toBeVisible();
    await expect(panel.getByText("Élő AI-magyarázat, nem ellenőriztük kézzel")).toBeVisible();
    expect(queries).toEqual([]); // the exact title was found directly, no search needed
    expect(bodies[0]).toMatchObject({ text: "Marco Rubio", title: expect.stringContaining("Rubio") });
    await page.waitForTimeout(400);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/explain-person-${info.project.name}.png` });
  });

  test("an adjective finds its base word (amerikai -> Amerika); Wikipedia works without the Worker", async ({ page }, info) => {
    const queries = await mockWiki(page, { hu: [amerikaShort, amerika], en: [] });
    await page.goto("./");
    await page.locator('section[aria-labelledby="friss"]').getByRole("button", { name: /^Továbbiak/ }).click();
    await selectWord(page, 'section[aria-labelledby="friss"] li h4', "amerikai");
    await page.getByRole("button", { name: "Magyarázd el" }).click();
    const panel = note(page);
    await expect(panel.getByRole("heading", { level: 3 })).toHaveText("Amerika");
    await expect(panel.getByText(/nyugati félteke/)).toBeVisible();
    // The Worker is not configured here: Wikipedia alone, and no AI label.
    await expect(panel.getByText(/AI-magyarázat/)).toHaveCount(0);
    expect(queries[0]).toBe("hu:amerikai OR Amerika");
    await page.waitForTimeout(400);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/explain-adjective-${info.project.name}.png` });
  });

  test("a surname finds the full name, falling back to English Wikipedia", async ({ page }) => {
    const queries = await mockWiki(page, { hu: [], en: [{ title: "Marco Rubio", description: "American politician", extract: "Marco Rubio is an American politician and lawyer." }] });
    await page.goto("./");
    await page.locator('section[aria-labelledby="friss"]').getByRole("button", { name: /^Továbbiak/ }).click();
    await selectWord(page, 'section[aria-labelledby="friss"] li h4', "Rubio");
    await page.getByRole("button", { name: "Magyarázd el" }).click();
    await expect(note(page).getByRole("link", { name: /Wikipédia \(angol\): Marco Rubio/ })).toBeVisible();
    expect(queries).toEqual(["hu:Rubio", "en:Rubio"]);
  });

  test("the question box is a clearly marked demo that sends nothing", async ({ page }) => {
    await page.goto("./");
    await openAllNews(page);
    await page.locator('[data-term="kata"]').first().click();
    const panel = note(page);
    await expect(panel.getByText("Hamarosan")).toBeVisible();
    // Next.js prefetches the site's own pages (GET, same origin) when links come into view; those are not the
    // question. Anything else (another origin, a POST, or a URL carrying the question) would be.
    const requests: string[] = [];
    const origin = new URL(page.url()).origin;
    page.on("request", (r) => {
      const url = r.url();
      const ownPrefetch = ["GET", "HEAD"].includes(r.method()) && url.startsWith(origin) && !/kata|Mennyi/i.test(decodeURIComponent(url));
      if (!ownPrefetch) requests.push(`${r.method()} ${url}`);
    });
    await panel.getByLabel("Kérdezz erről…").fill("Mennyi a kata?");
    await panel.getByRole("button", { name: "Kérdés elküldése (bemutató)" }).click();
    await expect(panel.getByText(/A kérdésedet nem küldtük el sehova/)).toBeVisible();
    expect(requests).toEqual([]);
  });
});

test.describe("account and saving", () => {
  test("save, list, reopen and remove a term", async ({ page }) => {
    await page.goto("./");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await openAllNews(page);
    const term = page.locator('[data-term="kata"]').first();
    await term.scrollIntoViewIfNeeded();
    await term.click();
    const title = (await note(page).getByRole("heading", { level: 3 }).textContent())!.trim();
    await note(page).getByRole("button", { name: "Mentés" }).click();
    await expect(note(page).getByRole("button", { name: "Elmentve" })).toHaveAttribute("aria-pressed", "true");
    await note(page).getByRole("button", { name: "Magyarázat bezárása" }).click();

    const account = page.getByRole("button", { name: /Fiókom/ });
    await expect(account).toContainText("1");
    await account.click();
    const dialog = page.getByRole("dialog", { name: "Fiókom" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: title, exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(note(page).getByRole("heading", { level: 3 })).toHaveText(title);

    await account.click();
    await page.getByRole("dialog", { name: "Fiókom" }).getByRole("button", { name: /törlése$/ }).click();
    await expect(page.getByRole("dialog", { name: "Fiókom" }).getByText("Még üres.")).toBeVisible();
    await expect(note(page).getByRole("button", { name: "Mentés" })).toBeVisible();
  });

  test("the account panel closes with its button, Escape and an outside click", async ({ page }) => {
    await page.goto("./");
    const account = page.getByRole("button", { name: /Fiókom/ });
    const dialog = page.getByRole("dialog", { name: "Fiókom" });
    await account.click();
    await expect(account).toHaveAttribute("aria-expanded", "true");
    await dialog.getByRole("button", { name: "Bezárás" }).click();
    await expect(dialog).toBeHidden();
    await account.click();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(account).toBeFocused();
    await account.click();
    await page.locator("#mi-ez").click({ position: { x: 5, y: 5 } });
    await expect(dialog).toBeHidden();
  });
});

test.describe("waitlist", () => {
  test("the form fits its card: one-line button, input and button full width", async ({ page }) => {
    await page.goto("./#varolista");
    const card = await page.locator("#varolista").boundingBox();
    const input = await page.getByLabel("E-mail-cím").boundingBox();
    const button = await page.getByRole("button", { name: "Szóljatok, ha indul" }).boundingBox();
    expect(button!.height).toBeLessThanOrEqual(52); // one line of text
    expect(button!.x + button!.width).toBeLessThanOrEqual(card!.x + card!.width);
    expect(Math.abs(input!.width - button!.width)).toBeLessThan(2);
  });

  test("requires a valid email and the age checkbox, then confirms honestly", async ({ page }) => {
    await page.goto("./#varolista");
    const submit = page.getByRole("button", { name: "Szóljatok, ha indul" });
    await page.getByLabel("E-mail-cím").fill("nem-email");
    await submit.click();
    await expect(page.getByRole("status")).toHaveCount(0);
    await page.getByLabel("E-mail-cím").fill("teszt@example.com");
    await submit.click();
    await expect(page.getByRole("status")).toHaveCount(0); // checkbox still unticked
    await page.getByRole("checkbox").check();
    await submit.click();
    await expect(page.getByRole("status")).toContainText("Felírtunk");
  });
});

test.describe("mobile bottom sheet", () => {
  test("opens on a term tap and slides away when closed", async ({ page, isMobile }) => {
    test.skip(!isMobile, "mobile only");
    await page.goto("./");
    const panel = note(page);
    await expect(panel).not.toBeInViewport();
    await openAllNews(page);
    const term = page.locator('[data-term="kata"]').first();
    await term.scrollIntoViewIfNeeded();
    await term.click();
    await expect(panel).toBeInViewport();
    await panel.getByRole("button", { name: "Magyarázat bezárása" }).click();
    await expect(panel).not.toBeInViewport();
  });
});
