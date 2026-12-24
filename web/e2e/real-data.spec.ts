import { expect, test, type Page } from "@playwright/test";

// End-to-end check against REAL pipeline output (npm run test:e2e:real). Generic on purpose:
// the stories change every 30 minutes. The explain Worker and Wikipedia are mocked; everything else is real.
const WORKER = "https://explain.test/explain";
const SHOTS = process.env.SHOTS_DIR;

async function mockWorker(page: Page) {
  const bodies: Record<string, unknown>[] = [];
  await page.route(WORKER, async (route) => {
    const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type", "access-control-allow-methods": "POST, OPTIONS" };
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const body = route.request().postDataJSON();
    bodies.push(body);
    return route.fulfill({
      headers: { ...cors, "content-type": "application/json" },
      body: JSON.stringify({ term: body.text, kind: "other", text: "Tesztválasz a helyi tesztből: így jelenik meg az élő magyarázat.", inStory: "", example: "", facts: [] }),
    });
  });
  return bodies;
}

/** Wikipedia finds nothing, so selections go to the (mocked) Worker. */
async function mockWiki(page: Page) {
  await page.route(/https:\/\/(hu|en)\.wikipedia\.org\//, (route) =>
    route.fulfill({ headers: { "access-control-allow-origin": "*", "content-type": "application/json" }, body: JSON.stringify({ query: { search: [] } }) }),
  );
}

async function select(page: Page, selector: string) {
  await page.locator(selector).first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.evaluate((selector) => {
    const el = document.querySelector(selector)!;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const text = walker.nextNode()!;
    const range = document.createRange();
    range.setStart(text, 0);
    range.setEnd(text, Math.min(30, text.textContent!.length));
    window.getSelection()!.removeAllRanges();
    window.getSelection()!.addRange(range);
    document.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
  }, selector);
}

test("real data: written stories first, newest first, few at a time, explanations everywhere", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  const bodies = await mockWorker(page);
  await mockWiki(page);
  await page.goto("./");
  await page.waitForLoadState("networkidle");
  if (SHOTS) {
    // Let 3D Joey fade in and the highlighter strokes finish drawing.
    await page.locator('[data-joey3d="3d"]').waitFor({ timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${SHOTS}/real-hero-${info.project.name}.png` });
  }

  const written = page.locator('section[aria-labelledby="kiirva"] article');
  await expect(written.first()).toBeVisible();
  expect(await written.count()).toBeLessThanOrEqual(6);
  const writtenTimes = await page.$$eval('section[aria-labelledby="kiirva"] article > p time', (ts) => ts.map((t) => t.getAttribute("datetime")!));
  expect(writtenTimes).toEqual([...writtenTimes].sort().reverse());
  const rows = page.locator('section[aria-labelledby="friss"] li');
  expect(await rows.count()).toBeLessThanOrEqual(10);

  await page.locator("#kiirva").evaluate((el) => el.scrollIntoView({ block: "start" }));
  await page.waitForTimeout(300);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/real-written-${info.project.name}.png` });

  // Any headline can be explained (mocked Worker), with outlets and date as context.
  await select(page, 'section[aria-labelledby="friss"] li h4');
  await page.getByRole("button", { name: "Magyarázd el" }).click();
  await expect(page.getByText("Élő AI-magyarázat, nem ellenőriztük kézzel")).toBeVisible();
  expect(bodies.at(-1)).toMatchObject({ outlets: expect.any(String), date: expect.stringMatching(/^\d{4}-/) });
  await page.locator("#friss").evaluate((el) => el.scrollIntoView({ block: "start" }));
  await page.waitForTimeout(300);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/real-headline-explained-${info.project.name}.png` });

  // A written story opens on its own page; a highlighted term from the real AI text opens its explanation.
  await written.first().getByRole("link", { name: /^Olvasd el/ }).click();
  await expect(page).toHaveURL(/\/hir\/s-[0-9a-f]+\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  if (SHOTS) {
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${SHOTS}/real-story-page-${info.project.name}.png`, fullPage: true });
  }
  const term = page.locator("main article button.term-mark").first();
  if (await term.count()) {
    await term.click();
    await expect(page.getByRole("complementary", { name: "Magyarázat" }).getByText("Ebben a hírben:", { exact: true })).toBeVisible();
  }

  expect(errors).toEqual([]);
});
