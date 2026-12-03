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
 * Scrolls first and lets the scroll settle, because the reader hides its button on scroll.
 */
async function selectText(page: Page, selector: string, mode: "node" | "lead-in" = "node") {
  await page.locator(selector).first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.evaluate(
    ({ selector, mode }) => {
      const el = document.querySelector(selector)!;
      const range = document.createRange();
      if (mode === "lead-in" && el.previousSibling?.firstChild) {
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
    expect(data.outlets).toHaveLength(13);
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
    const term = page.locator("article button.term-mark").first();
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
    await expect(panel.getByText(/Erre még nincs ellenőrzött magyarázatom/)).toBeVisible();
    const chip = panel.locator("button.chip").first();
    if (await chip.count()) {
      const label = (await chip.textContent())!;
      await chip.click();
      await expect(panel.getByRole("heading", { level: 3 })).toContainText(label);
    }
  });

  test("selecting a phrase that touches a term explains that term", async ({ page }) => {
    await page.goto("./");
    await selectText(page, "article .space-y-4 p button[data-term]", "lead-in");
    await page.getByRole("button", { name: "Magyarázd el" }).click();
    await expect(note(page).getByText("Forrás:")).toBeVisible();
  });
});

test.describe("AI story explainers (pipeline output)", () => {
  test("stories show an AI summary and key terms without any selection", async ({ page }) => {
    await page.goto("./");
    const blocks = page.locator("[data-story-ai]");
    await expect(blocks.first()).toBeVisible();
    expect(await blocks.count()).toBeGreaterThan(1);
    await expect(blocks.first().getByText("Kulcsfogalmak")).toBeVisible();
    await expect(blocks.first().locator("dd").first()).not.toBeEmpty();
    await expect(blocks.first().getByText(/gépi összefoglaló/)).toBeVisible();
  });

  test("Bővebben expands and collapses the summary", async ({ page }) => {
    await page.goto("./");
    const block = page.locator('section[aria-labelledby="friss"] [data-story-ai]').first();
    const toggle = block.getByRole("button", { name: "Bővebben" });
    await toggle.scrollIntoViewIfNeeded();
    const paras = block.locator("[id] > p");
    await expect(paras).toHaveCount(1);
    await toggle.click();
    await expect(block.getByRole("button", { name: "Kevesebb" })).toHaveAttribute("aria-expanded", "true");
    expect(await paras.count()).toBeGreaterThan(1);
    await block.getByRole("button", { name: "Kevesebb" }).click();
    await expect(paras).toHaveCount(1);
  });

  test("an AI term opens a labelled explanation with the story's sources and can be saved", async ({ page }) => {
    await page.goto("./");
    const term = page.locator('section[aria-labelledby="friss"] [data-term^="ai:"]').first();
    await term.scrollIntoViewIfNeeded();
    await term.click();
    const panel = note(page);
    await expect(panel.getByText("AI-magyarázat, nem ellenőriztük kézzel")).toBeVisible();
    await expect(panel.getByText("A hírről írt:")).toBeVisible();
    await panel.getByRole("button", { name: "Mentés" }).click();
    await expect(panel.getByRole("button", { name: "Elmentve" })).toBeVisible();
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
