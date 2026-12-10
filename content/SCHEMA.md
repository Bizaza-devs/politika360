# Tartalom-séma

## `content/topics/<slug>.json` — egy téma = egy fájl

```jsonc
{
  "slug": "eu-koltsegvetes",            // kisbetű, ékezet nélkül, kötőjel
  "title": "Honnan van és mire megy az EU pénze?",
  "category": "EU",                      // "EU" | "Magyarország" | "Alapok"
  "icon": "landmark",                    // Lucide ikonnév
  "updated": "2026-11-30",
  "summary30s": "2–3 mondat, max. ~60 szó.",
  "summary2min": "kb. 250–300 szó, bekezdések \\n\\n-nel elválasztva.",
  "summaryDetailed": "600–900 szó, markdown, ## alcímekkel.",
  "whyItMattersToYou": [                 // 3 konkrét pont egy 16–25 évesnek (Erasmus+, diákmunka, árak, roaming…)
    "…"
  ],
  "perspectives": [                      // 2–3 nézőpont, egyforma hossz (40–70 szó), semleges címke
    { "label": "Aki a közös költségvetés növelését támogatja", "summary": "…" },
    { "label": "Aki szerint a tagállamoknak kell többet dönteni", "summary": "…" }
  ],
  "keyTerms": [ { "term": "MFF", "definition": "…" } ],
  "quiz": [                              // pontosan 5 kérdés
    { "question": "…", "options": ["…","…","…","…"], "answerIndex": 1, "explanation": "1 mondat, forrással egyező." }
  ],
  "sources": [                           // min. 2, hivatalos; minden URL ténylegesen betölt
    { "title": "…", "publisher": "Európai Bizottság", "url": "https://…", "accessed": "2026-11-30" }
  ]
}
```

Plusz egy `content/topics/index.json`: `[{ "slug", "title", "category", "icon" }]` a megjelenítési sorrendben.

## `content/topics/links.json` — melyik hír melyik témához linkel

```jsonc
{
  "orszaggyules": {
    "group": "Magyarország",            // "Magyarország" | "EU": ez alatt jelenik meg az /alapok/ oldalon
    "keywords": ["országgyűlés", "interpelláció"]  // kisbetűs szótövek; szó elején illeszkednek, a toldalék mindegy
  }
}
```

Ha egy hír kiemelt fogalma vagy annak magyarázata tartalmaz egy kulcsszót, a magyarázat mellett megjelenik az „Alapok: <téma címe>” link. Nincs találgatás: csak ami ebben a listában van.

## `content/eu-countries.json`

```jsonc
{
  "verifiedAt": "2026-11-30",
  "countries": [
    {
      "code": "HU",                       // ISO 3166-1 alpha-2
      "name": "Magyarország",
      "capital": "Budapest",
      "euMemberSince": 2004,
      "system": "parlamentáris köztársaság",
      "headOfState": { "title": "köztársasági elnök", "name": "…" },
      "headOfGovernment": { "title": "miniszterelnök", "name": "…" },
      "parliament": "Országgyűlés (egykamarás, 199 fő)",
      "currency": "forint (HUF)",
      "epSeats": 21,
      "source": "https://…"
    }
  ]
}
```
