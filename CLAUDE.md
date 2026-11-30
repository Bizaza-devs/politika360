# Politika360 – projekt-szabályok (minden sessionnek)

**Hírgyűjtő** 16–25 éveseknek (koncepció v2, 2026-11-30): röviden, tárgyszerűen közli a magyar és az uniós politikai híreket; ha valamit nem értesz, kijelölöd, és elmagyarázza (röviden, példával, ha kell ábrával, és hogy mivel függ össze). **Nem mondja meg, kire szavazz.** Iskolai projekt, beadás: **2026-12-03 (csütörtök)**. Séma: `content/SCHEMA-hirek.md`. Arculat v2: `brand/BRAND.md` (filcsárga + tinta, Schibsted Grotesk + Newsreader).

## Pártatlanság (a legfontosabb szabály)
- Minden állítás mögött hivatalos forrás (europa.eu, europarl.europa.eu, consilium.europa.eu, parlament.hu, njt.hu, valasztas.hu, ksh.hu, alkotmanybirosag.hu stb.). Hírportálra csak hivatkozunk, szöveget nem veszünk át.
- Vitatott témánál legalább 2–3 nézőpont, egyforma hosszban és súllyal. Nincs értékelő jelző („botrányos”, „sikeres”), nincs ajánlás.
- Párt neve csak akkor szerepel, ha a téma maga róla szól, és akkor az összes releváns párté, forrással.
- Változó adat (vezetők, számok) mellett mindig: `verifiedAt` dátum + forrás. Amit nem tudtál ellenőrizni, azt ne írd be; jelöld `TODO-ellenőrizni`.

## Felépítés és ki mit ír (egy fájlt egyszerre egy session ír)
| Mappa | Mi | Ki írja |
|---|---|---|
| `brand/` | arculat: tokenek, logó, BRAND.md | fő session |
| `content/news/*.json`, `content/explain/*.json` | hírek + magyarázatok (séma: `content/SCHEMA-hirek.md`) | `hirek-tartalom` al-session |
| `content/topics/*.json` | v1 témakártyák: a magyarázatok háttéranyaga, csak olvasni | — |
| `content/eu-countries.json` | EU-ország adatok | — |
| `docs/iskola/` | beadandó: piackutatás, personák, költségvetés, kockázatok | `iskolai-anyag-v2` al-session |
| `design/posters/` | 3 plakát + QR | `plakatok-v2` al-session |
| `web/` | Next.js landing + app | fő session |

- **Git: csak a fő session** commitol és pushol. Al-session nem commitol, nem vált ágat.
- Felhasználói szöveg: magyar. README és kódkomment: angol.
- Titok (API-kulcs) soha nem kerül a repóba; `.env.local` a `.gitignore`-ban.
- Arculat: `brand/BRAND.md` + `brand/tokens.css`. A filcsárga csak kiemelést jelent; filcen mindig tinta szöveg.

Élő URL (tervezett): https://bizaza-devs.github.io/politika360/
