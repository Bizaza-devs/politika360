import { expect, test, type Page } from "@playwright/test";

// Front page order (landing, "3 perc alatt a nap", "Neked", the rest), preferences in the "Fiókom" panel, and the
// account tab of a build without Supabase. Runs on the fixture build (e2e/run.mjs), on desktop, a phone and 375px.

const hero = (page: Page) => page.getByRole("region", { name: "Mai kiemelések" });
const daily = (page: Page) => page.locator("#napi-osszefoglalo");
const neked = (page: Page) => page.locator('[data-section="neked"]');
const dialog = (page: Page) => page.getByRole("dialog", { name: "Fiókom" });

/** Opens "Mi érdekel?" from the "Neked" prompt and picks the given chips. */
async function choose(page: Page, chips: string[]) {
  await neked(page).getByRole("button", { name: /Beállítom|Beállítások|Beállítás/ }).click();
  await expect(dialog(page).getByRole("tab", { name: "Mi érdekel?" })).toHaveAttribute("aria-selected", "true");
  for (const c of chips) {
    const chip = dialog(page).getByRole("button", { name: c, exact: true });
    await chip.click();
    await expect(chip).toHaveAttribute("aria-pressed", "true");
  }
  await page.keyboard.press("Escape");
}

for (const viewport of [null, { width: 375, height: 812 }]) {
  test.describe(viewport ? "375px" : "default viewport", () => {
    if (viewport) test.use({ viewport });

    test.beforeEach(async ({ page }) => {
      await page.goto("./");
      await page.evaluate(() => localStorage.clear());
      await page.reload();
    });

    test("the daily summary sits right under the landing, with linked items", async ({ page }) => {
      await expect(daily(page).getByRole("heading", { name: "3 perc alatt a nap" })).toBeVisible();
      await expect(daily(page)).toContainText("kb. 3 perc");
      await expect(daily(page).locator("[data-daily-item]")).toHaveCount(6);
      // Order: landing, daily summary, "Neked".
      const order = await page.evaluate(() =>
        [...document.querySelectorAll('section[aria-label="Mai kiemelések"], #napi-osszefoglalo, [data-section="neked"], nav[aria-label="Rovatok"]')].map(
          (n) => n.id || n.getAttribute("data-section") || n.getAttribute("aria-label"),
        ),
      );
      expect(order).toEqual(["Mai kiemelések", "napi-osszefoglalo", "neked", "Rovatok"]);
      // A written story opens its own page; one that is not written out links to the outlet.
      const first = daily(page).locator('[data-daily-item="s-5325884def"]');
      await first.getByRole("link", { name: "Elolvasom" }).click();
      await expect(page).toHaveURL(/\/hir\/s-5325884def\/$/);
      await page.goBack();
      const outside = daily(page).locator('[data-daily-item="s-e52d636d8a"]').getByRole("link", { name: /A forrás/ });
      await expect(outside).toHaveAttribute("href", /^https:\/\//);
      await expect(outside).toHaveAttribute("target", "_blank");
    });

    test("the landing's top three prefers Hungarian and EU stories over the less covered world story", async ({ page }) => {
      const ids = await hero(page).locator("ol > li [data-story]").evaluateAll((els) => els.map((e) => e.getAttribute("data-story")));
      expect(ids).toHaveLength(3);
      expect(ids).not.toContain("s-6b959d29c9");
      expect(ids[0]).toBe("s-5325884def"); // six outlets
    });

    test("without preferences, 'Neked' is a prompt; preferences put matching stories first, most matches on top", async ({ page }) => {
      await expect(neked(page).locator("[data-foryou]")).toHaveCount(0);
      await expect(neked(page)).toContainText("Válaszd ki");
      await choose(page, ["Klubrádió", "Teszt Szerző"]);
      const items = neked(page).locator("[data-foryou]");
      await expect(items.first()).toHaveAttribute("data-foryou", "s-e52d636d8a"); // outlet + author: two matches
      await expect(items.first()).toContainText("Mert érdekel: Klubrádió, Teszt Szerző");
      const ids = await items.evaluateAll((els) => els.map((e) => e.getAttribute("data-foryou")));
      expect(ids.length).toBeGreaterThan(1);
      // Single matches follow, newest first.
      expect(ids.slice(1)).toEqual(["s-6c98bf99f7", "s-5747a83267", "s-b0e4a08d93", "s-a8645d56c8", "s-5325884def"].slice(0, ids.length - 1));
      // Shown once: not repeated in the lists below.
      for (const id of ids) await expect(page.locator(`section[aria-labelledby="kiirva"] [data-story="${id}"], section[aria-labelledby="friss"] [data-story="${id}"]`)).toHaveCount(0);
      // Stored in this browser: still there after a reload.
      await page.reload();
      await expect(neked(page).locator("[data-foryou]").first()).toHaveAttribute("data-foryou", "s-e52d636d8a");
    });

    test("categories and topics count too, and 'Mindet törlöm' clears them", async ({ page }) => {
      await choose(page, ["EU"]);
      await expect(neked(page).locator("[data-foryou]").first()).toContainText("Mert érdekel: EU");
      await neked(page).getByRole("button", { name: "Mi érdekel? Beállítás" }).click();
      await dialog(page).getByRole("searchbox").fill("költségvetés");
      await dialog(page).getByRole("button", { name: "költségvetés", exact: true }).click();
      await page.keyboard.press("Escape");
      await expect(neked(page).locator("[data-foryou]").first()).toContainText(/költségvetés/);
      await neked(page).getByRole("button", { name: "Mi érdekel? Beállítás" }).click();
      await dialog(page).getByRole("button", { name: "Mindet törlöm" }).click();
      await page.keyboard.press("Escape");
      await expect(neked(page).locator("[data-foryou]")).toHaveCount(0);
    });

    test("without Supabase settings the account tab says accounts are coming; saving still works locally", async ({ page }) => {
      await page.getByRole("button", { name: /Fiókom/ }).click();
      await dialog(page).getByRole("tab", { name: "Fiók" }).click();
      await expect(dialog(page)).toContainText("A fiókok hamarosan jönnek");
      await expect(dialog(page).getByLabel("Jelszó")).toHaveCount(0);
      await dialog(page).getByRole("tab", { name: /Mentések/ }).click();
      await expect(dialog(page)).toContainText("Még üres");
    });
  });
}
