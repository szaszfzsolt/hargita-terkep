# Webes térkép (W)

A projekt saját térképe: https://szaszfzsolt.github.io/hargita-terkep/terkep.html · forrás: `web/terkep.html`

## Felépítés
- **Motor:** MapLibre GL JS 5.24.1 a `web/lib/maplibre/`-ben (nem CDN-ről, hogy iskolai hálón és pendrive-ról is menjen).
- **Adatok:** `web/adat/*.geojson` → `python3 szkriptek/web/adat_js.py` → `web/adat/adat.js` (határok, nevek) és `betuk.js` (Noto Sans glyph-ek base64-ben, saját `betu://` protokollal). A `<script src>` file://-ról is működik, a fetch nem.
- **Határok:** `adatok/kesz/hatarok/hargita_kozsegek.geojson`, mapshaper `-simplify 12% keep-shapes`; megye = dissolve; belső határok = innerlines.
- **Nevek:** `adatok/kesz/telepulesek/hargita_falvak.csv` (264). A falvak `kozseg_hu` mezője 4 esetben más, mint a határfájlé (Oklánd → Homoródoklánd, Tusnád → Csíktusnád, Karcfalva → Csíkkarcfalva, Galambfalva / Nagygalambfalva → Galambfalva); a web/adat-ban javítva.
- **Rétegek:** EOX S2 cloudless (évenként külön réteg), Esri World Imagery, OpenTopoMap, AWS Terrain Tiles (terrarium) → `color-relief` (magassági színek 300–2100 m), `hillshade`, 3D `terrain`.
- **Ismert gyengeség:** Balánbánya (1,4 km²) és Tusnádfürdő (1,9 km²) határa a geoBoundaries-ben gyanúsan kicsi; a községkártya ezt kiírja.

## 3D (v1.1, 2026-11-30 este)
- Csúszka a magasság nagyítására (×1 valódi – ×4, alapból ×2), a térképen felirat jelzi, hogy túlozva van. Valódi arányban a hegyek laposnak tűnnek: ez maga is tanulság.
- „Honnan süt a Nap” csúszka: a domborzatárnyék iránya (alapból északnyugat, a térképészeti szokás; délkeletről világítva a völgyek dombnak látszhatnak – domborzati inverzió).
- Árnyékok a műholdképen is (`hillshade-method: combined`, a lejtővel erősödik), égbolt és pára a látóhatáron (`setSky`), legfeljebb 85°-os dőlés.
- Körrepülés gomb (lassú forgás, egy érintés megállítja), látnivalók gombjai: Szent Anna-tó és Mohos, Madarasi-Hargita, Gyilkos-tó, Gyergyói- és Csíki-medence, az egész megye.
- A domborzati modell (Mapzen Joerd, nálunk kb. 30 m-es SRTM) ennél élesebbet nem ad; a T06-hoz a Copernicus DEM-ből saját csempe lehetne.

## Fogyó hó téma (v1.2, 2026-11-30 este)
- Panel → **Téma: ❄ Fogyó hó**. Mit mutasson: változás / 2002–2011 / 2016–2025; hogyan: községenként (kitöltött községek) vagy részletesen (500 m-es képpontok).
- Adat: `python3 szkriptek/web/ho_adat.py` a kész T04-oldalból (`web/hargita-fogyo-ho.html`) készíti a `web/adat/ho.js`-t (620 KB, csak a téma választásakor töltődik be). A községek román név alapján párosítva (6 eltérő magyar névalak volt, pl. Gyergyóditró ↔ Ditró, Galambod ↔ Galambfalva). A T04-képek lon/lat-ban lineárisak (6 állomásból: eltérés < 0,0001), ezeket soronként Mercatorra vetítjük. **Ha a T04 frissül, ezt a szkriptet újra kell futtatni.**
- Községre kattintva a kártyán: két időszak átlaga, változás, 24 tél oszlopdiagramja, trend és szignifikancia.

