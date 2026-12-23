// Builds the site with the e2e fixture (stories with deterministic test AI text) and a fake
// explain Worker URL, then runs Playwright.
// Usage: npm run test:e2e [-- <playwright args>]
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const fixture = fileURLToPath(new URL("./fixtures/articles.json", import.meta.url));
// A small archive: one written story no longer in the feed, one headline cluster, and one live story again.
const fixtureArchive = fileURLToPath(new URL("./fixtures/archive", import.meta.url));
const fixtureCountries = fileURLToPath(new URL("./fixtures/countries", import.meta.url));
const run = (cmd, args, env = {}) => {
  const r = spawnSync(cmd, args, { stdio: "inherit", shell: process.platform === "win32", env: { ...process.env, ...env } });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

// The explain Worker URL points at a fake host; the tests intercept its requests.
// --real [file]: build with real pipeline output (default ../data/articles.json) and run e2e/real-data.spec.ts.
const realAt = process.argv.indexOf("--real");
const real = realAt >= 0;
const realFile = real && process.argv[realAt + 1] && !process.argv[realAt + 1].startsWith("-") ? process.argv[realAt + 1] : undefined;
const passThrough = process.argv.slice(2).filter((a, i, all) => a !== "--no-build" && a !== "--real" && !(real && a === realFile && all[i - 1] === "--real"));

if (!process.argv.includes("--no-build")) {
  const articles = real ? (realFile ?? fileURLToPath(new URL("../../data/articles.json", import.meta.url))) : fixture;
  run("npm", ["run", "build"], {
    ARTICLES_FILE: articles,
    ...(real ? {} : { ARCHIVE_DIR: fixtureArchive, COUNTRIES_DIR: fixtureCountries }),
    NEXT_PUBLIC_EXPLAIN_API: "https://explain.test/explain",
  });
}
run("npx", ["playwright", "test", ...(real ? ["e2e/real-data.spec.ts"] : []), ...passThrough], real ? { REAL_DATA: "1" } : {});
