<p align="center"><img src="brand/logo-mark.svg" width="72" alt="Politika360 logo"></p>

# Politika360

**"We don't tell you who to vote for. We show you what it's about."**

Politika360 is a political news app for 16–25 year olds. It reports Hungarian and EU politics briefly and neutrally, and when you don't understand something, you **highlight it and it gets explained**: in plain words, with an everyday example, a small chart when that helps, and how it connects to other news. School project, 2026.

**Live landing page:** https://bizaza-devs.github.io/politika360/

## What's in this repo

| Path | What |
|---|---|
| `web/` | Next.js 16 + Tailwind 4 site (static export to GitHub Pages). The front page is the live news feed: select any text and an explanation note opens (CSS Custom Highlight API), plus a page for schools |
| `content/news/` | News items: short neutral reports with an official primary source and links to news sites. Schema: `content/SCHEMA-hirek.md` |
| `content/explain/` | Explanations for highlighted terms: short definition, everyday example, optional chart, how it connects, sources |
| `content/topics/` | v1 topic cards, now background material for the explanations |
| `content/eu-countries.json` | EU member states, political system and leaders, verified 2026-11-30 |
| `brand/` | Brand v2 (the highlighter: ink + highlighter yellow, Schibsted Grotesk + Newsreader), logo, mascot "Pötty" |
| `design/posters/` | Three A3 posters with a QR code (HTML source, PDF, PNG) |
| `docs/iskola/` | The school project document (Hungarian): market research, personas, budget, risks |

## Neutrality rules

- Every claim is backed by an official source (Hungarian Parliament, National Legislation Database, National Election Office, EU institutions). News sites are linked, never copied.
- Contested topics show two or three viewpoints of equal length and weight, without loaded adjectives.
- The AI only answers within verified topics and always shows its sources.
- No party money, no sponsors, no political ads.

All content is public so anyone can check it and report mistakes.

## Run locally

```bash
cd web
npm install
npm run dev      # copies ../content into src/content, then starts Next.js
npm run build    # static export to web/out
```

## Status

Prototype. Pre-written, verified explanations cover the marked terms; live AI explanations for any other selection (with sources) come with the app MVP.
