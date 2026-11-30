# Politika360 – projektdokumentáció

**Iskolai projekt · beadás: 2026. december 3.**
Élő landing: https://bizaza-devs.github.io/politika360/ · Kód: github.com/Bizaza-devs/politika360
Az adatokat és árakat 2026. november 30-án ellenőriztük. Ahol nem tudtunk ellenőrizni, ott _(becslés)_ jelölés és indoklás áll.

---

## 1. Összefoglaló

**„Nem mondjuk meg, kire szavazz. Megmutatjuk, miről szól.”**

A Politika360 egy mobilra készült webalkalmazás (PWA) 16–25 éveseknek. A magyar és az európai uniós politikát röviden, vizuálisan és több nézőpontból magyarázza. Nem ad tanácsot, nem rangsorol pártokat. Minden állítás mögött hivatalos forrás áll (például europarl.europa.eu, parlament.hu, njt.hu, ksh.hu).

A fiatalok ma főleg közösségi médiából tájékozódnak, ahol a hírek rövidek, de ritkán adnak hátteret. Mi ugyanezt a formát használjuk – kártyák, swipe, rövid videós ritmus –, de ellenőrzött tartalommal. Egy téma három hosszban olvasható (30 mp, 2 perc, részletes). Minden témánál ott a kérdés: „Miért érint ez téged?”. Az AI csak ellenőrzött témákon belül válaszol, forrással.

**Célcsoport:** 16–25 évesek, elsősorban középiskolások és egyetemisták.
**Üzleti modell:** freemium. Az alapinformáció mindenkinek ingyenes. Prémium: 1 490 Ft/hó. Iskolai licenc osztályoknak és iskoláknak. Szponzoráció és pártpénz nincs.
**Technika:** saját kód – Next.js (webapp), Supabase (adatbázis, belépés), Anthropic Claude API (AI-funkciók).

---

## 2. A probléma

A fiatalok hírfogyasztása a közösségi médiába költözött. Ott sok a téves információ, és kevés a háttérmagyarázat.

| Adat | Érték | Forrás |
|---|---|---|
| 16–30 évesek, akiknek a közösségi média a fő forrás politikai és társadalmi hírekhez (EU) | **42%** (TV: 39%) | Eurobarometer Youth Survey, 2024 (terepmunka: 2024. szept.–okt.; közzétéve 2025. febr. 17.) |
| Ugyanez a 16–18 évesek körében | **45%** | uo. |
| Leggyakoribb platform politikai hírekhez a fiataloknál | Instagram **47%**, TikTok **39%** | uo. |
| Fiatalok, akik szerint az elmúlt 7 napban dezinformációval találkoztak | **76%** | uo. |
| Magyar fiatalok, akik „gyakran” vagy „nagyon gyakran” találkoznak dezinformációval | **58%** (az EU-ban a 2. legmagasabb) | uo. |
| Bizalom a hírekben, Magyarország (felnőtt online minta) | **17%** – a 48 vizsgált ország közül a legalacsonyabb | Reuters Institute Digital News Report 2026 |
| Aki néha vagy gyakran kerüli a híreket, Magyarország | **45%** | uo. |
| Facebook / YouTube / TikTok hírekhez, Magyarország | **57% / 27% / 16%** | uo. |
| AI-chatbotot hírekhez használók, Magyarország | **5%** | uo. |

**Megjegyzés:** a Reuters-adatok a teljes felnőtt online mintára vonatkoznak, nem csak a fiatalokra. Magyar ifjúságkutatási (pl. Magyar Ifjúságkutatás) számot nem tudtunk elsődleges forrásból ellenőrizni, ezért nem idézünk belőle.

**Következtetés:** a fiatalok ott vannak, ahol a rövid formátum él, de ott a legnagyobb a dezinformáció kockázata, és alacsony a bizalom. Olyan eszköz kell, amely a megszokott formában ad ellenőrzött, kiegyensúlyozott magyarázatot.

---

## 3. Megoldás és funkciók

