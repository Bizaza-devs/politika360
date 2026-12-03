<p align="center"><img src="brand/logo-mark.svg" width="72" alt="Politika360 logo"></p>

# Politika360

**"We don't tell you who to vote for. We show you what it's about."**

Politika360 is a Hungarian political news explainer for 16–25 year olds. Every 30 minutes it collects headlines from 13 Hungarian outlets across the political spectrum, the EU institutions' press releases and four international outlets, groups the ones about the same story, and shows who covered it. Stories covered by at least three outlets are **written out** by Gemini as a short, neutral news item in its own words, with the key terms highlighted and explained. Readers can **select any text** and get it explained in the context of that article: what it means there and why it matters. School project, 2026.

**Live site:** https://bizaza-devs.github.io/politika360/

The site's text is Hungarian; code, comments and docs are English.

## How it works

```
 20 public RSS feeds ──► pipeline/ (GitHub Actions, every 30 min)
 (13 Hungarian,            1. fetch feeds (one polite request per source)
  3 EU institutions,       2. keep the last 48 hours (Hungarian: political headlines only)
  4 international)         3. group headlines about the same story, per source group
                           4. Gemini writes out stories with enough sources: headline, lede,
                              paragraphs, a context note per paragraph, why it matters, terms
                              (new or grown stories only; output is checked)
                           5. write data/articles.json, commit it if it changed
                                   │
                                   ▼
                       web/ (Next.js static export) ──► GitHub Pages
                          reads data/articles.json + content/ at build time
```

| Path | What |
|---|---|
| `pipeline/` | The news pipeline (Node 22+, no framework). `src/outlets.mjs` lists the 20 sources in three groups, `src/feeds.mjs` fetches and filters, `src/cluster.mjs` groups stories, `src/gemini.mjs` writes the stories out, `src/run.mjs` ties it together |
| `data/articles.json` | Pipeline output: stories, which outlets covered each one, and the AI text. Also published at `<site>/data/articles.json` |
| `web/` | Next.js 16 + Tailwind 4 site, static export for GitHub Pages |
| `web/e2e/` | Playwright interaction tests (every button and link) and a fixture data file |
| `content/news/`, `content/explain/` | Hand-written news items and checked term explanations. Schema: `content/SCHEMA-hirek.md` |
| `content/topics/`, `content/eu-countries.json` | Background material for the explanations |
| `brand/`, `design/posters/`, `docs/iskola/` | Brand (mascot: Joey), posters and the school project document (Hungarian) |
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

`news-pipeline.yml` runs every 30 minutes (minutes 7 and 37). This matches the site's promise of fresh headlines. It stays cheap because Gemini only writes out new stories, or stories that at least two more sources have picked up since, capped at 15 calls per run (`MAX_AI_PER_RUN`) and shared between the Hungarian, EU and world sections (2 : 1 : 1). A commit is only made when the data actually changed.

If you prefer fewer commits, change the cron to hourly (`"7 * * * *"`) or daily (`"7 5 * * *"`). Daily is enough for a weekly-review use, but the "Friss hírek" list will then be up to a day old.

## What the site shows

1. **Hero:** the Hungarian story most sources covered in the last 12 hours.
2. **Category tabs** (Mind / Magyarország / EU / Világ) that filter every list.
3. **Kiírva és elmagyarázva:** written-out stories, newest first. Each has a neutral headline, the sources right under it, a lede, paragraphs with highlighted terms, "Miért fontos?" and the term list.
4. **Friss hírek:** every other story as the source's own headline with who covered it, newest first.
5. **A hét hírei, ellenőrzött forrásból:** hand-written news items with checked explanations (`content/news/`).

Which stories get written out (`GROUPS` in `pipeline/src/outlets.mjs`): Hungarian stories once at least **3 outlets** cover them; EU stories from the institution's own press release (the official primary source); international stories once at least 2 outlets cover them.

### Explanations in context

- Clicking a highlighted term shows what it means **in this story**, what it means in general, and an example.
- Selecting any text in a written-out story shows what that paragraph means and why it matters ("Mit jelent ez itt?", "Miért fontos?"), the story's terms, and its sources. If the selection touches a term, the term's explanation is shown together with the paragraph note.
- All of this is generated by the pipeline ahead of time, so no AI call (and no key) is ever needed in the browser.
- Checked, hand-written explanations from `content/explain/` always win when a selection matches one.
- Headline-only stories (not written out yet) only get the checked explanations.

### Sources and their feeds

| Group | Sources |
|---|---|
| Hungarian | Telex, 444, HVG, 24.hu, Klubrádió, Magyar Nemzet, Magyar Hírlap, Origo, Világgazdaság, Index, Portfolio, Magyar Hang, Euronews (Hungarian) |
| EU institutions | European Parliament, Council of the EU, European Commission press releases (English feeds; their "Hungarian" feed URLs also serve English titles) |
| International | BBC World, The Guardian World, DW World, France 24 (English) |

**Telex returns HTTP 403 to GitHub's servers.** Its feed works from ordinary connections, but Cloudflare blocks datacenter IPs such as GitHub Actions runners. Getting around that would mean evading the site's bot protection, so we don't. The site reports Telex as "most nem elérhető" (a dashed cell) until Telex allows the feed or the pipeline runs elsewhere.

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
- **Neutral AI text.** Gemini may only use facts present in the sources' headlines and leads (general background knowledge is allowed only in the context notes), must attribute claims and differing accounts with equal weight, and must avoid loaded adjectives, opinions and predictions. AI text is always labelled on the site, with the model and time, and readers are pointed to the original articles.
- **Several sources before writing.** A Hungarian story is only written out once at least three outlets cover it, so the write-up rests on more than one framing.
- **Checked explanations first.** Hand-written explanations in `content/explain/` are backed by official sources (Hungarian Parliament, National Legislation Database, National Election Office, EU institutions) and take priority over AI explanations.
- **Outlets are never labelled politically or ranked.** Stories are ordered by how many outlets covered them and how recent they are.
- **Polite fetching.** One request per outlet feed per run, with an identifying user agent, using only public RSS feeds that the outlets publish for syndication.
- No party money, no sponsors, no political ads.

All content and data are public, so anyone can check them and report mistakes.
