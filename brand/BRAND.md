# Politika360 – arculat v7 (2026-12-24)

**Mi ez:** hírgyűjtő 16–25 éveseknek. Röviden közli, mi történt; ha valamit nem értesz, kijelölöd, és elmagyarázza (példa, ábra, összefüggés).
**Szlogen:** „Nem mondjuk meg, kire szavazz. Megmutatjuk, miről szól.”
**Hang:** tegező, rövid mondatok, tárgyszerű. Hírnél semmi vélemény; magyarázatnál barátságos, de nem gyerekes.

## Az egyetlen ötlet: a kiemelő filc
Amit egy diák egy cikkel csinál, az a kiemelés. Ezért az egyetlen kiemelőszín a **filcsárga**, és mindig ugyanazt jelenti: *ezt ki lehet jelölni / ez ki van jelölve*. Máshol nem használjuk díszítésre.

## Színek → `tokens.css`
| Név | Hex | Mire |
|---|---|---|
| Tinta | `#141a2e` | szöveg, logó, vonalak |
| Halvány tinta | `#4b5368` | másodlagos szöveg |
| Papír | `#f5f7fc` | oldal (a kártyák fehérek) |
| Köd | `#edeff3` | csendes felületek |
| Filc | `#ffe14a` | kijelölés, jelölt szöveg, fókusz, a logó pontja |
| Jegyzet | `#fff8d6` | a magyarázat-jegyzet háttere |

- Pártszín tilos. A v1 korallja kikerült, mert közel volt egy párt narancsához.
- Filcen soha nincs fehér szöveg; a filc mindig tinta szöveg mögött van.

## Betűk
- **Schibsted Grotesk** (egy hírkiadónak tervezett grotesk): címek, felület. 600–800.
- **Newsreader** (hírolvasásra tervezett serif): hírszöveg, magyarázatok. 400–600, dőlt a példáknál.
- Nincs csupa nagybetűs felirat, nincs egy szó kiemelése a címben.

## Logó
- Három egyforma ív (három nézőpont) + a résben egy filcsárga pont tinta körvonallal (te, aki kijelölöd). `logo-mark.svg`.

## v7: éjszaka és nappal (2026-12-24)
- **Az ötlet:** minden oldal teteje éjszakai égbolt, amelyet a Föld megvilágított íve zár le; alatta kezdődik a világos olvasófelület. A főoldalon ott forog az élő földgömb, az országoldalakon az ország saját rajza világít.
- Kód: `.night` (saját színkészlet, bármi olvasható benne), `.horizon` (a Föld íve), `.dawn-line` (hajnalcsík a cikkek fölött), `.card`, `.btn` a `globals.css`-ben; `Hero.tsx`, `CountryPortrait.tsx`.
- **Égkék** (`#1f63d6`, éjszaka `#8fbcff`): link, aktuális menüpont, kiválasztott ország. **Hajnalnarancs** (`#ff8a57`) csak a hajnalcsíkban. A háborús tűk színe `#ff5a36`, csak a térképen.
- A filcsárga továbbra is csak magyarázható szöveget jelöl; a sima linkek már nem sárgulnak be.
- Vastag fekete keretek helyett hajszálvonal, 18 px-es lekerekítés, puha árnyék.
- Telefonon a teljes menü alul van, hat ikonnal. Semmi nem tűnik el kis képernyőn.
- Papír: `#f5f7fc`, sötét módban `#0b1122`.

## v6: a főoldal szerkezete (2026-12-24)
- **Megjelölt újságoldal:** a vezető hír óriási Schibsted címmel, a bevezetőjében ott helyben kiemelt fogalmakkal; alatta négy hír, mellette a „3 perc alatt a nap” hasáb. Egy történet csak egyszer szerepel.
- Alatta két hasáb: kiírt hírek és a legújabb címek. A magyarázat jobb alul úszik be, telefonon alulról.
- Nincs hírszalag, nincs „pirula”-rengeteg, nincs „pirula” gomb minden kártyán: egy sötét gomb van, a vezető híré.
- A lapokat soha nem címkézzük politikailag; a pontsor mutatja, ki írt róla. A hivatali idővonalon minden sáv egyforma színű.

## Sötét mód
| Név | Hex |
|---|---|
| Tinta (szöveg) | `#e8ebf3` |
| Halvány tinta | `#a7afc2` |
| Papír | `#0b1122` |
| Köd | `#20283a` |
| Jegyzet | `#2c2a1b` |

A filc marad `#ffe14a`, és rajta mindig a sötét tinta (`#141a2e`) áll, sötét módban is.

## A jelölés kinézete
- Előre jelölt, magyarázható kifejezés: halvány filcsárga aláhúzás (alsó 35%), kattintásra/érintésre teljes filc.
- Saját kijelölés: teljes filc, enyhén szabálytalan széllel (mintha kézzel húztad volna).
- Magyarázat: margójegyzet a szöveg mellett (asztali), alulról felcsúszó lap (telefon). Részei: **Röviden**, **Példa**, **Ábra** (ha van), **Hogyan függ össze**, forrás.

## Kabala: Joey (v3, 2026-11-30; 2026-12-03-ig Filci volt a neve)
- Saját karakter az Avatar Labbal (`avatar/joey.avatar.json`): egy kis kiemelő filc. Filcsárga kapszulatest, tintakék kupak csiptetővel, két kis tintakék láb, tintakék körvonal. A Studio link: `avatar/link.txt`.
- Hol él: a **fiókgombban** (követi az egeret; mentéskor ünnepel), a fiók panelben, a hero sarkában, és a magyarázó jegyzetben (gondolkodik, amíg „keres”).
- Renderelés: `@bible-strong/avatar-react` (MIT). A régi Pötty (`mascot/`) nyugdíjba ment: túl közel volt a Studio saját kék gömbjéhez.
