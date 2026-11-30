# Politika360 – projektdokumentáció

**Iskolai projekt · beadás: 2026. december 3. · 2. változat (hírgyűjtő koncepció)**
Élő landing: https://bizaza-devs.github.io/politika360/ · Kód: github.com/Bizaza-devs/politika360
Az adatokat, árakat és versenytársakat 2026. november 30-án ellenőriztük. Ahol nem tudtunk ellenőrizni, ott _(becslés)_ jelölés és indoklás áll.

---

## 1. Összefoglaló

**„Nem mondjuk meg, kire szavazz. Megmutatjuk, miről szól.”**

A Politika360 egy mobilra készült **hírgyűjtő** webalkalmazás (PWA) 16–25 éveseknek. Röviden és tárgyszerűen közli a magyar és az uniós politikai híreket. Minden hír alatt ott a hivatalos forrás; a hírportálokra csak linkelünk.

A fő funkció: **ha valamit nem értesz, kijelölöd, és az app elmagyarázza.** A magyarázat négy részből áll: ==röviden==, ==konkrét példával==, ha kell, ==ábrával==, és azzal, hogy ==mivel függ össze== (más fogalmak, korábbi hírek). A legfontosabb fogalmakhoz előre megírt, ellenőrzött magyarázat tartozik. Amit ezek nem fednek le, azt az AI magyarázza el, de csak forrással.

**Célcsoport:** 16–25 évesek, elsősorban középiskolások és egyetemisták.
**Üzleti modell:** freemium. Minden hír és minden előre megírt magyarázat ingyenes. Prémium: 1 490 Ft/hó. Iskolai licenc osztályoknak és iskoláknak. Szponzoráció és pártpénz nincs.
**Technika:** saját kód – Next.js (webapp), Supabase (adatbázis, belépés), Anthropic Claude API (AI-magyarázatok).

---

## 2. A probléma

A fiatalok hírfogyasztása a közösségi médiába költözött. Ott a hírek rövidek, de ritkán magyarázzák el a hátteret, és sok a téves információ.

| Adat | Érték | Forrás |
|---|---|---|
| 16–30 évesek, akiknek a közösségi média a fő forrás politikai és társadalmi hírekhez (EU) | **42%** (TV: 39%) | Eurobarometer Youth Survey, 2024 (terepmunka: 2024. szept.–okt.; közzétéve 2025. febr. 17.) |
| Leggyakoribb platform politikai hírekhez a fiataloknál | Instagram **47%**, TikTok **39%** | uo. |
| Magyar fiatalok, akik „gyakran” vagy „nagyon gyakran” találkoznak dezinformációval | **58%** (az EU-ban a 2. legmagasabb) | uo. |
| Bizalom a hírekben, Magyarország (felnőtt online minta) | **17%** – a 48 vizsgált ország közül a legalacsonyabb | Reuters Institute Digital News Report 2026 |
| Aki néha vagy gyakran kerüli a híreket, Magyarország | **45%** | uo. |
| AI-chatbotot hírekhez használók, Magyarország | **5%** | uo. |

**Megjegyzés:** a Reuters-adatok a teljes felnőtt online mintára vonatkoznak, nem csak a fiatalokra.

**A második probléma: a hírt elolvasod, de nem érted.** Egy politikai hír tele van szakszóval („minősített többség”, „sarkalatos törvény”), intézménynevekkel és előzményekkel, amelyeket a hír nem magyaráz el. Arra, hogy egy fiatal milyen gyakran akad el így, nem találtunk ellenőrizhető magyar adatot. Ezért ezt a saját kérdőívünk méri (4a, 5–8. kérdés).

**Következtetés:** olyan eszköz kell, amely a megszokott rövid formában közli a hírt, és ott helyben, a hír szövegén belül magyarázza el, amit az olvasó nem ért – ellenőrzött forrással, vélemény nélkül.

---

## 3. Megoldás és funkciók

