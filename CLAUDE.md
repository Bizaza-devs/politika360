# Politika360 – projekt-szabályok (minden sessionnek)

AI-alapú app 16–25 éveseknek: a magyar és az európai politikát röviden, vizuálisan, több nézőpontból magyarázza. **Nem mondja meg, kire szavazz.** Iskolai projekt, beadás: **2026-12-03 (csütörtök)**.

## Pártatlanság (a legfontosabb szabály)
- Minden állítás mögött hivatalos forrás (europa.eu, europarl.europa.eu, consilium.europa.eu, parlament.hu, njt.hu, valasztas.hu, ksh.hu, alkotmanybirosag.hu stb.). Hírportálra csak hivatkozunk, szöveget nem veszünk át.
- Vitatott témánál legalább 2–3 nézőpont, egyforma hosszban és súllyal. Nincs értékelő jelző („botrányos”, „sikeres”), nincs ajánlás.
- Párt neve csak akkor szerepel, ha a téma maga róla szól, és akkor az összes releváns párté, forrással.
- Változó adat (vezetők, számok) mellett mindig: `verifiedAt` dátum + forrás. Amit nem tudtál ellenőrizni, azt ne írd be; jelöld `TODO-ellenőrizni`.

## Felépítés és ki mit ír (egy fájlt egyszerre egy session ír)
| Mappa | Mi | Ki írja |
|---|---|---|
| `brand/` | arculat: tokenek, logó, BRAND.md | fő session |
| `content/topics/*.json` | témakártyák (séma: `content/SCHEMA.md`) | `tema-tartalom` al-session |
| `content/eu-countries.json` | EU-térkép adatai | `eu-terkep-adat` al-session |
| `docs/iskola/` | beadandó: piackutatás, personák, költségvetés, kockázatok | `iskolai-anyag` al-session |
| `design/posters/` | 3 plakát + QR | `plakatok` al-session |
| `web/` | Next.js landing + app | fő session |

- **Git: csak a fő session** commitol és pushol. Al-session nem commitol, nem vált ágat.
- Felhasználói szöveg: magyar. README és kódkomment: angol.
- Titok (API-kulcs) soha nem kerül a repóba; `.env.local` a `.gitignore`-ban.
- Arculat: `brand/BRAND.md` + `brand/tokens.css`. Korall gombon sötétkék szöveg.

Élő URL (tervezett): https://bizaza-devs.github.io/politika360/
