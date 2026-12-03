<p align="center"><img src="brand/logo-mark.svg" width="72" alt="Politika360 logo"></p>

# Politika360

**"We don't tell you who to vote for. We show you what it's about."**

Politika360 is a Hungarian political news explainer for 16–25 year olds. Every 30 minutes it collects political headlines from 13 Hungarian outlets across the political spectrum, groups the ones about the same story, and shows which outlets covered it. For the main stories, Gemini writes a short, neutral description and explains the key terms in plain language, right next to the story. Readers can also **select any text** to get a checked explanation of the term. School project, 2026.

**Live site:** https://bizaza-devs.github.io/politika360/

The site's text is Hungarian; code, comments and docs are English.

## How it works

```
 13 outlet RSS feeds ──► pipeline/ (GitHub Actions, every 30 min)
                          1. fetch feeds (one polite request per outlet)
                          2. keep political headlines from the last 48 hours
                          3. group headlines about the same story
                          4. Gemini: neutral description + key-term explanations
                             (new or grown stories only; output is checked)
                          5. write data/articles.json, commit it if it changed
                                   │
                                   ▼
                       web/ (Next.js static export) ──► GitHub Pages
                          reads data/articles.json + content/ at build time
```

| Path | What |
|---|---|
| `pipeline/` | The news pipeline (Node 22+, no framework). `src/outlets.mjs` lists the 13 outlets, `src/feeds.mjs` fetches and filters, `src/cluster.mjs` groups stories, `src/gemini.mjs` writes the AI explanations, `src/run.mjs` ties it together |
| `data/articles.json` | Pipeline output: stories, which outlets covered each one, and the AI text. Also published at `<site>/data/articles.json` |
| `web/` | Next.js 16 + Tailwind 4 site, static export for GitHub Pages |
| `web/e2e/` | Playwright interaction tests (every button and link) and a fixture data file |
| `content/news/`, `content/explain/` | Hand-written news items and checked term explanations. Schema: `content/SCHEMA-hirek.md` |
| `content/topics/`, `content/eu-countries.json` | Background material for the explanations |
| `brand/`, `design/posters/`, `docs/iskola/` | Brand, posters and the school project document (Hungarian) |
| `.github/workflows/` | `news-pipeline.yml` (scheduled data update + deploy), `pages.yml` (build and deploy), `ci.yml` (tests) |

## Setup

### 1. Add the Gemini API key (required for AI explanations)

Create a key in [Google AI Studio](https://aistudio.google.com/api-keys), then in the GitHub repo go to **Settings → Secrets and variables → Actions → New repository secret**:

- Name: `GEMINI_API_KEY`
- Value: your key

The key is read only by the pipeline in GitHub Actions. It is never sent to the browser, never logged and never written to any file. Without the secret the pipeline still runs: stories keep their earlier AI text and new stories show headlines only.

Optional: a repository **variable** `GEMINI_MODEL` overrides the default model (`gemini-3.5-flash-lite`, the low-cost model as of December 2026).

### 2. GitHub Pages

**Settings → Pages → Source: GitHub Actions.** The `pages.yml` workflow deploys on every push to `main`, and the pipeline calls it after each data update.

### 3. Schedule

`news-pipeline.yml` runs every 30 minutes (minutes 7 and 37). This matches the site's promise of fresh headlines. It stays cheap because Gemini only explains new stories, or stories that at least two more outlets have picked up, capped at 12 calls per run (`MAX_AI_PER_RUN`). A commit is only made when the data actually changed.

If you prefer fewer commits, change the cron to hourly (`"7 * * * *"`) or daily (`"7 5 * * *"`). Daily is enough for a weekly-review use, but the "Friss hírek" list will then be up to a day old.

## Run locally

Requires Node 22 or newer.

```bash
# 1. Update data/articles.json from the live feeds
cd pipeline
npm ci
npm run update:no-ai          # headlines and grouping only, no key needed
# or, with a key: copy .env.example to .env (git-ignored), fill in GEMINI_API_KEY, then
npm run update:env

# 2. Run the site
cd ../web
npm ci
npm run dev                   # http://localhost:3000, copies ../content and ../data first
npm run build                 # static export to web/out (served under /politika360)
npm start                     # serves web/out at http://localhost:4173/politika360/
```

## Tests

```bash
cd pipeline && npm test       # unit tests: parsing, filtering, grouping, Gemini calls (mocked), copy guard
cd web && npx playwright install chromium
cd web && npm run test:e2e    # builds with e2e/fixtures/articles.json, then runs Playwright on desktop and mobile
```

The Playwright suite clicks every interactive part: header and footer navigation, term buttons, explanation chips, text selection, AI summaries and terms, saving and the account panel, the waitlist form and the mobile bottom sheet. It also fails on any console error or broken request. CI (`ci.yml`) runs both suites on pull requests.

The fixture's AI text is marked as test text ("Tesztösszefoglaló"). Real Gemini output only comes from the pipeline.

## Neutrality and copyright rules

- **No copied article text.** Only each outlet's headline, link and time are stored and shown, always with a link to the original. The RSS leads are used as Gemini input only and are never published.
- **Paraphrase check.** The pipeline rejects any AI answer that shares 8 or more consecutive words with an outlet's headline or lead, then asks once more. If the second answer also fails, the story gets no AI text.
- **Neutral AI text.** Gemini may only use facts present in the outlets' headlines and leads, must attribute claims and differing accounts with equal weight, and must avoid loaded adjectives, opinions and predictions. AI text is always labelled on the site, with the model and time, and readers are pointed to the original articles.
- **Checked explanations first.** Hand-written explanations in `content/explain/` are backed by official sources (Hungarian Parliament, National Legislation Database, National Election Office, EU institutions) and take priority over AI explanations.
- **Outlets are never labelled politically or ranked.** Stories are ordered by how many outlets covered them and how recent they are.
- **Polite fetching.** One request per outlet feed per run, with an identifying user agent, using only public RSS feeds that the outlets publish for syndication.
- No party money, no sponsors, no political ads.

All content and data are public, so anyone can check them and report mistakes.