| Funkció | Mit csinál | Miért fontos |
|---|---|---|
| **Napi hírfolyam** | Naponta néhány rövid hír Magyarországról és az EU-ból: cím, 1–2 mondatos összefoglaló, 2–4 rövid bekezdés saját szavakkal. | Gyorsan képben vagy, görgetés helyett néhány perc alatt. |
| **Kijelöléses magyarázat** | Bármit kijelölhetsz a hírben. A magyarázat részei: **Röviden** (1–2 mondat), **Példa** (hétköznapi helyzet), **Ábra** (ha segít), **Hogyan függ össze** (kapcsolódó fogalmak, korábbi hírek), forrás. | Ott kapsz választ, ahol elakadtál; nem kell máshol keresgélni. |
| **Előre megírt + AI-magyarázat** | A hírenként 4–7 legfontosabb kifejezés előre jelölve van (halvány filcsárga aláhúzás), ezekhez ellenőrzött magyarázat tartozik. Amire nincs kész magyarázat, arra az AI válaszol, csak forrással; ha nincs forrás, ezt kimondja. | Megbízható alap, és mégis bármit megkérdezhetsz. |
| **Forrás minden hír alatt** | Hivatalos elsődleges forrás (pl. consilium.europa.eu, parlament.hu) és az ellenőrzés dátuma. Továbbolvasásra 0–3 hírportál-link. | Ellenőrizhető; a hírportálok szövegét nem vesszük át. |
| **Mentett kijelölések** | A kijelölt fogalmak és magyarázataik egy saját jegyzetfüzetbe kerülnek. | Dolgozathoz, érettségihez, később visszanézni. |
| **Heti „Mit hagytál ki?”** | Vasárnapi rövid összefoglaló a hét fontos híreiről. | Aki hétközben nem olvasott, sem marad le. |
| **Heti kvíz** _(opcionális)_ | 5 kérdés a hét híreiből. | Rögzíti, amit megértettél. |

A v1-es **témakártyák** és az **EU-ország adatok** nem fő funkciók: ezek a magyarázatok háttéranyagai.

### Így néz ki egy magyarázat (minta)

_Mintamondat egy hírből: „A javaslatot a Tanácsban ==minősített többséggel== kell elfogadni.” A kijelölés után:_

> **Röviden:** az EU Tanácsában egy döntés akkor megy át, ha a tagállamok legalább 55%-a (a 27-ből 15) igennel szavaz, és ezek az országok az EU népességének legalább 65%-át adják.
> **Példa:** képzeld el, hogy 27 osztály szavaz egy iskolai szabályról. Akkor megy át, ha legalább 15 osztály igent mond, és ezekbe az osztályokba jár az iskola diákjainak legalább 65%-a.
> **Ábra:** két feltétel egyszerre
> **Hogyan függ össze:** ha legalább 4 tagállam nemmel szavaz, megakaszthatja a döntést (blokkoló kisebbség). A tartózkodás ellenszavazatnak számít. Kapcsolódó fogalom: az EU Tanácsa.
> **Forrás:** Az EU Tanácsa – Minősített többség (consilium.europa.eu)

**Szerkesztési elvek:** minden állítás hivatalos forrásra épül. Nincs értékelő jelző („botrányos”, „sikeres”), nincs ajánlás. Párt neve csak akkor szerepel, ha a hír róla szól, és akkor minden érintett párté. Vitatott fogalomnál 2–3 nézőpont, egyforma hosszban. Változó adat mellett mindig ott az ellenőrzés dátuma.

---

## 4. Piackutatás

### 4a) Kérdőív osztálytársaknak (15 kérdés, Google Formsba másolható)

_Bevezető szöveg: „Iskolai projektünkhöz kérdezünk arról, hogyan olvasod a híreket. A kitöltés névtelen, kb. 3 perc. Köszönjük!”_

