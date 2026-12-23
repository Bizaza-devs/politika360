<p align="center"><img src="brand/logo-mark.svg" width="72" alt="Politika360 logo"></p>

# Politika360

**"We don't tell you who to vote for. We show you what it's about."**

Politika360 is a Hungarian political news explainer for 16–25 year olds. Every 30 minutes it collects headlines from 13 Hungarian outlets across the political spectrum, the EU institutions' press releases and 37 international outlets, groups the ones about the same story, and shows who covered it. Stories covered by at least three outlets are **written out** by Gemini as a short, neutral news item in its own words, with the key terms highlighted and explained. Readers can **select any text** and get it explained in the context of that article: what it means there and why it matters. School project, 2026.

**Live site:** https://bizaza-devs.github.io/politika360/

The site's text is Hungarian; code, comments and docs are English.

## How it works

```
 53 public RSS feeds ──► pipeline/ (GitHub Actions, every 30 min)
 (13 Hungarian,            1. fetch feeds (one polite request per source)
  3 EU institutions,       2. keep the last 48 hours (Hungarian: political headlines only)
  37 international)        3. group headlines about the same story, per source group
                           4. Gemini writes out stories with enough sources: headline, lede,
                              paragraphs whose length follows the sources, a separate
                              background section (Wikipedia + our explanations), why it
                              matters (only if the sources say), terms. Every sentence
                              cites its sources; checks and a second Gemini call drop
                              what the sources do not support
                              (new or grown stories only)
                           5. write data/articles.json, commit it if it changed
                                   │
                                   ▼
                       web/ (Next.js static export) ──► GitHub Pages
                          reads data/articles.json + content/ at build time
```

| Path | What |
|---|---|
| `pipeline/` | The news pipeline (Node 22+, no framework). `src/outlets.mjs` lists the 53 sources in three groups, `src/feeds.mjs` fetches and filters, `src/cluster.mjs` groups stories, `src/gemini.mjs` writes the stories out, `src/run.mjs` ties it together |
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

`news-pipeline.yml` runs every 30 minutes (minutes 7 and 37). GitHub's own scheduler is not reliable for that: on this free repository it started the workflow only every 9-11 hours. So the Cloudflare Worker (below) has a cron trigger with the same times that starts the workflow through the GitHub API; the workflow's own `schedule` stays as a backup, and the `news-pipeline` concurrency group keeps two triggers from running at once. This matches the site's promise of fresh headlines. It stays cheap because Gemini only writes out new stories, or stories that at least two more sources have picked up since, capped at 10 stories per run (`MAX_AI_PER_RUN`, so a run stays well inside the job's 15-minute timeout; 12 via `MAX_AI_CATCHUP` while any written story still has an older `AI_VERSION`) and shared between the Hungarian, EU and world sections (2 : 1 : 1). A commit is only made when the data actually changed.

**How a story is written (`pipeline/src/gemini.mjs`, `AI_VERSION` 5).** The only inputs are the outlets' headlines and leads, numbered F1, F2, …, plus verified background from `pipeline/src/background.mjs`: up to three hu.wikipedia summaries of the names the sources mention (W1, …) and up to two of our own explanations from `content/explain/` whose term appears in the sources (E1, …). Gemini returns every sentence with the ids it rests on. Then:

