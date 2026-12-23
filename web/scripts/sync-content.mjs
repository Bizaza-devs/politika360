// Copies the shared content (../content) into src/content so the app can import it at build time,
// and the pipeline's ../data/articles.json next to it. The articles file is also published at
// <site>/data/articles.json so anyone can reuse or check the data.
// ARTICLES_FILE overrides the articles source (the e2e tests use a fixture); ARCHIVE_DIR does the same for the
// news archive (../data/archive, see pipeline/src/archive.mjs), which is copied to src/content/archive.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, "..", "..", "content");
const dest = join(here, "..", "src", "content");
const articles = resolve(process.env.ARTICLES_FILE ?? join(here, "..", "..", "data", "articles.json"));
const publicData = join(here, "..", "public", "data");
const archive = resolve(process.env.ARCHIVE_DIR ?? join(here, "..", "..", "data", "archive"));

if (!existsSync(src)) {
  console.error(`sync-content: missing ${src}`);
  process.exit(1);
}
rmSync(dest, { recursive: true, force: true });
mkdirSync(dest, { recursive: true });
cpSync(src, dest, { recursive: true, filter: (p) => !p.endsWith(".md") });

rmSync(publicData, { recursive: true, force: true });
if (existsSync(articles)) {
  cpSync(articles, join(dest, "articles.json"));
  mkdirSync(publicData, { recursive: true });
  cpSync(articles, join(publicData, "articles.json"));
  console.log(`sync-content: copied ../content and ${articles}`);
} else {
  console.warn(`sync-content: ${articles} not found; the live feed will be empty (run the pipeline: cd pipeline && npm run update)`);
}

// National news per country (../data/countries, see pipeline/src/country-news.mjs).
const countries = resolve(process.env.COUNTRIES_DIR ?? join(here, "..", "..", "data", "countries"));
if (existsSync(countries)) cpSync(countries, join(dest, "countries"), { recursive: true });
else console.warn(`sync-content: ${countries} not found; the country pages have no news yet`);

if (existsSync(archive)) {
  cpSync(archive, join(dest, "archive"), { recursive: true });
  console.log(`sync-content: copied the archive from ${archive}`);
} else {
  console.warn(`sync-content: ${archive} not found; only the stories of the last 48 hours get pages`);
}

// Every checked explanation in one file: story pages load it after they are shown instead of carrying all of them.
mkdirSync(publicData, { recursive: true });
const explainDir = join(dest, "explain");
const explains = existsSync(explainDir) ? readdirSync(explainDir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(join(explainDir, f), "utf8"))) : [];
writeFileSync(join(publicData, "explains.json"), JSON.stringify(Object.fromEntries(explains.map((e) => [e.id, e]))));