1. **Hány éves vagy?** (egy válasz) – 15 vagy kevesebb · 16 · 17 · 18 · 19–21 · 22–25
2. **Honnan értesülsz leggyakrabban a közéleti hírekről?** (több válasz) – Instagram · TikTok · YouTube · Facebook · hírportál (pl. Telex, Index, 24.hu, 444, HVG) · Google Hírek · TV · rádió · család/barátok · iskola · AI-chatbot · máshonnan
3. **Milyen gyakran olvasol vagy nézel politikai híreket?** (egy válasz) – naponta · hetente többször · hetente egyszer · ritkábban · soha
4. **Hogyan olvasol el általában egy hírt?** (egy válasz) – csak a címet · a címet és az első bekezdést · végigolvasom · inkább videóban nézem
5. **Milyen gyakran akadsz el egy politikai hírben, mert nem értesz valamit?** (egy válasz) – szinte minden hírnél · gyakran · néha · ritkán · soha
6. **Min akadsz el a leggyakrabban?** (max. 3 válasz) – szakszavak (pl. „minősített többség”) · intézmények (ki kicsoda az EU-ban, a parlamentben) · számok, százalékok · előzmények (nem tudom, mi történt korábban) · rövidítések · ki mit állít · egyik sem
7. **Mit csinálsz, ha elakadsz?** (több válasz) – továbbgörgetek · rákeresek a neten · Wikipédia · AI-chatbotot kérdezek · megkérdezek valakit · videót keresek · semmit
8. **Mennyi idő után adod fel, ha nem érted?** (egy válasz) – azonnal · kb. 1 perc után · pár perc után · addig keresem, amíg meg nem értem
9. **Mennyire érted általában a politikai híreket?** (skála 1–5; 1 = alig értem, 5 = teljesen értem)
10. **Mennyire bízol a hírekben, amelyeket látsz?** (skála 1–5)
11. **Mi segítene a legjobban, ha elakadsz?** (max. 2 válasz) – 1–2 mondatos magyarázat · konkrét, hétköznapi példa · ábra · előzmények, kapcsolódó hírek · több nézőpont egymás mellett · rövid videó
12. **Használnád, ha kijelölhetnéd, amit nem értesz, és az app ott helyben, forrással elmagyarázná?** (egy válasz) – igen · talán · nem · nem tudom
13. **Mennyire fontos neked, hogy a magyarázat mellett ott legyen a forrás?** (skála 1–5)
14. **Melyik funkciót használnád a legszívesebben?** (max. 3 válasz) – napi rövid hírfolyam · kijelöléses magyarázat · forrás minden hír alatt · mentett kijelölések · heti „Mit hagytál ki?” · heti kvíz
15. **Mennyit fizetnél havonta korlátlan AI-magyarázatért, mentett kijelölésekért és heti összefoglalóért?** (egy válasz) – semmit · 500 Ft-ig · 500–1 000 Ft · 1 000–1 500 Ft · 1 500 Ft felett

_Záró kérdés (nem kötelező, szöveges): „Melyik szó vagy fogalom volt az utolsó, amin elakadtál egy hírben?”_

**Kiértékelés:** az 5–8. kérdés mutatja, mennyire valós a probléma (milyen gyakran és min akadnak el, mit tesznek utána). A 6. kérdés és a záró kérdés adja az első előre megírt magyarázatok listáját. A 11–14. kérdés a magyarázat formáját és a funkciók sorrendjét, a 15. az árat pontosítja.

### 4b) Versenytársak (élőben ellenőrizve: 2026. 11. 30.)