## Nyomtatható községlap (v1.2)
- A községkártyán „🖨 Nyomtatható községlap (A4)”: egy rejtett, 760×598-as (×2 felbontású) második térkép rajzolja meg a községet, ebből kép lesz; mellé északjel, lépték (és kb. méretarány), jelmagyarázat, adatok, a falvak táblázata (népességgel), forrásmegjelölés és link. Ha a Fogyó hó téma be van kapcsolva, a hó-számok és a grafikon is rákerül; különben „Megfigyelések” sorok a diákoknak.
- Nyomtatás: a böngésző nyomtatás ablaka (A4, álló, „Háttérgrafika” be) → papír vagy PDF. A környék nyomtatásban világos (kevesebb tinta). 9-nél több falunál sűrűbb táblázat, a térkép rugalmasan kisebb (min. 95 mm), így Siménfalva (14 falu) is elfér egy lapon.


## Nyomtatható községlap, 2. változat (2026-12-03)
- Egy A4-es oldal: térkép (188×108 mm; a rejtett térkép 760×437 px), adatsor (terület, népesség 2021 és változás 2011 óta, népsűrűség), falvak táblázata (2021 és 2011–21 változás, ⚠ átsorolásgyanú), alatta három hasáb:
  - **A népesség alakulása 1850–2021:** oszlopok a valódi évszámnál; felirat az első évnél, 1910-nél, a csúcsnál, a legkisebbnél és 2021-nél, ha elfér. Adat: `web/adat/nepmult.js` (Varga E. Árpád 1850–2002, a műhely `adatok/demografia/hargita/varga_1850_2002/hretn02.pdf`-jéből; `python3 szkriptek/web/nepmult_adat.py <muhely>`) + 2011, 2021 a `nepesseg.js`-ből. Ahol a mai község = Varga egysége, az „Összesen” sor; a 2002 után kivált 25 községnél a mai falvak összege (csak ha a falvak ≥97%-a szerepel). Hiányzó évek: Balánbánya, Csíkszentlélek 1900–1941; Székelykeresztúr 1956; Tusnádfürdő 1920, 1930.
  - **Felekezetek 2021** kördiagramon, mellette 1910 (Varga, `hrfel02.pdf`); <2% → „egyéb”, „nem válaszolt” külön szürke.
  - **Téma-hasáb:** a bekapcsolt téma jelmagyarázata és a község kártyája (a képernyőn lévő elemek klónja, `LAP_TEMA`); ha nem fér ki, előbb a magyarázó szöveg, aztán a lista vége, végül a hátsó részek maradnak le, megjegyzéssel. Téma nélkül: Megfigyelések vonalak. Alul QR-kód a község oldalára (`web/lib/qrcode/`, qrcode-generator, MIT).
- Javítva: a lap a 2011-es számokat mutatta; a Népesség- és Iskola-téma színezése (feature-state) és a futás közben rajzolt ikonok nem kerültek a nyomtatott térképre.

## Mérés és domborzati metszet (v1.3, 2026-12-01)
- Panel → Eszközök → „📏 Mérés és domborzati metszet”: kattintott pontok → törött vonal, élő távolság; Kész (vagy dupla kattintás / Enter) után metszet a vonal mentén.
- Magasság: ugyanazokból az AWS terrarium-csempékből, a böngészőben dekódolva (z13 4 km alatt, z12 15 km alatt, különben z11), 40–400 mintapont.
- A metszeten: hossz, legmagasabb/legalacsonyabb pont, összes emelkedés és ereszkedés, legmeredekebb szakasz (%), és hogy a rajz hányszorosan túloz függőlegesen. Egérrel/ujjal végighúzva a térképen is mutatja a pontot. Esc = mégse, Backspace = utolsó pont vissza.