1. **Deterministic checks** drop a sentence that cites nothing or an unknown id, a story sentence that cites background (or a background sentence that cites the story), and a sentence with a number that is not in its cited inputs. Stock phrases ("A hétfői napon", "jelentős figyelmet kapott", "kulcsfontosságú", … the `BANNED` list) send the answer back once to be rewritten; on the second attempt those sentences are dropped. A sentence that copies 12+ consecutive words from an outlet is dropped (shorter overlaps are names and plain facts); a copied headline or term text rejects the answer. Evaluation in our own voice ("történelmi", "fordulópont", "példátlan", … the `LOADED` list) and party labels ("szélsőjobboldali", "populista", … `PARTY_LABEL`) are allowed only when the sentence names who says it or quotes it; otherwise the answer goes back once, then the sentence is dropped. An evaluative headline on the last attempt drops the story. If the first sentence does not pass, the first shared fact of the body takes its place.
2. **A verification call** (a second, short Gemini request) gets the inputs and the numbered sentences and says for each whether the cited inputs support it. Unsupported sentences are removed; if the first sentence is unsupported the story is written again once. The log line per story gives the counts, e.g. `ok: 182 words, 11 sentences, 1 dropped by checks (number not in its sources: 1), verify: 9/10 supported`, and the site shows how many sentences were removed.
3. **Length follows the sources:** about 120-250 words for up to three outlets or short leads, 200-400 for up to six, at most about 600 for more, and never more than 650. There is no minimum beyond about 25 supported words, and no "too short, expand" retry: padding is what made earlier versions invent details.