| Termék | Mit csinál | Kijelöléses magyarázat | Forrás | Több nézőpont | Magyarul | Célcsoport, ár |
|---|---|---|---|---|---|---|
| **Google Hírek** | Hírgyűjtő; „Full Coverage”: egy történet sok forrásból, idővonallal. | Nincs | Igen, a kiadóhoz visz | Részben: több kiadó egymás alatt, magyarázat nélkül | Igen (magyar kiadás) | Mindenki; ingyenes |
| **Ground News** (Kanada) | Egy hír bal–közép–jobb médiumokból; elfogultsági besorolás, „vakfoltok”. | Nincs | Igen | Igen | Nem (angol felület) | Felnőttek; Vantage: 8,33 USD/hó éves számlázással |
| **Particle** (USA) | AI-összefoglaló több forrásból, pl. „Explain Like I'm 5” stílusban; „Opposite Sides”. | Nincs; kérdezni lehet a hírről | Igen, linkelve | Igen | Nem (19 nyelv, magyar nincs) | 13+; ingyenes, Particle+ 2,99 USD/hó |
| **Magyar hírportálok appjai** (pl. Telex) | Egy szerkesztőség hírei; Telex-app: keresés, cikkmentés, podcast. | Nincs | Saját cikk | Egy szerkesztőségé | Igen | Mindenki; ingyenes. Heti elérés: Telex 30%, 24.hu 27%, 444 27%, Index 25% (DNR 2026) |
| **Wikipédia – lapelőnézet** | Linkre mutatva rövid összefoglaló a fogalomról. | Részben: csak linkelt szónál | Igen, a szócikkben | Nem cél | Igen | Mindenki; ingyenes; nem hír |
| **Böngészős AI** (Edge Copilot „Explain”, Gemini in Chrome) | Oldalsávban, az oldal alapján egyszerűbben elmagyarázza a nehéz részeket. | Részben: az egész oldalra | Nem garantált | Nem | Gemini: igen; Edge: nem ellenőriztük | Gemini: 13 év felett; ingyenes |
| **Általános AI-chatbotok** | Bármilyen kérdésre válaszolnak. | Csak bemásolva | Nem mindig | A kérdéstől függ | Igen | Mindenki; ingyenes és fizetős |
| **Politika360** (terv) | Rövid magyar és uniós hírek, kijelöléses magyarázattal. | **Igen:** röviden, példa, ábra, összefüggés | **Igen**, hivatalos, minden hír alatt | **Igen**, vitatott témánál 2–3 | **Igen** | 16–25 évesek; ingyenes + Prémium 1 490 Ft/hó |

A v1-ben vizsgált tanulós és vitázó oldalak (AllSides, Kialo Edu, Vokskabin, Európai Ifjúsági Portál) nem hírgyűjtők, ezért itt nem soroljuk fel őket részletesen.

**Rés a piacon:** az általunk vizsgált termékek közül egyik sem ad olyan ==magyar nyelvű hírfolyamot, amelyben a hír szövegén belül bármit kijelölhetsz==, és ellenőrzött, forrásolt magyarázatot kapsz példával és összefüggésekkel. A külföldi hírgyűjtők (Ground News, Particle) a nézőpontokban erősek, de magyarul nem működnek; a böngészős AI magyarul is magyaráz, de nem ad garantált forrást.

### 4c) Personák

**Lili, 17 – gimnazista, 11. évfolyam**
- _Helyzet:_ napi 2–3 órát van Instagramon és TikTokon. A híreket innen látja, töredékesen; egy hírportál cikkét ritkán olvassa végig.
- _Elakadás:_ egy EU-s hírben megakad a „minősített többség” kifejezésen, és továbbgörget.
- _Így használja:_ reggel a buszon elolvas 3 hírt. A halványan jelölt kifejezésre koppint, elolvassa a Röviden és a Példa részt, majd elmenti a jegyzetfüzetébe a töriórához. Az ingyenes csomag elég neki.

**Bence, 21 – mérnökhallgató, mellette dolgozik**
- _Helyzet:_ kevés a szabadideje; YouTube-ról és hírportálokról tájékozódik.
- _Elakadás:_ a költségvetési és adóügyi hírekben a számok és az előzmények hiányoznak neki: „ez honnan jött?”.
- _Így használja:_ a Hogyan függ össze részből a korábbi hírekre ugrik. Saját kérdéseket is kijelöl, így a napi 5 AI-magyarázat kevés neki: Prémiumra vált, és vasárnap a „Mit hagytál ki?” összefoglalóból pótol.

**Réka, 24 – pályakezdő ápoló, határ közelében**
- _Helyzet:_ külföldi munkát is fontolgat; az uniós szabályok érdeklik.
- _Elakadás:_ az uniós hírekben az intézmények és eljárások nevei (Tanács, Bizottság, irányelv) összemosódnak neki.
- _Így használja:_ kijelöli az ismeretlen kifejezést, megnézi az ábrát, és a forrásnál továbbkattint a hivatalos uniós oldalra. A fontos fogalmakat elmenti, hogy pályázatnál újra megtalálja.