## Erdőkivágás és hőkép/inverzió (v1.4, 2026-12-01 este)
- Adatút: `szkriptek/earth-engine/W01_webes_export.js` (Zsolt futtatja) → Drive „hargita_web” → letöltve → `python3 szkriptek/web/retegek_csempe.py <mappa>` (kb. 8 perc) → `web/retegek/` (2486 csempe, 38 MB) + `retegek.js` (leírás + csempelista, `retegek_index.py`) → `python3 szkriptek/web/vagas_stat.py <mappa>` → `web/retegek/vagas_stat.js` (községenként, évenként ha).
- **Vágások:** színes csempék z8–13, minden évnek egyedi színe; a böngésző a kattintott képpont színéből olvassa vissza az évet. Kis nagyításon a „max” (legújabb vágás) marad meg, hogy a foltok ne tűnjenek el. Két forrás: Sentinel-2 (2019–2025, T02 szabályai) és Hansen (2001–2024). Községkártyán évenkénti oszlopdiagram, összesen ha és a község területének %-a.
- Ellenőrzés: egy 2020-as S2-folt (Csíkszentdomokos, 25,797° K / 46,689° É) Hansenben is 2020 → a 2020-as kiugrás (megyei 3317 ha S2, 3622 ha Hansen) egybevág a 2020-as széldöntéssel.
- **Hőképek:** „terrarium” kódolású csempék (°C, mint a domborzat), MapLibre `color-relief`-fel színezve; a skála a böngészőben állítható (saját p1–p99 vagy közös: tél −18…+10, nyár 20…46 °C). Nincs adat = −9999 (átlátszó). 7 Landsat-nap (z7–11) + 2 MODIS-átlag (z6–9). A Landsat-export a maszkolt képpontokat 0-ként írta ki, ezért a pontosan 0,0 °C is „nincs adat”.
- Kattintás téma közben: érték a pontban (év / °C) + „→ község kiválasztása” gomb. A domborzati metszet hőkép-témánál a hőmérsékletet is rajzolja (jobb tengely, kék vonal).
- `ret://` protokoll: üres csempét nem kér le (nincs 404). Pendrive-ról (file://) ez a két téma nem működik, a térkép ezt kiírja.

## Földrajzi nevek és idegenvezető a körrepüléshez (v1.5, 2026-12-01 este)
- Réteg: „Hegyek, folyók, tavak, látnivalók” (3D-ben és körrepüléskor magától bekapcsol). Adat: `python3 szkriptek/web/foldrajzi_nevek.py <muhely>/adatok/gis` → `web/adat/foldrajz.js` (100 KB): 479 csúcs (OSM, magyar névvel, ahol van; 1500 m felett megyei nézetben is), 16 folyó (OSM-szakaszok magyar név szerint összefűzve, ≥10 km a megyében), 7 tó, 15 válogatott természeti látnivaló rövid leírással.
- Látnivalók koordinátái: Wikipédia, OSM, turisztikai oldalak. Közelítő hely: Lucs-tőzegláp, Az Olt forrása (a Kovácspéter-hágó mellett), Borszéki travertínó, Tusnádi-szoros, Békási-szoros. A Vargyas-szoros kimaradt, mert a helyét nem tudtam biztosan megadni.
- **Idegenvezető:** körrepülés közben kb. másodpercenként megnézi, mi van a kép közepén a látóhatár felé (a kép felső 62%-a, középső 44%-a), és a legérdekesebbet kiírja egy kártyára: „Előtted, kelet felé · kb. 25 km-re · ⭐ Lucs-tőzegláp – …”. Elsőbbség: látnivaló > tó > magas csúcs; az utolsó 7-et nem ismétli. A megnevezett helyet sárga gyűrű jelöli.
- Kattintás egy csúcsra, folyóra, tóra vagy látnivalóra: felugró ablak (magasság, román név, leírás).
- Javítandó: OSM-ben hiányzik a Homoród (patakként van jelölve); a „Saca Mare” OSM-ben „Nagy-Mező-havas”, a tankönyv szerint Mezőhavas – Zsolt nézze át a fontosabb neveket.

## Utak és útjavítások (v1.6, 2026-12-02 este)
- Panel → **Téma: 🛣 Utak, útjavítások**. Az országos (DN, piros) és megyei (DJ, sárga) utak a megyében, útszám-feliratokkal (a DN mindig, a DJ 8,6-os nagyítástól; pontként lerakva kb. 12 km-enként, mert a kanyargós vonal mentén a felirat nem fért el). Kapcsoló: „Útszámok a térképen”.
- A kiemelt szakaszok a felújítások: zöld = kész, narancs = munka folyik, kék szaggatott = tervezés, közbeszerzés, szürke = másfél éve nincs róla hír (valószínűleg kész, de nem tudjuk); pont = híd, áteresz, vasúti átjáró.
- Évválasztó (Ma, 2020–2026) és „Lejátszás évről évre”: az adott év végi állapot; élénken az, amiről abban az évben hír vagy hirdetmény jelent meg, halványan a korábbiak. Lista a panelen; kattintásra odarepül, és a felugró ablakban az idővonal (dátum, mi történt, link a forrásra), a szerződéses érték (TED, ÁFA nélkül), a km-szelvény.
- Útra kattintva: útszám, kategória, hossz a megyében, és az ismert munkák rajta (vagy hogy nincs).
- Adat (v1.7 óta a Közlekedés rétegben, lásd lent): `python3 szkriptek/web/kozlekedes_adat.py <muhely>` → `web/adat/kozlekedes.js` ( csak a téma választásakor töltődik be; pendrive-ról is megy). Bemenet a műhelyben: `adatok/infrastruktura/hargita/utjavitasok.json` (**kézzel összeállított** 19 munka, eseményenként forrással), az OSM-utak és a TED-, ill. megyei táblák (linkek, értékek). Szakasz megadása: két település között (útvonalkeresés az út mentén), egész út, km-szelvény egy kiinduló településtől (közelítő), vagy pont. Az OSM-ben megszakadó utakat a szkript 500 m-en belül összeköti.
- **Korlátok:** csak a nagyobb, nyilvános munkák (TED és a megyei tanács hírei); a kátyúzás, kisebb javítások (SEAP) hiányoznak. A DJ134C nincs meg az OSM-útrétegben (ott csak két falu jelzi). A km-szelvényes szakaszok (DJ127, DJ123E, DN13A átereszek) helye közelítő, a DJ136B és a DJ138 nyári javításainál az egész út ki van emelve: ezt a felugró ablak jelzi.
- Ellenőrzés: html-ellenőrző 4 méretben, minden gomb: 0 JS-hiba; célzott próba (téma be/ki, évek, lejátszás, lista, útra és szakaszra kattintás) asztali és telefonos méretben: 0 hiba.

## Közlekedés réteg (v1.7, 2026-12-02 este)
- Az „Utak, útjavítások” téma helyett **🚦 Közlekedés**: egy témában a közutak (útszámok, útjavítások), a vasút és a repülőterek, három kapcsolóval (🛣 / 🚆 / ✈). Az évválasztó és a lejátszás mindháromra vonatkozik.
- **Vasút:** üzemelő vonalak fekete-fehér „vasúti” jellel, a megszűnt vagy használaton kívüliek szürke szaggatottal (OSM). 42 állomás és megálló (fehér kör, nagyobb = állomás), magyar névvel (OSM `name:hu`, különben a településlistából; Sugó, Székelyudvarhely-Dél, Salamás-Runk kézzel), kattintásra a CFR tartós állomáskorlátja.
- **Pályamunkák** (lila): a CFR hálózati dokumentumának (2024–2027) hargitai sorai, szakaszonként összevonva (7 szakasz, 25 időszak), a két állomás között az OSM-vágányon kirajzolva; a megyén kívüli végpontok (Brassó, Héjjasfalva, Gödemesterháza, Gyimes) közelítő helyéről a vonal a megyehatárig tart. „Ma” nézetben lila = most folyik, szaggatott = tervezett; évnézetben az abban az évben futó munkák. A Palánka–Gyimes szakasz kimarad (a megyébe nem nyúlik be). Az időszakok leírása magyarul, a román eredeti az adatban (`ro`).
- **Repülőterek:** a 7 hargitai kisrepülőtér (és viszonyításnak Brassó, Marosvásárhely) kék repülős jellel, név 9,5-ös nagyítástól (Gyergyóremete mindig). Adat: a műhely `repuloterek/` mappája (OurAirports).
- Kattintási sorrend a témában: repülőtér, állomás (ezek a településnév előtt), pályamunka, útjavítás, útszakasz, vasútvonal. Javítva: a felugró ablak bezárult, ha nyitott ablak mellett egy újabb pontra kattintottunk (closeOnClick).
- Adat: `python3 szkriptek/web/kozlekedes_adat.py <muhely>` → `web/adat/kozlekedes.js` (306 KB; a korábbi `utak_adat.py` / `utak.js` helyett).
- Ellenőrzés: html-ellenőrző 4 méretben, minden gomb: 0 JS-hiba; célzott próba (repülőtér, állomás, pályamunka, kapcsolók, évek) asztali és telefonos méretben: 0 hiba.

## Népesség téma (v1.8, 2026-12-02 éjjel)
- Panel → **Téma: 👥 Népesség**, nyolc nézet:
  1. **Falvak 2011 → 2021:** falupontok (méret = lakosság 2021-ben, szín = változás %). Sárga keret: ±50% feletti változás, ami közigazgatási átsorolás is lehet (Zsögödfürdő −90%, Moglán +188%, Lunkány, Eszenyő, Csíkszentlélek +78%). 251 falu párosítva; Hosszúaszó, Csengellér, Kisbükk, Martonka, Szászveres külön nem szerepel a népszámlálási táblában.
  2. **Láthatatlan elvándorlás:** (állandó lakcímes népesség 2022. jan. 1., TEMPO POP107D − lakónépesség 2021) / lakcímesek. Megye: 326 866 − 291 950 ≈ 35 ezer fő (10,7%).
  3. **Üres lakások** (7.12): a megyében 28%.
  4. **Miből élnek?** (5.29, 5.30): mezőgazdaság / ipar és építőipar / szolgáltatás aránya a foglalkoztatottak közt, és a foglalkoztatottak aránya a teljes népességben.
  5. **Felekezetek** (2.4.2, 2011: Tab13): a legnagyobb felekezet, a szín erőssége = többség; a kártyán 2011-es összevetés.
  6. **Honnan jöttek?** (1.6.2): más megyében vagy külföldön születettek aránya.
  7. **Lakásméret:** lakószoba-terület / lakos (m²).
  8. **Elérhetőség és fogyás:** falupontok az utakkal és a vasúttal, és sávdiagram: a falvak együttes változása a várostól, a DN-úttól és a vasúti megállótól mért légvonalbeli távolság szerint (214 falu: városok, 50 fő alattiak és a sárga keretesek nélkül). **Eredmény: nincs egyértelmű összefüggés** (3–5% fogyás szinte minden sávban; a 20 km-nél távolabbi 21 falu épp nem fogyott). Ezt a panel így is írja: jó vitatéma.
- Községre kattintva a kártyán minden mutató egyben; falupontra kattintva 2011, 2021, változás és a távolságok.
- Adat: `python3 szkriptek/web/nepesseg_adat.py <muhely>` → `web/adat/nepesseg.js` (118 KB). A `*` (titkosított kis szám) 0-nak számít. A szkript a `kozlekedes.js`-t is olvassa (távolságokhoz), ezért előbb az fusson.
- Ellenőrzés: összegek: 2021: 291 950, 2011: 310 867 (= megyei végösszeg); html-ellenőrző 4 méretben, 0 hiba; célzott próba mind a 8 nézettel, falu- és községkattintással, témaváltással: 0 hiba.

## Lebegő feliratok és képek a látnivalókhoz (v1.6, 2026-12-02)
- Ha a térkép meg van döntve (több mint 22°), a látnivalók neve a levegőben lebeg, egy vonal mutatja a pontos helyet. A távolabbiak (fent) kisebbek, rövidebb vonallal. Ütközéskor a kiemelt, a képes, majd a közelebbi marad. A körrepülés éppen megnevezett helye sárgán kiemelve. 2D-ben a régi csillagos felirat látszik.
- Kép: a `KEPEK` szótár a terkep.html-ben (src, szerző, licenc, Commons-link) + a fájl a `web/kepek/latnivalok/` mappában. A kép a felugró ablakban, a lebegő feliratban (kis kerek) és az idegenvezető kártyáján is megjelenik. Próba: egyetlen kép (Szent Anna-tó), Zsolt dönti el, megéri-e.

## Iskolahálózat (v1.9, 2026-12-03 éjjel)
- Panel → **Téma: 🏫 Iskolahálózat**, nézetek: **📈 Diáklétszám** (községenkénti változás %-ban egy választott kezdőévtől 2025-ig, szintenként: összesen, bölcsőde, óvoda, elemi, felső tagozat, líceum, szakiskola, posztliceális, egyetem; alatta a megyei idősor 1992–2025), **Intézmények** (szintenként ki-be kapcsolható: bölcsőde, óvoda, elemi, általános iskola, líceum/kollégium, posztliceális, speciális, egyetem), **Rangsor: érettségi** (2014–2026, saját rangsor a minisztérium jelöltenkénti adataiból, minden líceum, sorrend átlag vagy átmenési arány szerint, évválasztó), **Rangsor: képességvizsga** (2015–2026, 2017 nélkül, minden általános iskola, legalább 3 vizsgázó; az 5 fölötti jegyek aránya is). A rangsorlistára kattintva odarepül, és megnyílik az iskola lapja.
- Iskolára kattintva: magyar és hivatalos román név, szint, önálló intézmény vagy tagintézmény (és melyiké), cím, évenkénti érettségi (átlag, átmenési arány, vizsgázók, megyei hely, felvételi átlag), felvételi szakonként, évenkénti képességvizsga (átlag, román, matek, anyanyelv, 5 fölötti arány, vizsgázók, megyei hely), BacPlus-link. Községkártyán: az intézmények szintenként és listában.
- **Adatok** (`python3 szkriptek/web/iskolak_adat.py <muhely>` → `web/adat/iskolak.js`, 185 KB, csak a téma választásakor töltődik be):
  - Az egységek listája: a Hargita Megyei Katasztrófavédelmi Bizottság 19/2021-es határozatának melléklete (a tanfelügyelőség adatai): 423 egység, 130 önálló + 293 tagintézmény, SIIIR-kóddal. **2021-es állapot**, a 2025-ös összevonások nincsenek benne.
  - Vizsgaeredmények: Oktatási Minisztérium, jelöltenkénti érettségi- és képességvizsga-adatok (data.gov.ro), a műhelyben iskolánként összesítve (`adatok/iskolak/hargita/datagov/hargita_vizsgak_iskolankent.csv`); átlag = a megjelent vizsgázók átlaga, átmenési arány = átment / megjelent.
  - Felvételi átlag, cím, pontos hely: BacPlus (110 hargitai iskola; 106 párosítva a listához, 4 új vagy átnevezett külön pontként).
  - Hely: BacPlus vagy OpenStreetMap (névegyezés, ill. a falu egyetlen azonos jellegű épülete) → 200 egység pontos vagy valószínű helyen; a többi (főleg óvodák, elemi iskolák) **közelítő**: a falu pontja köré rakva, szürke kerettel.
  - Bölcsőde (2026-12-03 délután bővítve): 15 kézzel gyűjtött hely + 1 OSM. 7 régóta működő (Csíkszereda, Gyergyószentmiklós, Székelyudvarhely, Székelykeresztúr, Gyergyóremete, Madéfalva, Balánbánya), az új állami programból (Sfânta Ana / PNRR / CNI) Csíkbánkfalva (működik), Korond, Siménfalva, Parajd, Székelyszentlélek (átadva, de 2026 őszén még nem indult: hiányoztak a jóváhagyott állások), Csíkszentsimon, Kápolnásfalu, Székelykeresztúr új (épül). Halvány pont = nem működő vagy épülő. Létszám: INS TEMPO „Copii inscrisi in crese”, községenként. Forrás: Hargita Népe bölcsőde-címke, Székelyhon, Origo, economedia. Nincs a térképen, mert bizonytalan: Szentegyháza (PNRR-szerződés 2022, 40 hely, állapot ismeretlen), Székelyudvarhely új „Sfânta Ana”-bölcsődéje (jóváhagyva), a székelyudvarhelyi Cserehát 75 gyerekes napközije. Helyük közelítő (a falu pontja mellett). Egyetemek kézzel: Sapientia Csíkszereda (676 hallgató, 2025/26), BBTE Gyergyószentmiklós és Székelyudvarhely (létszám nincs).
  - Magyar nevek: OSM `name:hu`, ahol van; különben a román névből képezve („Jósika Miklós Általános Iskola”) – Zsolt nézze át a fontosabbakat.
- **Iskolánkénti hivatalos létszám (2026-12-03 délután):** Oktatási Minisztérium, SIIIR „Elevi înmatriculați” 2015/16–2025/26 (data.gov.ro, Zsolt Chrome-jából letöltve, mert a GitHub-gépről nem érhető el). Mind a 423 egység SIIIR-kóddal párosítva; a felugró ablakban oszlopdiagram és változás, önálló intézménynél a tagintézményekkel együtt is; Intézmények nézetben a pont mérete a 2025/26-os létszám. A 2020/21-es évből csak intézményszintű adat van. Fájl: műhely `adatok/iskolak/hargita/datagov/hargita_elevi_inmatriculati_2015-2025.csv`.
- **Ami még hiányzott (korábban):** iskolánkénti hivatalos tanulólétszám (SIIIR) és a data.gov.ro évenkénti hálózati listái: a román állami oktatási oldalak a GitHub-gépről nem érhetők el. Létszám helyett az iskolák mellett a vizsgázók és a végzős nyolcadikosok száma látszik évenként. Romániai gépről pótolható: a műhelyben `python eszkozok/iskolak/letolt_iskolak.py datagov`.
- Létszám: INS TEMPO SCL103D (beíratottak szintenként, a tanintézmény helye szerinti községben, 1992–2025), a műhely `tempo/` mappájából; a községkártyán idősor. A 2002–2004-ben önállóvá vált 9 községnek korábbról nincs adata; 2012-ben az előkészítő osztály átkerült az óvodából az elemibe (ugrás). A TEMPO-szerver lassú: a letöltés `tempo_letszam` forrásként, 2500 cellás darabokban ment át (a nagyobb lekérdezések időtúllépéssel üresen jöttek vissza).
- Ellenőrzés: html-ellenőrző 2 méretben (csak a tesztkörnyezetben elérhetetlen csempék hibája); célzott próba asztali és telefonos méretben (téma be, szintszűrő, érettségi- és képességvizsga-rangsor, évváltás, sorrendváltás, listakattintás, témaváltás): 0 JS-hiba.

## Védett területek (v2.0, 2026-12-03)
- Panel → **Téma: 🌿 Védett területek**. Három kapcsoló: Natura 2000 élőhelyvédelmi (ROSCI, zöld), madárvédelmi (ROSPA, kék sraffozás), hazai védettség (nemzeti park, rezervátum, természeti emlék, narancs; a 3 km² alattiak pöttyel is). Megyei arányok, rövid magyarázat, csoportosított lista (rárepül, kiemeli).
- **Kattintás a térképre:** kiírja, hányféle védettség érvényes ott egyszerre (a kisebbtől a nagyobbig), vagy hogy ott nincs védett terület. Községkártya: a község hány %-a Natura 2000, és melyik területek érintik. Idegenvezető: ha a téma be van kapcsolva, a kártyán a megnevezett hely védettsége is megjelenik.
- **Számok (a feldolgozó szkript szerint):** a megye 6637 km²-éből 2235 km² (33,7%) Natura 2000 (élőhelyvédelmi 1045, madárvédelmi 1646 km², sok átfedéssel); hazai védettség 76 km² (1,1%), és szinte mind Natura 2000-en belül van. 67 terület: 21 élőhelyvédelmi, 7 madárvédelmi, 2 nemzeti park (Kelemen-havasok, Békás-szoros–Nagy-Hagymás), 37 rezervátum és természeti emlék.
- **Adat:** `szkriptek/earth-engine/W02_vedett_teruletek_export.js` (WDPA, „WCMC/WDPA/current/polygons”, a megyét érintő területek, vágatlanul) → Drive „hargita_web” → `python3 szkriptek/web/vedett_adat.py W02_vedett_teruletek.geojson` → `web/adat/vedett.js` (418 KB, csak a téma választásakor töltődik be). Kb. 35 m-re egyszerűsítve, területek Stereo70-ben számolva. Kimaradnak a megyehatár mentén csak 1 km²-nél kisebb szélükkel belógó területek (Segesvár–Nagy-Küküllő, Bodoki-hegység, Csalhó, Csomád–Bálványos), ezek rajzolási pontatlanságok.
- **Mit véd? (2026-12-03 délután):** a felugró ablakban táj- és földtani leírás, „Amit véd” kiemelések (legfeljebb 5, csoportonként 2: pl. 🐻 barnamedve, 🌸 szibériai hamuvirág, 🦇 denevérek (8 faj)), és lenyitható teljes lista (fajok csoportonként magyar és tudományos névvel, élőhelytípusok). Rezervátumoknál a típus (földtani, növénytani, barlang, vegyes, madár, erdészeti) és egy mondat. Az idegenvezető kártyáján is megjelenik 3 kiemelt védett faj. Adat: `szkriptek/web/vedett_ertekek.py`, forrás: Hargita megye PATJ (2023) SF7 környezeti fejezete (a Natura 2000-adatlapok fajai és élőhelyei; a rezervátumok típusa az 5. táblázatból), kiegészítve a visitharghita.com leírásaival. A hazai rezervátumok többségéről a PATJ csak a típust adja, ezeknél a leírás rövid. Javítva: a Csiga-domb Korondon, a Sólyomkő Tusnádfürdőnél van. Kód hozzáadva: ROSCI0327 Nemere–Lapos, ROSCI0383 Nagy-Küküllő-szakasz, ROSCI0439 Valea Chiuruților, ROSPA0169 Honcsok. **Zsolt nézze át** a magyar fajneveket (főleg a rovarok és halak) és a rezervátumok egymondatos leírásait.
- A WDPA-ban sok hazai rezervátum besorolása „rezervátum/természeti emlék, tisztázás alatt”; ezeket rezervátumként mutatjuk.
- **Zsolt nézze át:** a magyar neveket (főleg Ördög-tó = Lacul Dracului, Kászonaltízi tőzegláp, Homoródszentpáli madárpihenő, Kerek-szék, Csiga-domb, Sólyomkő, Súgó-barlang, Fiatfalvi sárvulkánok, Borsáros- és Büdös-láp, Nyírkert-, Nádas-, Benes-láp) és a Natura 2000-területek egymondatos leírásait. Román néven maradt például: Mlaștina după Luncă, Tinovul de la Dealul Albinelor, Tinovul de la Fântâna Brazilor, Valea Chiuruților, Seaca, Pietrele Roșii, Mlaștina cea Mare, Csemo–Vrabia, Dumbrava Harghitei, Valea de Mijloc, Avenul Licaș, Lacul Rat, Pârâul Dobreanului. Kód nélkül: Nemere–Lapos, Valea Chiuruților, a Honcsok madárvédelmi része, a Nagy-Küküllő-szakasz, a Kis-Küküllő menti dombok (Bikes).
- Ötletek a folytatáshoz: tőzeglápok külön rétege, erdőborítás-változás a védett területeken belül és kívül (a meglévő vágás-adattal összevetve), fényszennyezés, vízválasztók, nagyragadozó-folyosók, fajonkénti képek a Commonsból.
- Ellenőrzés: html-ellenőrző 4 méretben, minden gomb: 0 JS-hiba (csak a tesztkörnyezetben elérhetetlen csempék); célzott próba (téma, kapcsolók, kattintás, lista, községkártya, témaváltás): 0 hiba.

## Következő lépések (javaslat)
1. Élő ellenőrzés okostáblán és telefonon (Zsolt).
2. Témarétegek beköltöztetése: T04 havas napok (községenként színezve), T02 vágások (EE-exportból PMTiles/PNG), T03 inverzió (MODIS éjszakai átlag).
3. Saját 2025-ös Sentinel-2 mozaik (T01) exportja csempékké, előtte–utána csúszka (követelmény „szeretnénk”).
4. Nyomtatható A4-es községlap, falu szintű nézet (Voronoi), T06 kiemelt 3D helyek (Csomád, Szent Anna-tó) könyvjelzőként.

---
**Kapcsolódó:** [[00 Projektnaplo|Projektnapló]] · [[Temak attekintese|Témák áttekintése]] · [[01 Kovetelmenyek|Követelmények]] · [[Otletek a meglevo adatokbol|Ötletek a meglévő adatokból]] · [[Uj adatforrasok|Új adatforrások]] · [[03 Buktatok es tanulsagok|Buktatók és tanulságok]]
