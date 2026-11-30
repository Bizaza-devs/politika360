# Politika360 posters (A3 portrait, brand v2)

One idea across the series: the highlighter. Marker yellow only ever means "this is selected". Ink on white paper, Schibsted Grotesk for headlines, Newsreader for reading text, QR in the bottom-right corner.

| File | Poster |
|---|---|
| `poster-1.html` | Slogan: "Nem mondjuk meg, kire szavazz. Megmutatjuk, miről szól." with a hand-drawn marker stroke |
| `poster-2.html` | "Jelöld ki, amit nem értesz.": a short news excerpt, one selected term and its margin note with a mini diagram |
| `poster-3.html` | "Minden hír. Minden szó elmagyarázva.": CSS phone with the news feed, a selection and the explanation sheet |

Shared files: `poster.css` (print styles), `marker-a.svg` and `marker-b.svg` (marker strokes), `qr.svg` (generated).

Print-ready output is in `out/` (`poster-N.pdf`, 297 × 420 mm, no bleed or crop marks) with `poster-N.png` previews (2246 × 3176 px).

## Rebuild

```sh
cd design/posters
npm install        # node_modules is gitignored
node export.mjs    # writes qr.svg and out/*.pdf + out/*.png
```

`export.mjs` drives the system Chrome (or Edge) through `playwright-core`. It checks each poster: both web fonts loaded, nothing leaves the A3 sheet, the main blocks do not overlap, and the QR decodes (with `jsqr`) to `https://bizaza-devs.github.io/politika360/` from both `qr.svg` and every rendered poster. It exits non-zero if any check fails.

Fonts load from Google Fonts, so rendering needs a network connection.

## What the copy promises

The supporting sentences on all three posters describe the web app as of 2026-11-30: important terms are pre-underlined, and tapping or selecting one opens a prepared explanation. A free selection with no prepared explanation shows a "not yet" message. The headlines on posters 2 and 3 describe the intended product. Revisit the copy once live explanations exist.

## Content sources (checked 2026-11-30)

All from consilium.europa.eu; the exact URLs are in a comment at the top of each HTML file's `<style>`.

- Poster 2: qualified majority (at least 55% of member states, 15 of 27, and at least 65% of the EU population; about 80% of EU legislation; thresholds apply to proposals from the Commission or the High Representative). The school example is our own illustration.
- Poster 3: special European Council of 26–27 November 2026 (2028–2034 budget talks), 26 November proposal for the next ECB President, 11 November agreement on the 2027 budget (EUR 199.7 bn commitments, EUR 211.5 bn payments). The phone-plan example is our own illustration.
- Poster 3 shows a dated news feed. If it is printed much later, check that the items still read correctly.