---

## 5. Üzleti modell

**Alapelv:** az információ maga soha nincs fizetőfal mögött. Minden hír, minden forrás és minden előre megírt magyarázat ingyenes. Az előre megírt magyarázatok kiszolgálása szinte semmibe nem kerül (statikus fájl), az AI-magyarázatnak viszont van tokenköltsége – ezt korlátozza a napi keret.

| Csomag | Tartalom | Ár |
|---|---|---|
| **Ingyenes** | Minden hír és forrás; az előre megírt magyarázatok korlátlanul; ==napi 5 AI-magyarázat==; heti kvíz (ha bevezetjük) | 0 Ft |
| **Prémium** | Korlátlan AI-magyarázat (méltányos használattal), mentett kijelölések (saját jegyzetfüzet), heti „Mit hagytál ki?” összefoglaló | **1 490 Ft/hó** (bruttó, 27% áfával) |
| **Osztálylicenc** _(javaslat)_ | Max. 35 diák + 1 tanár; tanári felület: hírek kiosztása, anonim kvíz-összesítő; prémium funkciók a diákoknak | **29 900 Ft/tanév** |
| **Iskolai licenc** _(javaslat)_ | Korlátlan osztály egy intézményben, ugyanezekkel a funkciókkal | **149 000 Ft/tanév** |

**Az iskolai árazás indoklása:**
- Az iskolák tanévre terveznek, ezért tanévi díj, nem havi.
- Osztálylicenc: 35 diákra, 10 hónapra kb. **85 Ft/diák/hó**. Ez a prémium ár kb. 6%-a.
- Iskolai licenc: egy 500 fős iskolában kb. **30 Ft/diák/hó**. Már 5 osztálynál olcsóbb, mint 5 osztálylicenc (5 × 29 900 = 149 500 Ft).
- A diákoknak nem kell bankkártya – ez kiskorúaknál fontos.
- Egy diák AI-költsége havi 20 AI-magyarázatnál kb. **2,2 Ft** (lásd 6. fejezet), tehát a licencdíj fedezi a működést.
- Az első félév egy pilot iskolának ingyenes, cserébe visszajelzést kérünk.

**Szponzoráció: szándékosan nincs.** Egy politikai hírgyűjtőnél már a pénzforrás is elfogultság látszatát keltheti. Ezért nem fogadunk el pártoktól, kormányzati szervektől, politikai alapítványoktól vagy érdekcsoportoktól pénzt, és nem árulunk hirdetési felületet.

---

## 6. Költségvetés

**Átváltás:** 1 USD = 337,26 Ft (MNB hivatalos árfolyam, 2026. november 27.).
**Feltevések** _(becslés)_: aktív felhasználó = havonta legalább egyszer belép. Prémiumra vált a felhasználók **4%-a** (a freemium appok szokásos néhány százalékos konverziójára épülő feltevés; a kérdőív 15. kérdése pontosítja). Ingyenes felhasználó havi **20**, prémium **100** AI-magyarázatot kér (az ingyenes napi 5-ös keret havi kb. 150; a legtöbb kijelölést az előre megírt magyarázatok fedik le). Egy AI-magyarázat kb. **2 000 bemeneti** (rendszerutasítás + a hír szövege + a kijelölés + kapcsolódó előre megírt magyarázatok) és **250 kimeneti** tokent használ – rövidebb, mint a v1 szabad kérdésre adott válasza (3 000 / 400).

### Egységárak (hivatalos árlisták, 2026. 11. 30.)

