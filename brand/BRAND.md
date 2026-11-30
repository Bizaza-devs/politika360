# Politika360 – arculat (v1, 2026-11-30)

**Szlogen:** „Nem mondjuk meg, kire szavazz. Megmutatjuk, miről szól.”
**Célcsoport:** 16–25 évesek. Hang: tegező, rövid mondatok, nincs szleng-erőltetés, nincs kioktatás.

## Logó
- `logo-mark.svg` (világos háttérre), `logo-mark-light.svg` (sötétkékre).
- Három egyforma ív = három nézőpont, egyik sem kiemelt. A korall pont a résben = te, aki kívülről rálátsz. Együtt egy 360°-os kör.
- Szóvédjegy: **Politika**360 — „Politika” Space Grotesk 600, „360” Space Grotesk 700 korallban (sötét háttéren) vagy sötétkékben + korall pont (világoson).
- Védőtér: a jel magasságának 25%-a. Minimum méret: 24 px.

## Színek → `tokens.css`
| Szerep | Szín |
|---|---|
| Alap sötét | Sötétkék `#0b1f3a` |
| Alap világos | Fehér `#ffffff`, halvány `#f4f7fb` |
| Kiemelés (egyetlen) | Korall `#ff6b57` |
| Másodlagos szöveg | `#5b6b82` |

Szabályok:
- **Pártszín tilos** kiemelésre: narancs, zöld, piros-fehér-zöld trikolór mint díszítés, kék-sárga EU-n kívül. Az EU-zászló csak EU-témánál, tárgyként.
- Korall gombon a szöveg **sötétkék**, nem fehér (kontraszt).
- Egy képernyőn egy korall fókuszpont.

## Betűk
- Címsor: **Space Grotesk** (600/700). Szöveg: **Inter** (400/500/600). Mindkettő Google Fonts, latin-ext (ő, ű).

## UI-elemek
- **Témakártya:** 22 px lekerekítés, fehér felület, felül kategória-címke (pill), cím, 30 mp-es összefoglaló, alul a „Miért érint ez téged?” blokk korall bal szegéllyel, legalul forrás-sor (ikon + intézmény neve).
- **Nézőpont-blokk:** 2–3 egyforma szürke-kék oszlop, azonos szélesség, ábécé- vagy véletlen sorrend; soha nem színezzük pártszínre.
- **Hossz-váltó:** szegmentált kapcsoló: `30 mp` · `2 perc` · `Részletes`.
- **Gomb:** elsődleges = korall háttér + sötétkék szöveg, pill forma; másodlagos = sötétkék körvonal.
- Ikonok: Lucide (1.75 px vonal).
