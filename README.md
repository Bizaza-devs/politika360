<p align="center"><img src="brand/logo-mark.svg" width="72" alt="Politika360 logo"></p>

# Politika360

**"We don't tell you who to vote for. We show you what it's about."**

Politika360 is an AI-powered app concept that explains Hungarian and European Union politics to 16–25 year olds: short, visual, sourced, and from more than one side. School project, 2026.

**Live landing page:** https://bizaza-devs.github.io/politika360/

## What's in this repo

| Path | What |
|---|---|
| `web/` | Next.js 16 + Tailwind 4 landing page (static export to GitHub Pages): hero, how it works, an interactive topic card, features, neutrality and methodology, pricing, FAQ, waitlist, and a page for schools |
| `content/topics/` | 12 topic cards (JSON): three summary lengths, "why it matters to you", balanced viewpoints, 5 quiz questions and official sources each. Schema: `content/SCHEMA.md` |
| `content/eu-countries.json` | Data for the EU map: 27 member states, political system and current leaders, verified 2026-11-30 |
| `brand/` | Design tokens, logo, brand guide, and the mascot "Pötty" (generated with Higgsfield) |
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

Prototype. The landing page and content are done; the app MVP (swipeable feed, AI Q&A with Supabase auth) is the next step.
