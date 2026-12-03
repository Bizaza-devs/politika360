# Politika360 web

Next.js 16 static site for Politika360. See the [root README](../README.md) for setup, the news pipeline and tests.

```bash
npm ci
npm run dev        # copies ../content and ../data/articles.json into src/content, then starts Next.js
npm run build      # static export to out/ (basePath /politika360)
npm start          # serves out/ at http://localhost:4173/politika360/
npm run test:e2e   # Playwright interaction tests against a fixture build
```