| Funkció | Mit csinál | Miért fontos |
|---|---|---|
| **Swipe-kártyák** | A napi témák kártyákon, jobbra-balra lapozva. | Ismerős forma (Instagram/TikTok), gyors áttekintés. |
| **3 hossz: 30 mp / 2 perc / részletes** | Ugyanaz a téma három mélységben. Szegmentált kapcsolóval váltható. | Mindenki annyit olvas, amennyire ideje van. |
| **Nézőpontok** | Vitás témánál 2–3 álláspont, egyforma hosszban, egymás mellett. Pártszín nincs. | Pártatlanság; a felhasználó dönt. |
| **„Miért érint ez téged?”** | Egy rövid blokk: mit jelent a téma egy diáknak, pályakezdőnek. | Kézzelfoghatóvá teszi a politikát. |
| **Kérdezd az AI-t** | Kérdés a témáról. Az AI csak az ellenőrzött témakártyákból válaszol, forrásmegjelöléssel. Ha nincs ellenőrzött anyag, ezt megmondja, és hivatalos oldalra mutat. | Gyors válasz hallucináció nélkül. |
| **Napi kvíz** | Napi 5 kérdés a heti témákból, sorozat-számlálóval (streak). | Szokás kialakítása, tudás rögzítése. |
| **EU-térkép** | Kattintható térkép: tagállamok alapadatai, uniós intézmények, hivatalos forrással. | Az EU-s témák vizuális háttere. |
| **Mentett témák** | Témák elmentése később olvasásra. | Tanuláshoz, dolgozathoz. |
| **Kabala-figura** | Barátságos kísérő, aki magyaráz, emlékeztet a kvízre. Nem politikai szereplő. | Fiatalos, emlékezetes arculat. |

**Szerkesztési elvek:** minden állítás hivatalos forrásra épül; hírportálok szövegét nem vesszük át, csak linkeljük. Nincs értékelő jelző („botrányos”, „sikeres”). Párt neve csak akkor szerepel, ha a téma róla szól, és akkor minden érintett párté. Változó adat mellett mindig ott az ellenőrzés dátuma.

---

## 4. Piackutatás

### 4a) Kérdőív osztálytársaknak (14 kérdés, Google Formsba másolható)

_Bevezető szöveg: „Iskolai projektünkhöz kérdezünk. A kitöltés névtelen, kb. 3 perc. Köszönjük!”_

1. **Hány éves vagy?** (egy válasz) – 15 vagy kevesebb · 16 · 17 · 18 · 19–21 · 22–25
2. **Honnan értesülsz leggyakrabban a közéleti hírekről?** (több válasz) – Instagram · TikTok · YouTube · Facebook · hírportál (pl. Telex, Index, 24.hu, 444, HVG) · TV · rádió · család/barátok · iskola · AI-chatbot · máshonnan
3. **Milyen gyakran olvasol vagy nézel politikai híreket?** (egy válasz) – naponta · hetente többször · hetente egyszer · ritkábban · soha
4. **Mennyire érdekel a magyar politika?** (skála 1–5; 1 = egyáltalán nem, 5 = nagyon)
5. **Mennyire érdekel az Európai Unió politikája?** (skála 1–5)
6. **Mennyire érted, miről szólnak a politikai hírek?** (skála 1–5; 1 = alig értem, 5 = teljesen értem)
7. **Mi zavar a legjobban a politikai hírekben?** (max. 2 válasz) – túl hosszúak · túl bonyolultak · elfogultak · veszekedősek · nem tudom, mi igaz · nem érint engem · semmi
8. **Mennyire bízol a hírekben, amelyeket látsz?** (skála 1–5)
9. **Az elmúlt hónapban láttál-e olyan politikai hírt, amelyről később kiderült, hogy hamis vagy félrevezető?** (egy válasz) – igen, többször · igen, egyszer · nem · nem tudom
10. **Melyik hossz lenne neked a legjobb egy politikai témához?** (egy válasz) – 30 másodperc · 2 perc · részletes, 5+ perc · témától függ
11. **Mennyire lenne hasznos, ha egy app egy témánál 2–3 nézőpontot mutatna egymás mellett?** (skála 1–5)
12. **Kérdeznél-e egy AI-t politikai témáról, ha csak ellenőrzött forrásból válaszolna, forrásmegjelöléssel?** (egy válasz) – igen · talán · nem · nem tudom
13. **Melyik funkciót használnád a legszívesebben?** (max. 3 válasz) – swipe-kártyák · „Miért érint ez téged?” · napi kvíz streakkel · EU-térkép · Kérdezd az AI-t · mentett témák · kabala-figura
14. **Mennyit fizetnél havonta egy korlátlan AI-kérdezést és extra funkciókat adó prémium változatért?** (egy válasz) – semmit · 500 Ft-ig · 500–1 000 Ft · 1 000–1 500 Ft · 1 500 Ft felett

