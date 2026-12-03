# Politika360 – arculat v3 (2026-11-30)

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
| Papír | `#ffffff` | oldal |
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

## v3: a főoldal szerkezete
- **Hero** éjkék (`#0d1222`, finom szemcse, óriás körvonalas „360” a sarokban): a történet, amiről most a legtöbb lap írt, óriási Schibsted címmel, alatta a **lefedettség-sáv** (13 cella, a megíró lapok filcsárgán gyúlnak ki, betöltéskor animálva), számlálók, Joey.
- **Hírszalag** a legfrissebb címekkel (egérrel megállítható).
- **Friss hírek 13 lapból**: összevont történetek, kis lefedettség-csík, lapnevek a saját cikkükre linkelve.
- **A hét hírei, elmagyarázva**: saját rövid hírek, minden fogalom kijelölhető.
- A lapokat soha nem címkézzük politikailag; a lefedettség maga mutatja, ki írt róla.

## A jelölés kinézete
- Előre jelölt, magyarázható kifejezés: halvány filcsárga aláhúzás (alsó 35%), kattintásra/érintésre teljes filc.
- Saját kijelölés: teljes filc, enyhén szabálytalan széllel (mintha kézzel húztad volna).
- Magyarázat: margójegyzet a szöveg mellett (asztali), alulról felcsúszó lap (telefon). Részei: **Röviden**, **Példa**, **Ábra** (ha van), **Hogyan függ össze**, forrás.

## Kabala: Joey (v3, 2026-11-30; 2026-12-03-ig Filci volt a neve)
- Saját karakter az Avatar Labbal (`avatar/joey.avatar.json`): egy kis kiemelő filc. Filcsárga kapszulatest, tintakék kupak csiptetővel, két kis tintakék láb, tintakék körvonal. A Studio link: `avatar/link.txt`.
- Hol él: a **fiókgombban** (követi az egeret; mentéskor ünnepel), a fiók panelben, a hero sarkában, és a magyarázó jegyzetben (gondolkodik, amíg „keres”).
- Renderelés: `@bible-strong/avatar-react` (MIT). A régi Pötty (`mascot/`) nyugdíjba ment: túl közel volt a Studio saját kék gömbjéhez.
