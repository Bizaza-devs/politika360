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
                              6-10 paragraphs (800-1,100 words) with 2-4 subheadings,
                              a context note per paragraph,
                              why it matters, terms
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
| `worker/` | Cloudflare Worker for live, on-demand explanations (see "Live explanations") |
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

`news-pipeline.yml` runs every 30 minutes (minutes 7 and 37). This matches the site's promise of fresh headlines. It stays cheap because Gemini only writes out new stories, or stories that at least two more sources have picked up since, capped at 10 calls per run (`MAX_AI_PER_RUN`, so a run stays well inside the job's 15-minute timeout) and shared between the Hungarian, EU and world sections (2 : 1 : 1). Each call is capped at 8 192 output tokens; an 800-1,100 word story with its notes and terms is about 4 000-5 000. The prompt gives a section plan (what happened, details, the actors, each side's position, how the institution or procedure works, background, next steps) with 110-150 words per paragraph, because a lite model ignores a bare total. The check counts the lede and body together and asks for at least 700 words (at most 1,400). A story that is only too short is sent back once or twice to be expanded rather than regenerated; the last attempt keeps a story of at least 450 words rather than none. At most 3 calls per story; a run of 10 stories takes about 6-10 minutes. The sources are only headlines and leads, so the prompt tells Gemini to fill the length with background and attributed positions, never with invented facts. A commit is only made when the data actually changed.

When the write-up format changes, `AI_VERSION` in `pipeline/src/gemini.mjs` is bumped (now 4: 800-1,100 word stories with subheadings). Older write-ups stay on the site and are rewritten gradually, after the never-written stories, within the same per-run cap.

If you prefer fewer commits, change the cron to hourly (`"7 * * * *"`) or daily (`"7 5 * * *"`). Daily is enough for a weekly-review use, but the "Friss hírek" list will then be up to a day old.

## What the site shows

1. **Napi kiemelés (today's highlights):** a dateline with when the page was updated and what it is built from, then "Ma ennyit érdemes tudni." with a highlighter stroke drawn over it once. Below it today's top three written stories, numbered: the lead (most sources in the last 12 hours, Hungarian first) with its lede and "Olvasd el, elmagyarázva", each with its category, time, reading time, coverage dots and its key terms as highlighted words you can tap to open their explanation.
   **Joey in 3D** sits beside the stories (above them on phones) with his one-line how-to. He is built with three.js from the same Avatar Lab character file as the 2D Joey (`web/src/joey.avatar.json`): each body part is a rounded primitive (capsule body, cylinder cap, clip, feet) with toon shading and an ink outline, so he matches the 2D figure from every side. He breathes, looks toward the pointer, wiggles while an answer loads and hops when an explanation opens. three.js is only downloaded for the 3D version; with reduced motion or without WebGL the 2D Joey stays.
2. **Category tabs** (Mind / Magyarország / EU / Világ) that filter every list.
3. **Friss hírek, elmagyarázva:** the main content. Written-out stories, newest first, 4 at a time with a "Továbbiak" button. Each has a neutral headline, a reading-time hint, the sources right under it, a lede, paragraphs with subheadings and highlighted terms (each paragraph has a "Mit jelent ez itt?" button), "Miért fontos?" and the term list. The pipeline adds new stories and rewrites a story once two more sources cover it, every 30 minutes, with no manual step; both lists show when the data was last updated.
4. **Legújabb címek:** a short list of the newest headlines that are not written out yet, as the sources wrote them, 10 at a time with "Továbbiak".

Who covered a story is shown as a quiet row of dots, one per outlet in its group (filled: wrote about it; dashed: the feed was unreachable), with the count (e.g. 4/13) and the outlets' names as links. The dots are ink only: highlighter yellow is kept for explainable text, and outlets are never labelled politically.
5. **A hét hírei, ellenőrzött forrásból:** hand-written news items with checked explanations (`content/news/`).

Which stories get written out (`GROUPS` in `pipeline/src/outlets.mjs`): Hungarian stories once at least **3 outlets** cover them; EU stories from the institution's own press release (the official primary source); international stories once at least 2 outlets cover them.

### Explanations in context

Selecting text works like following a link on Wikipedia: the note is about the text you selected.

1. **A whole paragraph** of a written-out story (or a selection longer than 160 characters inside one), or its "Mit jelent ez itt?" button: what that paragraph means and why it matters, pre-written by the pipeline.
2. **An exact match** with a checked explanation from `content/explain/` (these always win) or a term the pipeline highlighted: that explanation. Exact means the same words, or the term with a Hungarian case ending ("katát"). A longer phrase that merely contains a term is not a match; the term is offered as a chip instead.
3. **Anything else** is looked up:
   - **Wikipedia** (`web/src/lib/wiki.ts`), in the browser, no key: one search on hu.wikipedia.org (then en.wikipedia.org) for the selection and a few normalised forms joined with OR, e.g. "Eisenkotot" → "Eisenkot", "Magyar Pétert" → "Magyar Péter", "izraeli" → "Izrael". Only a title that is the same as a candidate, or contains it as whole words (a surname finds the full name), is accepted; disambiguation pages are skipped. A capitalised or multi-word candidate is first tried as an exact title. The REST `page/summary` endpoint gives the description, the first sentences and a thumbnail.
   - **Infobox** for people, parties and institutions: the article's Wikidata item (`wbgetentities`, no key) adds the photo (P18), occupation (P106), position (P39, or the last one held), party (P102), born (P569, P19) for people, and type, founded, seat and leader for organisations, with Hungarian labels and English fallback. Other topics get a simple summary card. The note links the article and credits it ("a Wikipédia szerkesztői, CC BY-SA 4.0; adatok: Wikidata, CC0").
   - **"Ebben a hírben"** from the explain Worker (below), when it is configured: one or two sentences on what the selection means in this story, labelled "Élő AI-magyarázat". It gets the paragraph and headline for written stories, otherwise the headline, its outlets and its date. People and parties are explained neutrally: who they are and their role in this story. The Worker names the term in its base form ("Eisenkotot" → "Gadi Eisenkot", "izraeli" → "Izrael"). The answer is short natural prose that fits the selection (who a person is and their part in the story; a place's basics and why it matters here; a term in plain words woven with its meaning in the story), with optional quick facts and an example only when it helps. Under a Wikipedia card only the "part in this story" line is shown; there are no fixed "Általában / Például" blocks.
   - Wikipedia works on its own: without the Worker, the note shows only the Wikipedia part and no AI label. If neither finds anything, the reader is told so and offered the explained terms nearby.
4. Every note has a **"Kérdezz erről…"** box. It is a demo: marked "Hamarosan", and nothing typed in it is sent anywhere.

## Live explanations (Cloudflare Worker)

`worker/` is a small Cloudflare Worker that explains a selection in the context of its article: in general, in this story, and an example. It is the only place that calls Gemini on demand.

- **Key:** read only from the Worker secret `GEMINI_API_KEY`. It is never in the repo, the site or a log.
- **CORS:** only `https://bizaza-devs.github.io` may call it (`ALLOWED_ORIGIN` in `wrangler.toml`).
- **Limits:** the selection can be at most 160 characters and the context is trimmed. Each visitor IP gets 6 new explanations per minute (Cloudflare rate-limit binding), and the whole site gets 400 Gemini calls per day (`DAILY_CAP`, counted in KV). KV is eventually consistent, so a burst of parallel requests can overshoot the cap a little. To be safe, also set a quota or budget alert on the Gemini key in Google AI Studio or Google Cloud.
- **Fail closed:** without the key, the rate limiter or the KV counter, the Worker makes no Gemini call and answers 503.
- **Cache:** identical requests (same selection, story and context) are answered from cache for up to 6 hours. The context is part of the cache key, so a request with made-up context cannot plant an answer for other readers.
- **Errors:** clear Hungarian messages for 400 (bad input), 403 (other site), 429 (too many requests), 503 (not configured or daily cap reached) and 502 (Gemini failed).
- The site works without the Worker: until `EXPLAIN_API_URL` is set, it never calls it.

### Setup (once, about 5 minutes)

You need a Cloudflare account (free plan is enough) and Node 22+. Run these in PowerShell:

1. Log in. A browser window opens; approve it there:
   ```powershell
   cd worker   # from the repository root
   npx wrangler login
   ```
2. The daily counter needs a KV namespace. Skip this if `worker/wrangler.toml` already has a `[[kv_namespaces]]` block with an id (it does for this repository). Otherwise run `npx wrangler kv namespace create USAGE` and put the printed id (not a secret) there. Without it the Worker answers 503. Then deploy; if it asks to register a `workers.dev` subdomain, pick any name:
   ```powershell
   npx wrangler deploy
   ```
   It prints the Worker's address, e.g. `https://politika360-explain.<your-subdomain>.workers.dev`.
3. Add the Gemini key as a Worker secret. It asks for the value; paste the key there, never into a file. It takes effect at once, without another deploy:
   ```powershell
   npx wrangler secret put GEMINI_API_KEY
   ```
4. Tell the site where the Worker is, and redeploy it. Use the address from step 2 followed by `/explain`. This address is public, not a secret:
   ```powershell
   gh variable set EXPLAIN_API_URL --repo Bizaza-devs/politika360 --body "https://politika360-explain.<your-subdomain>.workers.dev/explain"
   gh workflow run pages.yml --repo Bizaza-devs/politika360 --ref main
   ```
   Without the GitHub CLI: **Settings → Secrets and variables → Actions → Variables → New repository variable**, then **Actions → Deploy site to GitHub Pages → Run workflow**.

To check it, select a word on the live site that has no underline (for example "EU" in a headline) and press "Magyarázd el". An answer labelled "Élő AI-magyarázat" should appear.

Logs: `npx wrangler tail`. To switch it off, delete the `EXPLAIN_API_URL` variable and redeploy the site.

## Sources and their feeds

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
cd worker && npm test         # unit tests: input validation, CORS, rate limit, daily cap, cache, errors
cd web && npx playwright install chromium
cd web && npm run test:e2e    # builds with e2e/fixtures/articles.json, then runs Playwright on desktop and mobile
```

The Playwright suite clicks every interactive part: header and footer navigation, term buttons, explanation chips, text selection, AI summaries and terms, saving and the account panel, the waitlist form and the mobile bottom sheet. It also fails on any console error or broken request. CI (`ci.yml`) runs both suites on pull requests.

The fixture's AI text is marked as test text ("Tesztösszefoglaló"). Real Gemini output only comes from the pipeline and the Worker. The e2e build points the site at a fake Worker address, and the tests answer its requests themselves (success, rate limit, failure).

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