_Záró kérdés (nem kötelező, szöveges): „Mit hiányolsz a mostani hírforrásaidból?”_

**Kiértékelés:** a 4–6. és 11. kérdés átlaga mutatja az érdeklődést és a megértést. A 10., 13. és 14. kérdés a termékdöntéseket (alapértelmezett hossz, első funkciók, ár) segíti. Az eredményeket a pilot után összevetjük a használati adatokkal.

### 4b) Versenytársak (élőben ellenőrizve: 2026. 11. 30.)

| Termék | Célcsoport | Nyelv | Több nézőpont | AI | Ár | Mi hiányzik nekik |
|---|---|---|---|---|---|---|
| **Ground News** (Kanada) | Felnőtt hírolvasók, főleg angol nyelvterület | Angol | Igen: bal–közép–jobb lefedettség, elfogultsági és tényszerűségi besorolás | Az előfizetési oldal nem említ AI-funkciót | „Vantage” előfizetés: 8,33 USD/hó éves számlázással | Magyar nyelv és magyar/EU-s közpolitika; magyarázat helyett hírösszevetés |
| **AllSides** (USA) | Amerikai olvasók, iskolák | Angol | Igen: bal–közép–jobb hírek, 2 400+ médium elfogultsági besorolása | Nincs kiemelve | Ingyenes oldal + fizetős tagság (díját nem tudtuk ellenőrizni) | Magyar és EU-s tartalom; rövid, fiatalos forma |
| **Kialo / Kialo Edu** | Vitázók; tanárok és diákok | Angol felület (magyar nem ellenőrzött) | Igen: pro–kontra érvfák | Nincs kiemelve | Kialo Edu: ingyenes | Aktuális hírek; kész, ellenőrzött magyar témák |
| **Vokskabin** (Andrássy Egyetem + netPOL) | Választók, választások előtt | Magyar | Igen: pártálláspontok összevetése kérdések alapján | Nincs | Díjat nem tüntet fel | Csak választások idején aktuális; nem magyaráz napi témákat |
| **Európai Ifjúsági Portál** (EU) | Fiatalok | Magyarul is | Nem (hivatalos EU-információ, lehetőségek) | Nincs | Ingyenes | Hazai politika; vitás kérdések több oldalról; rövid formátum |
| **Euronews** | Általános közönség | Több nyelv | Részben (szerkesztőségi hírek) | Nincs kiemelve | Ingyenesen olvasható | Fiatal célcsoport; magyarázó, tanulós forma. Magyarországi heti offline elérése 7% (Reuters DNR 2026) |
| **Magyar hírportálok appjai** (Telex, 24.hu, 444, Index, HVG stb.) | Széles közönség | Magyar | Egy szerkesztőség nézőpontja | Nincs kiemelve | Olvasás ingyenes; támogatás vagy előfizetés lehetséges | Nézőpontok egymás mellett; kvíz; ellenőrzött AI-kérdezés. Heti online elérés: Telex 30%, 24.hu 27%, 444 27%, Index 25% (Reuters DNR 2026) |
| **Általános AI-chatbotok** | Mindenki | Magyar is | A kérdéstől függ | Igen | Ingyenes és fizetős csomagok | Nincs ellenőrzött témakör; forrás nem mindig van; hallucinációveszély |