| Tétel | Ár | Forrás |
|---|---|---|
| .hu domain | 622 Ft az 1. évre, utána 3 683 Ft/év (bruttó) | rackhost.hu |
| GitHub Pages (landing) | 0 Ft; üzleti célú SaaS futtatására nem használható | docs.github.com |
| Vercel Pro (webapp) | 20 USD/hó (≈ 6 745 Ft). A Hobby csomag csak személyes, nem üzleti célra használható | vercel.com/pricing, vercel.com/legal/terms |
| Supabase Free / Pro | 0 USD (50 000 aktív felhasználó/hó, 500 MB) / 25 USD/hó-tól (≈ 8 432 Ft; 100 000 aktív felhasználó/hó, 8 GB) | supabase.com/pricing |
| Claude Haiku 5.5 (AI-magyarázatok) | 0,10 USD / 1M bemeneti, 0,50 USD / 1M kimeneti token (100 000 tokenig terjedő kérésnél) | platform.claude.com – Pricing |
| Claude Sonnet 5.5 (hírek és magyarázatok vázlata) | 2 USD / 1M bemeneti, 10 USD / 1M kimeneti token | uo. |
| Stripe kártyás fizetés | 1,5% + 85 Ft tranzakciónként (EGT-kártya) | stripe.com/en-hu/pricing |
| A3 plakát, 130 g műnyomó | 237 Ft/db bruttó (50–99 db) | balatonnyomda.hu |
| Betűtípusok (Schibsted Grotesk, Newsreader) | 0 Ft (SIL Open Font License) | Google Fonts; a betűk licencfájlja |

**Egy AI-magyarázat ára:** 2 000 × 0,10/1M + 250 × 0,50/1M = 0,0002 + 0,000125 = **0,000325 USD ≈ ==0,11 Ft==**.
(Ha a drágább Claude Haiku 4.5-öt használnánk – 1 USD / 5 USD per 1M token –, 0,00325 USD ≈ 1,1 Ft lenne magyarázatonként.)

**Tartalom-előállítás** _(becslés)_, Sonnet 5.5-tel; minden AI-vázlatot ember ellenőriz a közzététel előtt:

| Tétel | Mennyiség/hó | Token (be / ki) | Költség |
|---|---|---|---|
| Hírek vázlata hivatalos forrásból | 150 hír | 8 000 / 1 500 | 4,65 USD |
| Új előre megírt magyarázatok | 60 fogalom | 6 000 / 1 000 | 1,32 USD |
| Heti „Mit hagytál ki?” | 4 | 20 000 / 1 500 | 0,22 USD |
| Heti kvíz | 4 | 10 000 / 1 000 | 0,12 USD |
| **Összesen** | | | **6,31 USD ≈ 2 128 Ft** |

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
| AI-magyarázatok (darab/hó) | 2 320 | 23 200 | 232 000 |
| AI-magyarázatok költsége | 254 Ft | 2 543 Ft | 25 429 Ft |
| Tartalom-előállítás | 2 128 Ft | 2 128 Ft | 2 128 Ft |
| Domain (3 683 Ft/év havi része) | 307 Ft | 307 Ft | 307 Ft |
| **Havi költség összesen** | **9 434 Ft** | **20 155 Ft** | **43 041 Ft** |
| Prémium előfizetők (4%) | 4 | 40 | 400 |
| Nettó bevétel (1 066 Ft/fő)* | 4 264 Ft | 42 640 Ft | 426 400 Ft |
| **Havi eredmény** | **−5 170 Ft** | **+22 485 Ft** | **+383 359 Ft** |

\* 1 490 Ft bruttó ár → 1 173 Ft áfa nélkül → mínusz Stripe-díj (1,5% × 1 490 + 85 = 107 Ft) → **1 066 Ft** marad előfizetőnként. Az iskolai licencek bevétele nincs benne (óvatos számítás). Nincs benne a vállalkozási forma adója és könyvelése sem; ezt a valós indulás előtt külön kell megtervezni. A 10 000 fős esetben a Supabase esetleges túlhasználati díját nem számoltuk _(becslés: a 100 000 fős keret alatt maradunk)_.

### Megtérülés

