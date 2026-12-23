// Fetches every national and international feed once and prints which work: items, items from the last 72 hours, newest item, a sample.
// Runs in GitHub Actions (feed-check.yml), where the pipeline itself runs, because some sites refuse datacenter IPs.
// Exit code 1 only when a country has fewer than two working outlets.
import { COUNTRIES } from "../src/countries.mjs";
import { OUTLETS } from "../src/outlets.mjs";
import { fetchOutlet } from "../src/feeds.mjs";

let bad = 0;
for (const c of [...COUNTRIES, { code: "WORLD", outlets: OUTLETS.filter((o) => o.group === "world") }]) {
  const rows = await Promise.all(c.outlets.map(async (o) => ({ o, r: await fetchOutlet(o, { timeoutMs: 20000 }) })));
  const live = rows.filter(({ r }) => r.items.some((i) => Date.now() - Date.parse(i.published) < 72 * 3600e3));
  if (live.length < 2) bad++;
  console.log(`== ${c.code} ${live.length}/${rows.length}`);
  for (const { o, r } of rows) {
    const fresh = r.items.filter((i) => Date.now() - Date.parse(i.published) < 72 * 3600e3).length;
    const newest = r.items.map((i) => i.published).sort().at(-1) ?? "-";
    console.log(`${fresh ? "ok  " : "FAIL"} ${o.id} items=${r.items.length} fresh=${fresh} newest=${newest} ${r.error ?? ""} | ${(r.items[0]?.title ?? "").slice(0, 70)}`);
  }
}
process.exit(bad ? 1 : 0);