**Rés a piacon:** nincs olyan magyar nyelvű termék, amely egyszerre rövid, fiatalos, több nézőpontú, és ellenőrzött AI-t ad a hazai és az EU-s politikához.

### 4c) Personák

**Lili, 17 – gimnazista, 11. évfolyam**
- _Helyzet:_ napi 2–3 órát van Instagramon és TikTokon. A híreket innen látja, töredékesen.
- _Cél:_ 18 évesen tudatosan szeretne szavazni; érteni akarja, miről vitatkoznak a felnőttek.
- _Frusztráció:_ a hírek hosszúak, tele vannak ismeretlen szavakkal; nem tudja, kinek higgyen.
- _Így használja:_ reggel a buszon 3–4 kártyát lapoz 30 mp-es nézetben, majd megcsinálja a napi kvízt a streakért. Ha valami érdekli, átvált 2 percre.

**Bence, 21 – mérnökhallgató, mellette dolgozik**
- _Helyzet:_ kevés a szabadideje; YouTube-ról és hírportálokról tájékozódik.
- _Cél:_ gyorsan képben lenni azokkal a döntésekkel, amelyek érintik (adózás, diákhitel, lakhatás).
- _Frusztráció:_ minden forrás más hangsúlyt ad; nincs ideje többet összevetni.
- _Így használja:_ a nézőpont-blokkot olvassa, és a „Kérdezd az AI-t” funkcióval rákérdez a részletekre (például: „Mi változik a diákmunkánál?”). Prémiumra vált a korlátlan kérdezésért.

**Réka, 24 – pályakezdő ápoló, határ közelében**
- _Helyzet:_ külföldi munkát is fontolgat; az EU-s szabályok érdeklik.
- _Cél:_ érteni, mit jelent az EU a mindennapokban: munkavállalás, egészségügy, tanulmányok elismerése.
- _Frusztráció:_ az EU-s oldalak hivatalosak és hosszúak; a magyar hírek ritkán magyarázzák az uniós hátteret.
- _Így használja:_ az EU-térképen összeveti az országokat, a részletes nézetben olvas, a témákat elmenti, és hivatalos forrásra kattint tovább.

---

## 5. Üzleti modell

**Alapelv:** az információ maga soha nincs fizetőfal mögött. Minden témakártya, mindhárom hossz, a nézőpontok, a kvíz és az EU-térkép ingyenes.

| Csomag | Tartalom | Ár |
|---|---|---|
| **Ingyenes** | Minden témakártya, 3 hossz, nézőpontok, kvíz streakkel, EU-térkép; napi 3 AI-kérdés; 10 mentett téma | 0 Ft |
| **Prémium** | Korlátlan AI-kérdés (méltányos használattal), korlátlan mentés, heti „Mit hagytál ki?” összefoglaló, kvízstatisztika, kabala-kiegészítők | **1 490 Ft/hó** (bruttó, 27% áfával) |
| **Osztálylicenc** _(javaslat)_ | Max. 35 diák + 1 tanár; tanári felület: témák kiosztása, anonim kvíz-összesítő; prémium funkciók a diákoknak | **29 900 Ft/tanév** |
| **Iskolai licenc** _(javaslat)_ | Korlátlan osztály egy intézményben, ugyanezekkel a funkciókkal | **149 000 Ft/tanév** |

**Az iskolai árazás indoklása:**
- Az iskolák tanévre terveznek, ezért tanévi díj, nem havi.
- Osztálylicenc: 35 diákra, 10 hónapra kb. **85 Ft/diák/hó**. Ez a prémium ár kb. 6%-a, így tömeges használatnál is megfizethető.
- Iskolai licenc: egy 500 fős iskolában kb. **30 Ft/diák/hó**. Már 5 osztálynál olcsóbb, mint 5 osztálylicenc (5 × 29 900 = 149 500 Ft).
- A diákoknak nem kell bankkártya – ez kiskorúaknál fontos.
- Egy diák AI-költsége havi 20 kérdésnél kb. 3,4 Ft (lásd 6. fejezet), tehát a licencdíj fedezi a működést.
- Az első félév egy pilot iskolának ingyenes, cserébe visszajelzést kérünk.