- Fix havi költség (Vercel Pro + Supabase Pro + tartalom-előállítás + domain): **17 612 Ft**.
- Egy aktív felhasználó átlagos havi hozzájárulása: 0,04 × (1 066 − 11) − 0,96 × 2,2 ≈ **40,1 Ft** (prémium bevétel mínusz az AI-magyarázatok költsége).
- **Nullszaldó:** 17 612 / 40,1 ≈ ==**440 aktív felhasználó**== (kb. **18 prémium előfizető**). Egyetlen osztálylicenc (29 900 Ft/tanév ≈ 2 990 Ft/hó) ezt kb. 75 felhasználóval csökkenti.
- Az induló költség (12 472 Ft) 1 000 aktív felhasználónál már az első hónapban megtérül.
- A v1-hez képest az AI-költség kb. harmadával kisebb (0,17 Ft helyett 0,11 Ft alkalmanként), mert a magyarázat rövidebb, és a legtöbb kijelölést az ingyenesen kiszolgálható előre megírt magyarázat fedi le.

---

## 7. Kockázatok és kezelésük

| Kockázat | Mi történhet | Kezelés |
|---|---|---|
| **AI-hallucináció** | Az AI-magyarázat kitalál egy számot vagy tényt. | Az AI csak az előre megírt magyarázatokból, a háttéranyagból és egy listán szereplő hivatalos oldalakból dolgozik, és minden válasz forrást jelöl. Ha nincs forrás, ezt kimondja, és hivatalos oldalra mutat. Hibabejelentő gomb minden magyarázat alatt; javítás 48 órán belül. |
| **A magyarázat átcsúszik véleménybe** | A magyarázat értékel („jó döntés”, „botrányos”), vagy egy oldalnak kedvez. | Kötött szerkezet: Röviden / Példa / Hogyan függ össze – „vélemény” rész nincs. Az értékelő jelzők listáját automatikusan szűrjük, és ember is ellenőrzi. Az AI rendszerutasítása tiltja az ajánlást. Vitatott fogalomnál 2–3 nézőpont, egyforma hosszban. „Ez véleménynek tűnik” jelentés gomb; havonta 20 AI-magyarázat szúrópróbás ellenőrzése _(darabszám: becslés)_. |
| **A hírek időszerűsége** | Egy hír elavul, vagy később pontosítják. | Napi frissítési folyamat: reggel a hivatalos forrásokat figyeljük (pl. parlament.hu, consilium.europa.eu, europarl.europa.eu), megírjuk, ellenőrizzük, közzétesszük. Minden hírnél az esemény dátuma és az ellenőrzés dátuma. Ha egy adat változik, a hírt frissítjük, és a módosítást jelöljük. Hétvégén a heti összefoglaló pótol. |
| **Hírportálok szerzői joga** | Hírportál szövegét vagy képét átvesszük. | Hírportálról csak cím és link szerepel (továbbolvasás). Saját szöveg, hivatalos elsődleges forrásból. Hírportál-szöveg az AI bemenetébe sem kerül. |
| **Elfogultság vádja** | Valaki szerint az app egy oldalnak kedvez. | Nyilvános módszertan. Párt neve csak akkor, ha a hír róla szól, és akkor minden érintett párté. Pártszín tilos. Nincs párt-, kormányzati vagy szponzori pénz. Nyilvános javítási napló. |
| **Kiskorú felhasználók (GDPR)** | 16 év alatti felhasználó adatai; a kijelölésekből érdeklődésre lehet következtetni. | Magyarországon a digitális beleegyezési korhatár **16 év** (GDPR 8. cikk; White & Case nemzeti GDPR-összefoglaló). 16 év alatt szülői hozzájárulás kell, vagy belépés nélküli használat. Adatminimalizálás: becenév, e-mail, mentett kijelölések. A kijelölésekből nem profilozunk, nem ajánlunk, és a felhasználó bármikor törölheti őket. |
| **Költségrobbanás** | Sok AI-magyarázat, magas számla. | Napi 5-ös keret az ingyenes csomagban; az előre megírt magyarázat mindig elsőbbséget kap; havi költségkeret és riasztás az API-fiókon; olcsó modell a magyarázatokhoz. |

---

## 8. Ütemterv és mérőszámok

