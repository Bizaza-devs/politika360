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

test.describe("pages load cleanly", () => {
  for (const path of ["./", "./iskolaknak/"]) {
    test(`no console errors or broken requests on ${path}`, async ({ page }) => {
      const errors = watchErrors(page);
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      // Hovering internal links triggers Next's prefetch, which used to 404 on the static export.
      for (const link of await page.locator('a[href^="/politika360"]').all()) {
        if (await link.isVisible()) await link.hover();
      }
      await page.waitForLoadState("networkidle");
      expect(errors).toEqual([]);
    });
  }

  test("every internal link and in-page anchor resolves", async ({ page, request }) => {
    test.slow(); // visits every page once per link
    for (const path of ["./", "./iskolaknak/"]) {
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
    expect(links.length).toBeGreaterThan(20);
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
    await nav.getByRole("link", { name: "Mi ez?" }).click();
    await expect(page).toHaveURL(/#mi-ez$/);
    await expect(page.locator("#mi-ez")).toBeInViewport();
    await nav.getByRole("link", { name: "Hírek" }).click();
    await expect(page.locator("#friss")).toBeInViewport();
    await nav.getByRole("link", { name: "Iskoláknak" }).click();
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
    await expect(page).toHaveURL(/#mi-ez$/);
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
    await expect(panel.getByText("Gondolkodom…")).toBeVisible();
    await expect(panel.getByText(/még nincs magyarázatom/)).toBeVisible();
    const chip = panel.locator("button.chip").first();
    if (await chip.count()) {
      const label = (await chip.textContent())!;
      await chip.click();
      await expect(panel.getByRole("heading", { level: 3 })).toContainText(label);
    }
  });

  test("selecting a phrase that touches a term explains that term", async ({ page }) => {
    await page.goto("./");
    await selectText(page, "[data-news] .space-y-4 p button[data-term]", "lead-in");
    await page.getByRole("button", { name: "Magyarázd el" }).click();
    await expect(note(page).getByText("Forrás:")).toBeVisible();
    await expect(note(page).getByText(/Ebben a hírben:/)).toBeVisible(); // the news item it was selected in
  });
});

test.describe("written-out stories (pipeline output)", () => {
  const kiirva = (page: Page) => page.locator('section[aria-labelledby="kiirva"]');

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

  test("a written-out story has a lede, highlighted terms, why it matters and its sources", async ({ page }) => {
    await page.goto("./");
    const story = kiirva(page).locator("article").first();
    await expect(story.getByRole("heading", { level: 3 })).toBeVisible();
    await expect(story.locator('[data-para="0"] button.term-mark').first()).toBeVisible();
    await expect(story.getByText("Miért fontos?")).toBeVisible();
    await expect(story.getByText("Fogalmak ebben a hírben")).toBeVisible();
    await expect(story.getByText(/AI írta a források címei/)).toBeVisible();
    await expect(story.getByText(/\d+ forrás alapján:/)).toBeVisible();
    expect(await story.locator("a[href^=http]").count()).toBeGreaterThanOrEqual(1);
  });

  test("Olvasd végig expands and collapses the story", async ({ page }) => {
    await page.goto("./");
    const story = kiirva(page).locator("article").first();
    const paras = story.locator("[data-para]");
    await expect(paras).toHaveCount(1);
    await story.getByRole("button", { name: "Olvasd végig" }).click();
    expect(await paras.count()).toBeGreaterThan(1);
    await story.getByRole("button", { name: "Kevesebb" }).click();
    await expect(paras).toHaveCount(1);
  });

  test("a highlighted term explains what it means in this story and in general", async ({ page }) => {
    await page.goto("./");
    const term = kiirva(page).locator('[data-term^="ai:"]').first();
    await term.scrollIntoViewIfNeeded();
    await term.click();
    const panel = note(page);
    await expect(panel.getByText("AI-magyarázat, nem ellenőriztük kézzel")).toBeVisible();
    await expect(panel.getByRole("heading", { name: "Ebben a hírben" })).toBeVisible();
    await expect(panel.getByRole("heading", { name: "Általában" })).toBeVisible();
    await expect(panel.getByText("A hírről írt:")).toBeVisible();
    await panel.getByRole("button", { name: "Mentés" }).click();
    await expect(panel.getByRole("button", { name: "Elmentve" })).toBeVisible();
  });

  test("a term chip opens the same explanation", async ({ page }) => {
    await page.goto("./");
    const chip = kiirva(page).locator("article").first().locator("[data-term-chip]").first();
    const label = (await chip.textContent())!.trim();
    await chip.click();
    await expect(note(page).getByRole("heading", { level: 3 })).toHaveText(label);
  });

  test("selecting plain text in a story explains it in the article's context", async ({ page }) => {
    await page.goto("./");
    await selectText(page, 'section[aria-labelledby="kiirva"] [data-para="0"]', "start");
    await page.getByRole("button", { name: "Magyarázd el" }).click();
    const panel = note(page);
    await expect(panel.getByRole("heading", { name: "Mit jelent ez itt?" })).toBeVisible();
    await expect(panel.getByRole("heading", { name: "Miért fontos?" })).toBeVisible();
    await expect(panel.getByText(/Ebben a hírben:/)).toBeVisible();
    const chip = panel.locator("button.chip").first();
    await chip.click();
    await expect(panel.getByRole("heading", { name: "Ebben a hírben" })).toBeVisible();
  });

  test("selecting a highlighted term adds what its paragraph means", async ({ page }) => {
    await page.goto("./");
    await selectText(page, 'section[aria-labelledby="kiirva"] [data-para="0"] button[data-term]');
    await page.getByRole("button", { name: "Magyarázd el" }).click();
    await expect(note(page).getByRole("heading", { name: "Ebben a bekezdésben" })).toBeVisible();
  });

  test("the hero links to its written-out story", async ({ page }) => {
    await page.goto("./");
    const link = page.getByRole("link", { name: "Olvasd el, elmagyarázva" });
    if ((await link.count()) === 0) test.skip(true, "the lead story is not written out in this data");
    const target = (await link.getAttribute("href"))!;
    await link.click();
    await expect(page.locator(target)).toBeInViewport();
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
    await expect(friss.locator("dt", { hasText: "Az EU intézményei" }).locator("xpath=following-sibling::dd[1]")).toContainText("Európai Parlament");
    await expect(friss.locator("dt", { hasText: "Nemzetközi lapok" }).locator("xpath=following-sibling::dd[1]")).toContainText("BBC");
    await page.getByRole("navigation", { name: "Rovatok" }).getByRole("button", { name: /^Világ/ }).click();
    await expect(friss.getByText("(angolul)").first()).toBeVisible();
  });

  test("an unreachable source is reported, not hidden", async ({ page }) => {
    await page.goto("./");
    await expect(page.getByText(/Most nem érhető el: Telex/)).toBeVisible();
  });

  test("the headline list shows more on request", async ({ page }) => {
    await page.goto("./");
    const rows = page.locator('section[aria-labelledby="friss"] li');
    const more = page.getByRole("button", { name: /^Még \d+ hír$/ });
    if ((await more.count()) === 0) test.skip(true, "not enough headlines in this data");
    const before = await rows.count();
    await more.click();
    expect(await rows.count()).toBeGreaterThan(before);
    await page.getByRole("button", { name: "Kevesebb hír" }).click();
    await expect(rows).toHaveCount(before);
  });
});

test.describe("account and saving", () => {
  test("save, list, reopen and remove a term", async ({ page }) => {
    await page.goto("./");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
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
    const term = page.locator('[data-term="kata"]').first();
    await term.scrollIntoViewIfNeeded();
    await term.click();
    await expect(panel).toBeInViewport();
    await panel.getByRole("button", { name: "Magyarázat bezárása" }).click();
    await expect(panel).not.toBeInViewport();
  });
});