**Szponzoráció: szándékosan nincs.** Egy politikai magyarázó appnál már a pénzforrás is elfogultság látszatát keltheti. Ezért nem fogadunk el pártoktól, kormányzati szervektől, politikai alapítványoktól vagy érdekcsoportoktól pénzt, és nem árulunk hirdetési felületet. A bevétel csak a felhasználóktól és az iskoláktól származik.

---

## 6. Költségvetés

**Átváltás:** 1 USD = 337,26 Ft (MNB hivatalos árfolyam, 2026. november 27.).
**Feltevések** _(becslés)_: aktív felhasználó = havonta legalább egyszer belép. Prémiumra vált a felhasználók **4%-a** (a freemium appok szokásos néhány százalékos konverziójára épülő feltevés; a kérdőív 14. kérdése pontosítja). Ingyenes felhasználó havi **20**, prémium **100** AI-kérdést tesz fel. Egy kérdés kb. **3 000 bemeneti** (rendszerutasítás + a témakártya szövege + kérdés) és **400 kimeneti** tokent használ.

### Egységárak (hivatalos árlisták, 2026. 11. 30.)

| Tétel | Ár | Forrás |
|---|---|---|
| .hu domain | 622 Ft az 1. évre, utána 3 683 Ft/év (bruttó) | rackhost.hu |
| GitHub Pages (landing) | 0 Ft; üzleti célú SaaS futtatására nem használható | docs.github.com |
| Vercel Pro (webapp) | 20 USD/hó (≈ 6 745 Ft). A Hobby csomag csak személyes, nem üzleti célra használható | vercel.com/pricing, vercel.com/legal/terms |
| Supabase Free / Pro | 0 USD (50 000 aktív felhasználó/hó, 500 MB) / 25 USD/hó-tól (≈ 8 432 Ft; 100 000 aktív felhasználó/hó, 8 GB) | supabase.com/pricing |
| Claude Haiku 5.5 (AI-kérdések) | 0,10 USD / 1M bemeneti, 0,50 USD / 1M kimeneti token (100 000 tokenig terjedő kérésnél) | platform.claude.com – Pricing |
| Claude Sonnet 5.5 (témakártyák vázlata) | 2 USD / 1M bemeneti, 10 USD / 1M kimeneti token | uo. |
| Stripe kártyás fizetés | 1,5% + 85 Ft tranzakciónként (EGT-kártya) | stripe.com/en-hu/pricing |
| A3 plakát, 130 g műnyomó | 237 Ft/db bruttó (50–99 db) | balatonnyomda.hu |
| Betűtípusok (Space Grotesk, Inter) | 0 Ft (Google Fonts, nyílt licenc) | fonts.google.com |

**Egy AI-kérdés ára:** 3 000 × 0,10/1M + 400 × 0,50/1M = 0,0003 + 0,0002 = **0,0005 USD ≈ 0,17 Ft**.
(Ha az árak változnának, és a drágább Claude Haiku 4.5-öt használnánk – 1 USD / 5 USD per 1M token –, akkor 0,005 USD ≈ 1,7 Ft lenne kérdésenként.)

**Témakártyák előállítása** _(becslés)_: havi 150 téma, témánként kb. 10 000 bemeneti és 3 000 kimeneti token Sonnet 5.5-tel = 0,05 USD/téma → **7,50 USD ≈ 2 529 Ft/hó**. Minden AI-vázlatot ember ellenőriz a közzététel előtt.

### Induló költség

| Tétel | Összeg |
|---|---|
| .hu domain, 1. év | 622 Ft |
| 50 db A3 plakát (iskolai kampány) _(darabszám: becslés)_ | 11 850 Ft |
| Kabala és arculat | 0 Ft (saját munka) |
| Fejlesztés | 0 Ft (saját munka, nem számolt munkaidő) |
| **Összesen** | **12 472 Ft** |