**Shared facts vs. attributed claims.** The write-up has two parts. "Amit tudunk" (the lede and the paragraphs) may only hold facts that at least two outlets state, or that come from an official source (the EU group's institutional feeds); a sentence that rests on one outlet is moved to that outlet's part. "Ki mit ír" (`views`) holds what single outlets report or how they frame it, always attributed ("A Telex szerint…"), with the author's name when the feed gives one (`dc:creator` / `author`, kept as `author` on each report). Gemini also says whether the outlets describe the story the same way or differently (`framing`); when they differ, each version is shown side by side at a similar length (a ratio above 2.5 is trimmed to the shortest part). When only part of the outlets covered a story, the page says which ones did; it never invents another side and never labels an outlet politically (outlet labels such as "kormánypárti lap" are on the `BANNED` list, loaded adjectives such as "botrányos" are dropped from our own voice). The verification call checks attributed sentences against that outlet's text only.

At most 3 Gemini calls per story (2 writes + 1 check). A 429/503 ("high demand") is retried twice with backoff inside the call; if it persists, the story is skipped for this run and picked up next time. v5 write-ups have no paragraph notes (`notes`), and the site hides empty ones from older versions. "Miért fontos?" is written only when the sources say who is affected or what changes. The background sentences are shown in a separate "Háttér" section with their Wikipedia or Politika360 source.

When the write-up format changes, `AI_VERSION` is bumped. Older write-ups stay on the site and are rewritten gradually, after the never-written stories, within the same per-run cap.

If you prefer fewer commits, change the cron to hourly (`"7 * * * *"`) or daily (`"7 5 * * *"`). Daily is enough for a weekly-review use, but the "Friss hírek" list will then be up to a day old.

## What the site shows

1. **Napi kiemelés (today's highlights):** a dateline with when the page was updated and what it is built from, then "Ma ennyit érdemes tudni." with a highlighter stroke drawn over it once. Below it today's top three written stories, numbered: the written stories from the last 24 hours with the most sources, Hungarian and EU first (a world story counts a fifth, because that group has many more outlets, so it leads only when clearly more covered; `pickTop` in `web/src/lib/personalize.ts`), the first with its lede and "Olvasd el, elmagyarázva", each with its category, time, reading time, coverage dots and its key terms as highlighted words you can tap to open their explanation.
   **Joey in 3D** sits beside the stories (above them on phones) with his one-line how-to. He is built with three.js from the same Avatar Lab character file as the 2D Joey (`web/src/joey.avatar.json`): each body part is a rounded primitive (capsule body, cylinder cap, clip, feet) with toon shading and an ink outline, so he matches the 2D figure from every side. He breathes, looks toward the pointer, wiggles while an answer loads and hops when an explanation opens. three.js (about 540 KB) is only downloaded for the 3D version: on wide screens after the page loads, on phones only when Joey scrolls into view or is tapped, with data saver on only when tapped. With reduced motion or without WebGL the 2D Joey stays.
   **3 perc alatt a nap**, right under the landing: 5-7 one- or two-sentence items about the day's top stories, each linking to the story (or, if it is not written out, to the outlet), with the date and "kb. 3 perc". Written by the pipeline (`pipeline/src/daily.mjs`) under the same rules as the stories: every item cites one story, numbers must appear in it, the banned and loaded word lists apply, long runs copied from a headline are dropped, and the verification call removes items the story does not support. It is written once a day (the first run after midnight, Budapest time) and again when at least two of the top five stories change (at most every two hours); otherwise the previous one is kept. Stored as `daily` in `data/articles.json`; hidden when older than two days.
   **Neked:** stories matching the reader's outlets, authors, categories and topics ("Mi érdekel?" in the Fiókom panel), most matches first, then the newest, with the reason ("Mert érdekel: Telex, EU"). Shown once: they are left out of the lists below. Without preferences it is a one-line prompt. Preferences work without an account (this browser only).
2. **Category tabs** (Mind / Magyarország / EU / Világ) that filter every list.
3. **Friss hírek, elmagyarázva:** the main content. Written-out stories, newest first, 6 at a time with a "Továbbiak" button, as compact cards: category, time, headline, a one- or two-sentence summary, coverage dots and "Olvasd el". The pipeline adds new stories and rewrites a story once two more sources cover it, every 30 minutes, with no manual step; both lists show when the data was last updated.
   **Each written story has its own page** (`/hir/<story id>/`, built at deploy time, so it can be shared): headline, reading time, lede, Joey, a table of contents when there are subheadings, "Amit tudunk" (the shared facts, with highlighted terms), "Ki mit ír" (each outlet's own version in a column with its author and a link to the original, stacked on phones), "Miért fontos?", the "Háttér" section with each sentence's source, the terms, every source with its headline and link, the AI note with how many sentences the source check removed, and "Hibát találtam". The top three on the front page link there too.
4. **Legújabb címek:** a short list of the newest headlines that are not written out yet, as the sources wrote them, 10 at a time with "Továbbiak".

Who covered a story is shown as a quiet row of dots, one per outlet in its group (filled: wrote about it; faded and dashed: the feed was unreachable in the latest run, tooltip "nem elérhető most"), with the count (e.g. 4/13) and the outlets' names as links. The dots are ink only: highlighter yellow is kept for explainable text, and outlets are never labelled politically.
5. **A hét hírei, ellenőrzött forrásból:** hand-written news items with checked explanations (`content/news/`).
6. **Alapok** (`/alapok/`): 12 hand-written topic pages on how the state and the EU work (`content/topics/`, schema in `content/SCHEMA.md`, 54 official sources), grouped Magyarország / EU. Each topic has its own page (`/alapok/<slug>/`, built at deploy time): the 30-second summary, "Miért számít neked?", the two-minute and the detailed text with a table of contents, the perspectives side by side at equal length, a five-question quiz (answers stay in the browser), every source as a link, and the key terms beside the text (below it on phones).
   **Links from the news:** when a highlighted term or its explanation names a topic, the explanation note shows a quiet "Alapok: <topic title>" link, and a story page lists the topics its terms belong to. The matching is explicit, no fuzzy guessing: each topic has a keyword list in `content/topics/links.json` (which also says whether the topic is listed under Magyarország or EU), and a keyword matches when it starts a word, so Hungarian endings still match ("Országgyűlésen"). See `web/src/lib/topicLinks.ts`. To link a new term, add its stem to the topic's list.
7. **EU-térkép** (`/eu/`): the 27 member states on a clickable inline SVG map, with a panel for the selected country: capital, membership year, system, head of state and of government, parliament, currency, EP seats, its official EU source and "ellenőrizve: <date>" (`content/eu-countries.json`). Every country is a keyboard button (Tab, then Enter or Space), the selection is kept in the URL (`/eu/#HU`), and small states (Malta, Luxembourg, Cyprus) also get a round marker. On phones the map becomes a list of buttons. No map library and no tile server: the outlines are Natural Earth 1:50m countries (public domain), projected and simplified once by `web/scripts/build-eu-map.mjs` into `web/src/components/eu/europe-map.json` (73 KiB). The front page links to it next to the category tabs.
8. **Hogyan dolgozunk** (`/hogyan-dolgozunk/`): the sources, how the AI is used and checked, the neutrality rules, what we never do, and how to report an error. Every story and explanation has a "Hibát találtam" link that opens a prefilled GitHub issue (no backend).

7. **Politikusok** (`/politikusok/`, in the menu): a quick wiki of about 20 Hungarian politicians, searchable and grouped by office (never by "side"). Each person has a page (`/politikusok/<slug>/`) with a photo (Wikimedia Commons, with author and licence), base facts from Wikidata, and a **timeline read top to bottom**: each period has its years and a short neutral title beside it (above it on phones), 2-4 sentences in our own words with footnotes, its sources, and "Cikkek ebből az időszakból", our archived stories from that time. Periods slide in one by one as you scroll (not with reduced motion). At the end: "Legutóbbi cikkek róla". A politician's name in a story (lede, body, "Ki mit ír", "Háttér") links to their page once per story, and a Wikipedia person card in the explanation note links there too. See "Politicians" below.

Which stories get written out (`GROUPS` in `pipeline/src/outlets.mjs`): Hungarian stories once at least **3 outlets** cover them; EU stories from the institution's own press release (the official primary source); international stories once at least 3 outlets cover them.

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

## Accounts (Supabase)

Readers can sign in with a **username and password**; saved terms and the "Mi érdekel?" preferences then follow them to other devices. Without an account everything still works and stays in the browser (localStorage). localStorage is always written first; on sign-in the browser's and the account's data are merged (union, nothing is lost) and every later change is mirrored to the account. Signing out keeps the browser's copy.

How it works: Supabase Auth is email-based, so the site maps a username to a synthetic address, `<username>@users.politika360.invalid`, which never receives mail. Usernames are 3-20 characters of `a-z 0-9 _ . -`, lower-cased. Passwords go straight to Supabase; the site never stores or logs them. The tables (`profiles`, `saved_items`, `preferences`) and their Row Level Security policies are in `supabase/migrations/`: each user can read and write only their own rows, the username cannot be changed, anonymous visitors can read nothing. `cd supabase && npm test` checks the policies on an in-process Postgres (PGlite). Without the two variables below the site is built exactly as before and the account tab says accounts are coming.

**Forgotten passwords:** without an email there is no automatic reset. At sign-up a reader may add a real email for recovery (stored in `profiles.recovery_email`, readable only by them and by you in the dashboard). If such a reader writes to you from that address: Supabase dashboard → Authentication → Users → the user (`<username>@users.politika360.invalid`) → set a new password (or send them a temporary one) and tell them to sign in with it. Without a recovery email the account cannot be handed back; the reader makes a new one, and their browser's saves are merged into it.

### Setup (once, about 10 minutes)

1. **Create the project:** sign in at <https://supabase.com/dashboard>, "New project", pick a name (e.g. `politika360`), a database password (keep it, the site does not need it) and an EU region (e.g. Frankfurt). Wait until it is ready.
2. **Turn off email confirmation:** Authentication → Sign In / Providers → Email: keep "Enable Email provider" on, turn **"Confirm email" off**, Save. (With it on, nobody can finish signing up: the synthetic addresses cannot receive the confirmation mail. The site says so if it is still on.) Optionally set "Minimum password length" to 8.
3. **Create the tables:** SQL Editor → New query → paste the whole of `supabase/migrations/20261209000000_accounts.sql` → Run. It should end with "Success. No rows returned". (It is safe to run again.)
4. **Copy the keys:** Project Settings → API (or "Connect" / "API Keys"): copy the **Project URL** and the **anon public** key (on newer projects the **publishable** key, `sb_publishable_...`, works the same). Both are public by design; never copy the `service_role` / secret key.
5. **Give them to the build** (from the repo folder, with the GitHub CLI):
   ```bash
   gh variable set SUPABASE_URL --body "https://<project-ref>.supabase.co"
   gh variable set SUPABASE_ANON_KEY --body "<anon or publishable key>"
   ```
6. **Redeploy:** `gh workflow run pages.yml` (or wait for the next pipeline run). Then open the site → Fiókom → Fiók → "Új fiók", create a test account, save a term, and check Table Editor → `saved_items` in Supabase.

If sign-up says the login address domain is not accepted (Supabase rejects some reserved domains), set a domain you own instead, **before anyone signs up** (changing it later locks existing accounts out): `gh variable set AUTH_EMAIL_DOMAIN --body "users.<your-domain>"`, then redeploy.

Privacy: preferred outlets can say something about a reader's views, so they are stored only in the browser unless the reader signs in, and then only in their own row; "Mindet törlöm" clears them. Deleting a user in Authentication → Users deletes all their rows.

## News per country

`/orszagok/` lists 42 European countries (the 27 EU members and 15 others), and each has its own page (`/orszagok/<slug>/`) with what its own press is reporting, in Hungarian. The front page has a country menu next to the category tabs, and the EU map's panel links to the country's news.

- **Sources:** `pipeline/src/countries.mjs`, about 550 outlets, at most 20 per country, public broadcasters and agencies first. Only feeds that answer the pipeline are listed. Sites that refuse automated requests (HTTP 403) are left out, not worked around, so some countries have fewer (Montenegro and Belarus: 4). Russian outlets under EU broadcasting sanctions are not included. Outlets are never labelled politically; state news agencies have it in their name.
- **`pipeline/src/country-news.mjs`** runs after the main pipeline in the same job, up to 20 countries per run (`MAX_COUNTRIES_PER_RUN`), the longest waiting first and each at most every 3 hours. It takes the last 36 hours' headlines, outlets in turn, and Gemini picks up to 12 political stories, groups the ones about the same event, and writes a Hungarian headline and at most two sentences. Result: `data/countries/<CODE>.json`; a story stays for three days.
- **Checks:** every story rests on one named headline and lead; every number must be in it; the same banned and loaded word lists apply as for the Hungarian news; text that is not Hungarian, or still has Greek or Cyrillic letters, is refused; then the verification call drops what the source does not support. If that call fails, nothing new is published for the country.
- The page always shows each outlet's **original headline** as the link to its article. Before a country's first translation the original headlines are shown, and the page says so.
- **Hungary's** page uses the main feed (`data/articles.json`).
- **`feed-check.yml`** tests every feed weekly and whenever the list changes, from GitHub Actions, where the pipeline runs. On a push it also prints a preview of the country pages without publishing anything. Locally: `cd pipeline && node scripts/check-country-feeds.mjs`.

## News archive

`data/articles.json` only keeps a 48-hour window. Every pipeline run also folds its stories into the archive, `data/archive/YYYY-MM/YYYY-MM-DD.json` (by the UTC day a story was first seen, one story per line so diffs stay small; `pipeline/src/archive.mjs`, one call in `run.mjs`):

- A story is stored once, by id. Once archived it changes only when the pipeline changed it: a new write-up (`ai.generatedAt` differs) or new outlets reporting it. An archived write-up is never replaced by "no write-up", and nothing is deleted.
- Written stories keep their full text, so their page `/hir/<id>/` is still built after they leave the feed: links never break. Headline clusters keep their outlets' links.
- Each entry is tagged with the politicians it names (`people`, full names in base form or with a Hungarian ending; never a surname alone).
- `node pipeline/scripts/backfill-archive.mjs` rebuilt the archive from every committed version of `articles.json` (safe to re-run). The news workflow commits `data/archive` together with `articles.json`.

## Politicians

- `content/politicians/index.json`: who is on the list and **why** (the written criterion: the President, the Speaker, the PM, every parliamentary party's chair and group leader, the Budapest mayor, the Hungarian EP delegation heads, and the 8 ministers our archive mentions most), their group, role and Wikipedia title. A hand-checked `parties` list can override a wrong Wikidata entry (with `partiesSource`).
- `content/politicians/<slug>.json`: `facts` and `photo` (written by the refresh script) and `timeline`: periods with `from`, `to` (null = ongoing), `title`, `sentences` (each with `refs` into the period's `sources`). The first timelines were written by hand (no Gemini key was available) from hu.wikipedia, kormany.hu, europarl.europa.eu, valasztas.hu, sandorpalota.hu and news articles, in our own words; a period with thin sources was left out rather than padded. People without a timeline show only facts and articles, never an empty section.
- `content/politicians/REVIEW.md` (generated): every timeline sentence with the sources it cites, for a human read-through.
- `cd pipeline && node scripts/check-politicians.mjs` checks every page under the pipeline's rules (each sentence cites a source of its period; no `BANNED` stock phrases, no `LOADED` words or party labels in our own voice; 2-4 sentences, short titles, time order) and rewrites REVIEW.md. The same check runs in `npm test`.
- `cd pipeline && node scripts/refresh-politicians.mjs` (by hand or weekly, **not** in the 30-minute job): updates the Wikidata facts and Commons photo credits, keeps the timelines, re-tags the archive with the current list, and prints how often each person appears in the archive (the minister part of the list follows this).

## Live explanations (Cloudflare Worker)

`worker/` is a small Cloudflare Worker that explains a selection in the context of its article: in general, in this story, and an example. It is the only place that calls Gemini on demand. Its prompt has the same style rules as the pipeline (plain agency style, a list of banned stock phrases), and any sentence that still contains one is removed before the answer is sent. The answer version is part of the cache key (`ANSWER_VERSION`, now 3), so answers cached before a prompt change are not reused.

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

5. Let the Worker start the news pipeline every 30 minutes. Create a fine-grained token at **GitHub → Settings → Developer settings → Fine-grained tokens → Generate new token**: repository access *Only select repositories → politika360*, permission **Actions: Read and write**, nothing else. Then add it as a Worker secret (paste it when asked, never into a file) and deploy, so the cron in `wrangler.toml` is registered:
   ```powershell
   npx wrangler secret put GH_DISPATCH_TOKEN
   npx wrangler deploy
   ```
   Check it after the next :07 or :37: **Actions → News pipeline** shows a `workflow_dispatch` run, and `npx wrangler tail` logs nothing (it logs only when the token is missing or GitHub refuses it). When the token expires, the pipeline falls back to GitHub's own schedule until you put a new one.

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
cd pipeline && npm test       # unit tests: parsing, filtering, grouping, Gemini calls (mocked), copy guard, archive, politician pages
cd worker && npm test         # unit tests: input validation, CORS, rate limit, daily cap, cache, errors
cd supabase && npm test       # Row Level Security of supabase/migrations on PGlite (Postgres in WebAssembly)
cd web && npm test            # unit tests (vitest): username auth with a mocked client, sync/merge, feed ordering
cd web && npx playwright install chromium
cd web && npm run test:e2e    # builds with e2e/fixtures/articles.json and e2e/fixtures/archive, then runs Playwright on desktop and mobile
```

The Playwright suite clicks every interactive part: header and footer navigation, term buttons, explanation chips, text selection, AI summaries and terms, saving and the account panel, the waitlist form and the mobile bottom sheet. `e2e/alapok-eu.spec.ts` covers the Alapok pages (all 12 generated, every source linked, the quiz, the links from a story and its note) and the EU map (mouse, keyboard, the URL hash, the phone list). It also fails on any console error or broken request. CI (`ci.yml`) runs both suites on pull requests.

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
