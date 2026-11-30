# Séma v2 – hírek + magyarázatok (2026-11-30)

A Politika360 **hírgyűjtő**: röviden, tárgyszerűen közli, mi történt. Ha valamit nem értesz, kijelölöd, és megkapod a magyarázatot: röviden, példával, ha kell ábrával, és azzal, hogy mivel függ össze.

## `content/news/<slug>.json` — egy hír = egy fájl

```jsonc
{
  "slug": "2026-11-27-eu-koltsegvetes-2027",   // dátum + rövid téma, ékezet nélkül
  "date": "2026-11-27",                        // az esemény napja
  "category": "EU",                            // "Magyarország" | "EU" | "Világ"
  "headline": "Megállapodott a Tanács és a Parlament az EU 2027-es költségvetéséről",
  "lede": "1–2 mondat: mi történt, ki, mikor.",
  "body": [                                    // 2–4 rövid bekezdés, saját szavakkal, tárgyszerűen
    "Bekezdés, benne [[magyarázható kifejezés|termId]] jelöléssel."
  ],
  "source": { "publisher": "Az EU Tanácsa", "title": "…", "url": "https://…" },   // hivatalos elsődleges forrás
  "furtherReading": [                          // 0–3 link hírportálra, csak link, szöveg nem
    { "publisher": "Telex", "url": "https://…" }
  ],
  "related": ["masik-hir-slug"],               // opcionális
  "verifiedAt": "2026-11-30"
}
```

- `[[szöveg|termId]]`: a szövegben előre megjelölt, magyarázható kifejezés (az app halványan aláhúzza). A `termId` egy `content/explain/<termId>.json` fájlra mutat. Hírenként 4–7 jelölés.
- A felhasználó bármit kijelölhet; a jelölések azt biztosítják, hogy a legfontosabb fogalmakhoz kész, ellenőrzött magyarázat legyen.

## `content/explain/<termId>.json` — egy fogalom = egy fájl

```jsonc
{
  "id": "minositett-tobbseg",                  // kisbetű, ékezet nélkül, kötőjel
  "term": "minősített többség",
  "aliases": ["minősített többséggel", "QMV"],  // ragozott alakok, rövidítések a kijelölés felismeréséhez
  "short": "1–2 mondat, egy 16 évesnek is érthetően.",
  "example": "Egy konkrét, hétköznapi példa (iskola, osztály, diákmunka, telefon, utazás).",
  "why": "2–3 mondat: miért számít ez ebben a hírben / hogyan függ össze a többivel.",
  "connections": [                             // 1–4 kapcsolódó fogalom vagy hír
    { "label": "Az EU Tanácsa", "termId": "eu-tanacsa" },
    { "label": "Kapcsolódó hír", "newsSlug": "…" }
  ],
  "diagram": {                                 // opcionális; csak ha tényleg segít
    "type": "flow",                            // "flow" (lépések) | "bars" (számok összevetése) | "split" (arány / részek)
    "title": "Mikor megy át egy döntés?",
    "items": [
      { "label": "A tagállamok 55%-a", "value": 55, "note": "legalább 15 ország" },
      { "label": "Az EU lakosságának 65%-a", "value": 65 }
    ],
    "unit": "%",                               // bars/split esetén
    "source": "https://…"                      // ha számot mutat, kötelező
  },
  "sources": [ { "publisher": "…", "url": "https://…" } ]   // min. 1 hivatalos
}
```

Szabályok: a projekt `CLAUDE.md` pártatlansági szabályai érvényesek. Minden szám forrással; minden URL-t ténylegesen ellenőrizni kell. Saját szavak, hírportál szövegét nem vesszük át.