### Havi költség és bevétel – 3 forgatókönyv

| | 100 aktív felhasználó | 1 000 aktív felhasználó | 10 000 aktív felhasználó |
|---|---|---|---|
| Vercel Pro | 6 745 Ft | 6 745 Ft | 6 745 Ft |
| Supabase | 0 Ft (Free) | 8 432 Ft (Pro) | 8 432 Ft (Pro) |
| AI-kérdések (darab/hó) | 2 320 | 23 200 | 232 000 |
| AI-kérdések költsége | 391 Ft | 3 912 Ft | 39 122 Ft |
| Témakártyák előállítása | 2 529 Ft | 2 529 Ft | 2 529 Ft |
| Domain (3 683 Ft/év havi része) | 307 Ft | 307 Ft | 307 Ft |
| **Havi költség összesen** | **9 972 Ft** | **21 925 Ft** | **57 135 Ft** |
| Prémium előfizetők (4%) | 4 | 40 | 400 |
| Nettó bevétel (1 066 Ft/fő)* | 4 264 Ft | 42 640 Ft | 426 400 Ft |
| **Havi eredmény** | **−5 708 Ft** | **+20 715 Ft** | **+369 265 Ft** |

\* 1 490 Ft bruttó ár → 1 173 Ft áfa nélkül → mínusz Stripe-díj (1,5% × 1 490 + 85 = 107 Ft) → **1 066 Ft** marad előfizetőnként. Az iskolai licencek bevétele nincs benne (óvatos számítás). Nincs benne a vállalkozási forma adója és könyvelése sem; ezt a valós indulás előtt külön kell megtervezni. A 10 000 fős esetben a Supabase esetleges túlhasználati díját nem számoltuk _(becslés: a 100 000 fős keret alatt maradunk)_.

### Megtérülés

- Fix havi költség (Vercel Pro + Supabase Pro + témakártyák + domain): **18 013 Ft**.
- Egy aktív felhasználó átlagos havi hozzájárulása: 0,04 × (1 066 − 17) − 0,96 × 3,4 ≈ **38,7 Ft** (prémium bevétel mínusz az AI-kérdések költsége).
- **Nullszaldó:** 18 013 / 38,7 ≈ **470 aktív felhasználó** (kb. **19 prémium előfizető**). Egyetlen osztálylicenc (29 900 Ft/tanév ≈ 2 990 Ft/hó) ezt kb. 77 felhasználóval csökkenti.
- Az induló költség (12 472 Ft) 1 000 aktív felhasználónál már az első hónapban megtérül.

---

## 7. Kockázatok és kezelésük

| Kockázat | Mi történhet | Kezelés |
|---|---|---|
| **AI-hallucináció** | Az AI kitalál egy számot vagy idézetet. | Az AI csak az ellenőrzött témakártyákból válaszol (zárt tudásbázis), és minden válasz forrást jelöl. Ha nincs ellenőrzött anyag, ezt kimondja, és hivatalos oldalra mutat. Hibabejelentő gomb minden válasz alatt; javítás 48 órán belül. |
| **Elfogultság vádja** | Valaki szerint az app egy oldalnak kedvez. | Nyilvános módszertan az oldalon. Vitás témánál minden releváns álláspont, egyforma hosszban, ábécé- vagy véletlen sorrendben. Pártszín tilos. Nincs párt-, kormányzati vagy szponzori pénz. Panasz esetén nyilvános javítási napló. |
| **Kiskorú felhasználók (GDPR)** | 16 év alatti felhasználó adatai. | Magyarországon a digitális beleegyezési korhatár **16 év** (GDPR 8. cikk; White & Case nemzeti GDPR-összefoglaló). 16 év alatt szülői hozzájárulás kell, vagy belépés nélküli használat. Adatminimalizálás: csak becenév, e-mail és kvízállás; nincs helyadat, nincs politikai preferencia tárolása, nincs profilalapú ajánlás. Iskolai licencnél adatkezelési megállapodás az iskolával. |
| **Elavult tartalom** | Egy adat megváltozik (pl. tisztségviselő). | Minden változó adat mellett ellenőrzési dátum; havi felülvizsgálat; régi kártyán figyelmeztetés. |
| **Szerzői jog** | Hírportál szövegének átvétele. | Nem veszünk át szöveget, csak linkelünk; saját összefoglalók hivatalos forrásból. |
| **Költségrobbanás** | Sok AI-kérdés, magas számla. | Napi kérdéskeret ingyenes csomagban; havi költségkeret és riasztás az API-fiókon; olcsó modell a kérdésekhez. |

