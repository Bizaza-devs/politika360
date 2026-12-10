// One-off: rebuilds data/archive from every committed version of data/articles.json (oldest first), so the
// archive also holds the stories from before the archive existed. Safe to re-run: archiving is idempotent.
// Usage (from pipeline/): node scripts/backfill-archive.mjs
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { archiveFeed } from "../src/archive.mjs";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const dir = join(repo, "data", "archive");
const git = (...a) => execFileSync("git", a, { cwd: repo, encoding: "utf8", maxBuffer: 1 << 28 });
const commits = git("log", "--reverse", "--format=%H", "--", "data/articles.json").split("\n").filter(Boolean);
const touched = new Set();
for (const c of commits) {
  let doc;
  try {
    doc = JSON.parse(git("show", `${c}:data/articles.json`));
  } catch {
    continue; // deleted or unreadable in that commit
  }
  for (const m of archiveFeed(doc, { dir })) touched.add(m);
}
console.log(`backfill: ${commits.length} versions of articles.json -> days ${[...touched].sort().join(", ") || "none"}`);
