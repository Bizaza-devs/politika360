# Politika360 posters (A3 portrait)

| File | Poster |
|---|---|
| `poster-1.html` | Slogan poster, navy: "Nem mondjuk meg, kire szavazz. Megmutatjuk, miről szól." with the 360° ring around the QR |
| `poster-2.html` | "Miért érint ez téged?", light: a real topic card sample (EU roaming) |
| `poster-3.html` | "Minden oldalról": one question, three equal viewpoints, daily quiz call |

Print-ready output is in `out/` (`poster-N.pdf`, vector, 297 × 420 mm, no bleed or crop marks) with `poster-N.png` previews (1123 × 1588 px).

## Rebuild

```sh
cd design/posters
npm install        # node_modules is gitignored
node export.mjs    # writes qr.svg and out/*.pdf + out/*.png
```

`export.mjs` drives the system Chrome (or Edge) through `playwright-core`. It also checks each poster: web fonts loaded, nothing overflows the A3 sheet, and the QR decodes (with `jsqr`) to `https://bizaza-devs.github.io/politika360/` from both `qr.svg` and every rendered poster. It exits non-zero if any check fails.

Fonts load from Google Fonts, so rendering needs a network connection.

## Content notes

- Roaming facts on poster 2 were checked on 2026-11-30 against digital-strategy.ec.europa.eu (Roaming Q&A) and consilium.europa.eu. Roam-like-at-home since June 2017, extended to 2032, also covers Iceland, Liechtenstein and Norway, and operators may apply a fair-use data limit.
- The viewpoints on poster 3 are invented, generic arguments: no party, alphabetical order, roughly equal length.
- The mascot Pötty (`brand/mascot/`) appears on poster 1 (`wave.png`, next to the headline) and poster 3 (`cheer.png`, next to the streak). Its body is nearly the same navy as the posters, so both get `filter: brightness(1.5)` to keep the silhouette readable. Keep it clear of the QR tile.
- No party colours anywhere. Coral is used once per poster as the focal point.