---

## 8. Ütemterv és mérőszámok

| Időszak | Mérföldkő |
|---|---|
| 2026. november | Arculat, landing oldal élesítése, első témakártyák, kérdőív kiküldése |
| 2026. december 3. | Iskolai beadás és bemutató |
| 2027. január–február | **MVP**: swipe-kártyák, 3 hossz, nézőpontok, „Miért érint ez téged?”, napi kvíz, EU-térkép, mentett témák; 30 ellenőrzött téma |
| 2027. március–április | Pilot 2 osztállyal; a kérdőív és a használati adatok kiértékelése |
| 2027. május–június | Kérdezd az AI-t (zárt tudásbázis, forrással); Prémium indítása |
| 2027. szeptember | Iskolai licenc az új tanévre; tanári felület |
| 2027. ősz – **v2** | **Tényellenőrző**: a felhasználó beküld egy állítást, az app hivatalos forrásokkal veti össze |

**Mérőszámok (KPI):**

| Mérőszám | Cél a pilot végére _(célérték: becslés)_ |
|---|---|
| Heti aktív felhasználó (WAU) | 100 |
| 7. napi visszatérés (D7 retention) | 30% |
| Kvíz: legalább 3 napos streakkel rendelkezők aránya | 25% |
| 30 mp-ről 2 percre vagy részletesre váltók aránya | 20% |
| Forrással ellátott AI-válaszok aránya | 100% |
| Hibabejelentés javítási ideje | 48 óra alatt |
| Tájékozottság: kvízeredmény a pilot elején és végén | +20% javulás |
| Prémium konverzió (indulás után) | 4% |

---

## 9. Források

Minden forrást 2026. november 30-án ellenőriztünk.

1. Európai Parlament – Eurobarometer Youth Survey 2024, sajtóközlemény (2025. 02. 17.): https://www.europarl.europa.eu/news/en/press-room/20250210IPR26795/ ; teljes eredmények: https://europa.eu/eurobarometer/surveys/detail/3392
2. Reuters Institute – Digital News Report 2026, Hungary (2026. 06. 16.): https://reutersinstitute.politics.ox.ac.uk/digital-news-report/2026/hungary
3. Ground News – előfizetés: https://ground.news/subscribe
4. AllSides – About: https://www.allsides.com/about
5. Kialo Edu: https://www.kialo-edu.com/ ; Kialo: https://www.kialo.com/
6. Vokskabin: https://www.vokskabin.hu/
7. Európai Ifjúsági Portál: https://youth.europa.eu/home_hu
8. Anthropic – Claude API árak: https://platform.claude.com/docs/en/about-claude/pricing
9. Supabase – árak: https://supabase.com/pricing
10. Vercel – árak: https://vercel.com/pricing ; felhasználási feltételek: https://vercel.com/legal/terms
11. GitHub Pages – korlátok: https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
12. Stripe – árak (Magyarország): https://stripe.com/en-hu/pricing
13. Rackhost – domain árlista: https://www.rackhost.hu/domain
14. Balaton Nyomda – plakát árak: https://balatonnyomda.hu/termekek/plakat
15. Magyar Nemzeti Bank – hivatalos árfolyamok: https://www.mnb.hu/arfolyamok
16. GDPR 8. cikk (gyermek hozzájárulása): https://eur-lex.europa.eu/eli/reg/2016/679/oj ; White & Case – GDPR Guide to National Implementation: Hungary: https://www.whitecase.com/insight-our-thinking/gdpr-guide-national-implementation-hungary