| Időszak | Mérföldkő |
|---|---|
| 2026. november | Arculat v2, landing oldal, első hírek és előre megírt magyarázatok, kérdőív kiküldése |
| 2026. december 3. | Iskolai beadás és bemutató |
| 2027. január–február | **MVP**: napi hírfolyam, kijelöléses magyarázat (előre megírt), forrás minden hír alatt, mentett kijelölések |
| 2027. március–április | Pilot 2 osztállyal; a kérdőív és a használati adatok kiértékelése |
| 2027. május–június | AI-magyarázat forrással (napi 5 ingyenes); Prémium és heti „Mit hagytál ki?” indítása |
| 2027. szeptember | Iskolai licenc az új tanévre; tanári felület; heti kvíz |
| 2027. ősz – **v2** | **Tényellenőrző**: a felhasználó kijelöl egy állítást, az app hivatalos forrásokkal veti össze |

**Mérőszámok (KPI):**

| Mérőszám | Cél a pilot végére _(célérték: becslés)_ |
|---|---|
| Heti aktív felhasználó (WAU) | 100 |
| 7. napi visszatérés (D7 retention) | 30% |
| Olvasók, akik hetente legalább 1 magyarázatot megnyitnak | 50% |
| Kijelölések, amelyeket előre megírt magyarázat fed le | 70% |
| „Segített?” – igen válaszok a magyarázatok alatt | 80% |
| Forrással ellátott AI-magyarázatok aránya | 100% |
| Napi hírek megjelenése | hétköznap 8 óráig |
| Hibabejelentés javítási ideje | 48 óra alatt |
| Prémium konverzió (indulás után) | 4% |

---

## 9. Források

Minden forrást 2026. november 30-án ellenőriztünk.

1. Európai Parlament – Eurobarometer Youth Survey 2024, sajtóközlemény (2025. 02. 17.): https://www.europarl.europa.eu/news/en/press-room/20250210IPR26795/ ; teljes eredmények: https://europa.eu/eurobarometer/surveys/detail/3392
2. Reuters Institute – Digital News Report 2026, Hungary (2026. 06. 16.): https://reutersinstitute.politics.ox.ac.uk/digital-news-report/2026/hungary
3. Az EU Tanácsa – Minősített többség: https://www.consilium.europa.eu/hu/council-eu/how-does-the-council-vote/qualified-majority/
4. Google Hírek (magyar kiadás): https://news.google.com/home?hl=hu&gl=HU&ceid=HU:hu ; Full Coverage: https://blog.google/products-and-platforms/products/news/new-google-news-ai-meets-human-intelligence/
5. Ground News – előfizetés: https://ground.news/subscribe
6. Particle – App Store: https://apps.apple.com/us/app/particle-personalized-news/id6683283775
7. Telex – Google Play: https://play.google.com/store/apps/details?id=hu.app.telex
8. Wikipédia lapelőnézet (Page Previews): https://www.mediawiki.org/wiki/Page_Previews
9. Microsoft Edge – Olvasó mód, „Explain”: https://support.microsoft.com/en-us/edge/use-immersive-reader-in-microsoft-edge ; Gemini in Chrome: https://support.google.com/chrome/answer/16283624
10. v1-ben vizsgált oldalak: https://www.allsides.com/about ; https://www.kialo-edu.com/ ; https://www.vokskabin.hu/ ; https://youth.europa.eu/home_hu
11. Anthropic – Claude API árak: https://platform.claude.com/docs/en/about-claude/pricing
12. Tárhely: https://supabase.com/pricing ; https://vercel.com/pricing ; https://vercel.com/legal/terms ; https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
13. Egyéb árak: Stripe https://stripe.com/en-hu/pricing ; Rackhost https://www.rackhost.hu/domain ; Balaton Nyomda https://balatonnyomda.hu/termekek/plakat ; MNB-árfolyam https://www.mnb.hu/arfolyamok
14. GDPR 8. cikk: https://eur-lex.europa.eu/eli/reg/2016/679/oj ; White & Case – GDPR Guide to National Implementation: Hungary: https://www.whitecase.com/insight-our-thinking/gdpr-guide-national-implementation-hungary
15. Betűtípusok: Schibsted Grotesk – https://github.com/schibsted/schibsted-grotesk ; Newsreader – https://github.com/productiontype/Newsreader (mindkettő SIL Open Font License 1.1)
