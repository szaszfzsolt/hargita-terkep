# Projektnapló

> Minden munkamenet végén ide kerül: mit csináltunk, mi lett az eredmény, mi a következő lépés.
> Új beszélgetésben Claude-nak elég ezt a fájlt megmutatni, és onnan folytatja.

## Jegyzetek

- **Alap:** [[01 Kovetelmenyek|Követelmények]] · [[02 Adatforrasok|Adatforrások]] · [[03 Buktatok es tanulsagok|Buktatók és tanulságok]]
- **Webes térkép:** [[Webes terkep|Webes térkép]] · [[E01 Parajd|E01 Parajd-esettanulmány]] · [[Otletek a meglevo adatokbol|Ötletek a meglévő adatokból]] · [[Uj adatforrasok|Új adatforrások]]
- **Témák:** [[Temak attekintese|Témák áttekintése]] → [[T01 Felhomentes mozaik|T01]] alaptérkép · [[T02 Erdovaltozas|T02]] erdőváltozás · [[T03 Homersekleti inverzio|T03]] hőmérsékleti inverzió · [[T04 Hoboritottsag|T04]] fogyó hó · [[T07 Arviz|T07]] árvíz
- **Útmutatók:** [[U01 Regisztraciok es telepites|U01 Telepítés]] · [[U02 Earth Engine szkript futtatasa|U02 EE-szkript]]

## Jelenlegi állapot (2026-12-08)

- **Kész, közzétett Earth Engine-appok:** T01 alaptérkép (v3), T02 erdőváltozás (v2.5), T03 hőmérsékleti inverzió (v1, 2026-11-07) – linkek a [README](../README.md)-ben.
- **Saját webes térkép (GitHub Pages, `web/terkep.html` + `web/nepesseg.html`): v2.2.** Témák: fogyó hó, erdőkivágás, hőkép/inverzió, földrajzi nevek és látnivalók, közlekedés, népesség, iskolahálózat, védett területek; 3D, mérés, metszet, nyomtatható községlap (v2). Részletek: [[Webes terkep|Webes térkép]].
- **Önálló weboldal:** T04 fogyó hó ([[T04 Hoboritottsag|T04]]), kezdőlap https://szaszfzsolt.github.io/hargita-terkep/
- **Lezárva app nélkül:** T07 árvíz ([[T07 Arviz|T07]]).
- **Earth Engine:** projekt `tidal-velocity-494919-e2`, felhasználó `szaszfzsolt`.
- **Projektmappa a gépen:** `C:\Users\Zsolt\hargita-terkep` (GitHub: szaszfzsolt/hargita-terkep). Munka előtt mindig: GitHub Desktop → Fetch origin → Pull origin.

### ▶ Innen folytatjuk
1. **Népességcsúcs-térkép: kész** (2026-12-08 este). Zsolt nézze meg élesben: `nepesseg.html` → ⛰ Népességcsúcs, főleg az ▶ Évről évre lejátszást.
2. Következő az ötletlistából: **Hó × magasság diagram**, aztán **Hasonló községek** ([[Otletek a meglevo adatokbol|Ötletek a meglévő adatokból]]).
3. Élővilág-maradék: a még név nélküli ritkább fajok (tegzesek, bagolylepkék, Alopia-csigák) magyar neve.

### Nyitott apróságok
- Balánbánya (1,4 km²) és Tusnádfürdő (1,9 km²) területe a forrásadatban gyanúsan kicsi – ellenőrizni.
- 48 bizonytalan magyar településnév (`adatok/kesz/telepulesek/hargita_falvak.csv`).
- T02: Homoródszentlászló és Ábránfalva felirata összeér; vágáspöttyök szűrése közeli nagyításon.
- ANCPI ortofotó felhasználási feltételei.

---

## 2026-11-04 – Indulás

**Megbeszéltük:**
- Mire jók az ingyenes műholdadatok, mekkora a reális felbontás (Sentinel-2: 10 m), mik a buktatók.
- Eszközök: Google Earth Engine (felhős számolás), QGIS (helyi munka), Obsidian (jegyzetek), GitHub (verziózás + közzététel GitHub Pages-en).
- Tárhely: a nyers adatot nem töltjük le, Earth Engine-ben számolunk; helyben 10–20 GB elég, a weben az első változat 200–500 MB körül.
- Igény: községre (pl. Bögöz) kivágható nézet → [[01 Kovetelmenyek]]
- Munkaidő-becslés: első működő változat 1–2 munkamenet, témánként 1–2 munkamenet.

**Elkészült:**
- Projektmappa-váz, jegyzetszerkezet, regisztrációs útmutató.

**Döntések:**
- A jegyzetek a projektmappán belül, Markdownban → Obsidian-tár + GitHub.
- A nyers adatok nem kerülnek gitbe (`.gitignore`).

**Nyitott kérdések:**
- GitHub-repó neve, nyilvános legyen-e (GitHub Pages ingyenesen csak nyilvános repóval megy).
- ANCPI ortofotó felhasználási feltételei.

## 2026-11-04 (este) – Earth Engine és az első műholdkép

**Elkészült:**
- Earth Engine-regisztráció (nem kereskedelmi, oktatási), projekt: `tidal-velocity-494919-e2`.
- Első próba: 2025 nyári Sentinel-2 medián mozaik a megyére – működik.
- Obsidian telepítve, a `jegyzetek` mappa széfként megnyitva.

**Probléma → megoldás:**
- A FAO GAUL megyehatár pontatlan (pl. Székelyderzs, Székelymuzsna kimaradt) → saját pontos határok: geoBoundaries ROU ADM2 (geo-spatial.org/ANCPI alapú), 67 település magyar és román névvel → `adatok/kesz/hatarok/`.
- A kép túl sötét volt (max 3000) → `max: 1500, gamma: 1.3`.

**Nyitott:**
- Balánbánya (1,4 km²) és Tusnádfürdő (1,9 km²) területe a forrásadatban gyanúsan kicsi – ellenőrizni.

**Zárás (22:08):**
- Határok feltöltve Earth Engine-be (`hargita_kozsegek_shp`, `hargita_megye_shp`), a próba szkript fut: 67 település, pontos megyehatár. Mentve: `users/szaszfzsolt/T01_proba/proba_v1`.
- Ismert hibák a próbaképen: szögletes adathiány a megye déli részén (Brassó megye határánál) és halvány csempehatárok → Cloud Score+ felhőszűrővel javítjuk.
- GitHub-repó (`szaszfzsolt/hargita-terkep`) és GitHub Desktop beállítva, a régi mappa: `Dokumentumok\Hargita-terkep-regi`.
- T01 v2 szkript (`users/szaszfzsolt/T01_proba/alapterkep_v2`): Cloud Score+ felhőszűrés – a lyuk és a csempehatárok eltűntek; domborzat; 3 export elindítva a Drive `HargitaTerkep` mappájába.
- Exportok elkészültek a Drive `HargitaTerkep` mappájában: Sentinel-2 10 m (544 MB), színes domborzat 30 m (59 MB), DEM 30 m (28 MB).
- Korlát: ekkora fájlokat Claude nem tud a Drive-ról áthozni → webes csempézés majd QGIS-ben, külön alkalommal.
- Addig: **Earth Engine App** (`T01_app_v1.js`) – községválasztó, 4 réteg (valós, infravörös, NDVI, domborzat), kivágás egy községre, kattintásra település-adatok.
- App közzétéve: https://tidal-velocity-494919-e2.projects.earthengine.app/view/hargita-megye-muholdrol (forrás: `users/szaszfzsolt/T01_proba/app_v1`).
- **Teendő:** az `alapterkep_v2` Earth Engine-szkriptet véletlenül felülírta az app kódja → visszaállítani a `T01_alapterkep_v2.js`-ből.
- Az app inkognitóban is működik, miután a két asset (`hargita_kozsegek_shp`, `hargita_megye_shp`) megosztása „Anyone can read" lett. Teszt: Bögöz, NDVI, kivágás – 64,4 km², 427–890 m.

## 2026-11-05 – Élességteszt
- `T01_elesseg_teszt.js`: 5 mozaikváltozat (A próba, B app, C szűk ablak, D legtisztább napok + C, E legjobb pixel) két összekapcsolt, „függönyös" térképen, Bögöz közelről.
- Cél: kiválasztani a legélesebbet, és azzal frissíteni az appot és az exportot.
- Élességteszt eredménye: **E (legjobb pixel)** a legélesebb (Zsolt). Az A élesebb volt a B-nél → a sok kép mediánja mosta el.
- `T01_app_v2.js`: E-mozaik + „Részletes légifotó (Google)" réteg, kivágás sötétítő maszkkal. `T01_alapterkep_v3.js`: exportok az E-mozaikkal.
- `alapterkep_v2` Earth Engine-szkript visszaállítva.
- App v2 közzétéve és nyilvánosan tesztelve (inkognitó): működik, élesebb kép, Google légifotó réteg.
- **Következő ötlet:** a mozaikot egyszer kiszámolni és assetként elmenteni → az app gyorsabban tölt be (most élőben számol, csempénként jelenik meg).

## 2026-11-05 (este) – Gyorsítás: előre kiszámolt mozaik
- `T01_mozaik_asset_export.js` → asset: `T01_s2_2025_nyar_10m` (5 sáv, uint16, UTM 35N, 10 m).
- `T01_app_v3.js` ezt olvassa be élő számolás helyett. Az assetet nyilvánossá kell tenni (Anyone can read)!
- Mozaik-export 8 perc alatt kész (`T01_s2_2025_nyar_10m`), megosztva; az `app_v1` szkriptben a v3 kód fut.
- App v3 közzétéve, inkognitóban tesztelve: a mozaik asset nyilvánosan olvasható, a kép az előre kiszámolt assetből jön.

## 2026-11-05 (este) – T02 Erdőváltozás indul
- `T02_erdovaltozas_app_v1.js`: két év függönnyel, új vágások (dNBR), Hansen 2001–2024, községi grafikon. Lásd [[T02 Erdovaltozas]].
- T02 első teszt: Hansen-rész jó; Sentinel-becslés kevés (újra kizöldült vágások) → app v2 évről évre hasonlít; ehhez 8 évenkénti mozaik export (`T02_evi_mozaikok_export.js`).
- 2026-11-06 reggel: mind a 8 évenkénti export kész (`T02_s2_nyar_2018…2025`, egyenként 9–26 perc). Következik: megosztás (Anyone can read) + app v2 az `erdo_app_v1` szkriptbe.
- App v2 hiba: `connectedPixelCount` lebegőpontos maszkon nem fut → a maszkot egész típusúvá alakítjuk (`gt(0).toByte()`).
- App v2 a javítással fut az `erdo_app_v1` szkriptben (2026-11-06 06:35). Következik: közzététel Earth Engine Appként, inkognitós teszt.
- App v2 első teszt (Bögöz, 2018→2025): a Sentinel-becslés 2317 ha, több mint a község teljes erdeje (1954 ha) → téves jelzés a kaszált réteken és a szántókon. Javítás (v2.1): erdőmaszk (ESA WorldCover 2020 + Hansen 2000) és tartóssági feltétel (2 év múlva is alacsony NBR).
- v2.2: „Csak a kiválasztott község” kapcsoló (Zsolt kérése): bekapcsolva a környék elsötétítve, kikapcsolva a megye teljes képe látszik, a község narancs körvonallal; a számok mindig a községre vonatkoznak.
- v2.3: kapcsolható **beépített terület / épületek** (távolról ESA WorldCover beépített foltok, 14. nagyítástól VIDA Google–Microsoft épületkörvonalak) és **magyar településnevek** (264 falu, megyei nézetben a községközpontok; gena text csomag). Adat: `adatok/kesz/telepulesek/hargita_falvak.csv` – 48 bizonytalan magyar név ellenőrzésre vár. Ötletlistára: történeti faluhatárok.
- v2.4: a gena szövegcsomag nem ismeri az ékezetes betűket (hiba: 'ü') → saját vonalas betűkészlet (Hershey futural, közkincs), az ékezeteket a program rajzolja; a nevek a látható területhez igazodnak.
- Településnevek: a névlista (Varga E. Árpád gyűjtése alapján; `adatok/kesz/telepulesek/hargita_telepulesek_nevek.csv`) a hiteles forrás; összevonva a pontokkal (264 település, 63 név javult). App: v2.4 a frissített nevekkel.
- 2026-11-06 15:52: v2.4 (986cfe7) működik: saját magyar nevek helyes ékezetekkel, Google-feliratok nélküli háttér. Apró: Homoródszentlászló és Ábránfalva felirata összeér.
- 2026-11-06 16:03: **T02 közzétéve:** https://tidal-velocity-494919-e2.projects.earthengine.app/view/hargita-erdovaltozas (forrás: `erdo_app_v2`, Cloud Project). Inkognitós teszt folyamatban.
- Közzétett app inkognitóban betölt. Hiba: 14. nagyítás fölött a beépített réteg az egész községet narancsra festette → épületréteg maszkolása javítva (selfMask).
- v2.5 (6656c0a): feliratok Roboto Condensed SemiBold betűvel (sokszögként, OFL licenc); 10-es nagyításig csak városok, 11–12: községközpontok, 13-tól minden falu; ha csak a kiválasztott község látszik, csak annak falvai. Épületek csak körvonallal.
- Döntés (Zsolt): az évenkénti mozaik módszere marad (jún. 15–szept. 15, legfelhőtlenebb pixel); nincs szűkebb időablak, nincs dátumréteg – az app maradjon gyors. A 2024/2025 színkülönbség oka: 2024 rekordmeleg, aszályos nyár + a pixelek eltérő dátumai.
- 2026-11-06 20:50: a közzétett app frissítve v2.5-re (e37b49d), inkognitóban ellenőrizve: Roboto-feliratok, csak a község falvai, épületek körvonallal. **T02 kész.** Későbbre: vágáspöttyök szűrése közeli nagyításon; falu szintű nézet; történeti faluhatárok.

## 2026-11-06 este – T02 lezárva, T03 indul holnap
- T02 app közzétéve és ellenőrizve (v2.5).
- Következő: **T03 Hőmérsékleti inverzió** → [[T03 Homersekleti inverzio]]. Kezdés: derült téli Landsat-napok keresése.

## 2026-11-07 – T03 indul
- Téli napok kiválasztva (5 nap, 2014–2026, lásd [[T03 Homersekleti inverzio]]). Következő: nyári nap keresése, export, app.
- T03 exportok kész (7 asset). Megosztás: `T03_megosztas.js`; app: `T03_app_v1.js` (első teszt következik).
- T03: MODIS éjszakai réteg (az egész megye, minden medence egyszerre) – `T03_modis_export.js` megírva; az app (`T03_app_v1.js`) két új elemmel (téli/nyári éjszakák átlaga), közös/saját skála kapcsolóval és oldalankénti jelmagyarázattal bővült. Következő: export futtatása, assetek megosztása, teszt.
- T03 MODIS: javított export lefutott (tel/nyar éjszakai átlag, 1 km), app működik a két új elemmel és a skálakapcsolóval. Eredmény: Gyergyó ≈ 2,5–3 °C, Csík ≈ 1,5–2 °C téli éjszakai inverzió (részletek: [[T03 Homersekleti inverzio]]). Következő: app közzététele (Apps), inkognitós teszt, a 7 régi asset törlése.

## 2026-11-07 este – T03 lezárva
- **T03 közzétéve:** https://tidal-velocity-494919-e2.projects.earthengine.app/view/homersekleti-inverzio-hargita-megyeben (forrás: `T03_app_v1`, Cloud Project). Inkognitóban ellenőrizve: Landsat-napok és MODIS éjszakai átlagok is működnek, diagram is.
- Assetek rendben: 7 használt `T03_st_*` + `T03_modis_tel_ej`, `T03_modis_nyar_ej`; a 7 régi törölve.
- Eredmény: téli éjszakai inverzió Gyergyói-medence ≈ 2,5–3 °C, Csíki-medence ≈ 1,5–2 °C; Landsat-nap (2017-01-19, délelőtt) ≈ 5–6 °C.
- Tanulságok: (1) az App-ID a közzétételkor a megadott név alapján készül, az ékezetes betűk kimaradnak, ellenőrizni kell az Apps listában; (2) törölt és újra létrehozott asset megosztását újra be kell állítani, és a közzétett app pár percig a régi állapotot mutathatja (kemény frissítés, várakozás); (3) a MODIS-szűrőnél a 0 érték = nincs adat, a QC 0 és 1 is elfogadható.
- Későbbre: téli hajnali Landsat-nap helyett ECOSTRESS (hajnali sávok), 2 m-es léghőmérséklet-adatok (ERA5-Land) összevetése, kisebb medencék (Gyimes, Maroshévíz) saját elemzése.

## 2026-11-08 – T07 Árvíz (utólag bevezetve)
- Radaros elöntéstérkép (Sentinel-1, 2025 és 2018): nem megbízható, nem közöljük; szkript kísérletként marad.
- 2010, Olt: árvíz utáni nyom Landsatról (1,05 km²). 2005, Nyikó: előtte–utána használhatatlan → domborzati magyarázó térkép.
- Részletek és tanulságok: [[T07 Arviz]]. A téma app nélkül lezárva.

## 2026-11-30 – Rendrakás
- README: mindhárom közzétett app (a T03 eddig hiányzott), mindegyiknél mire jó és mit érdemes kipróbálni.
- Témák áttekintése, T03 és T07 jegyzet, szkript-README és ez a napló frissítve.

## 2026-11-30 – T04 Fogyó hó beköltözik (`web/`)
- A műhelyben ma készült „Fogyó hó Hargita megyében” oldal (MODIS 2002–2026, ANM-állomások) a `web/hargita-fogyo-ho.html`-be került; mellé kezdőlap (`web/index.html`) mind a négy térképpel.
- Javítás közzététel előtt: Google Fonts helyett beágyazott betűk (a műhely forrásában is: `betuk_beagyaz.py`). html-ellenőrző: 4 méretben, minden gomb, 0 hiba.
- Közzététel: `.github/workflows/pages.yml` a `web/` mappát teszi ki GitHub Pagesre minden feltöltéskor (a Pages magától csak a gyökeret vagy a `docs/`-ot tudná).
- **Teendő (Zsolt), egyszer:** GitHub → a repó **Settings** → **Pages** → Build and deployment / Source: **GitHub Actions**. Utána: **Actions** fül → „GitHub Pages (web mappa)” → **Run workflow**. Cím: https://szaszfzsolt.github.io/hargita-terkep/
- Forrás és frissítés: lásd [[T04 Hoboritottsag]] (mindig a műhelyben javítunk, a kész oldalt ide másoljuk).

## 2026-11-30 – Hiba: a T01 app az erdőváltozás kódját futtatta (javítva)
- Tünet (Zsolt vette észre): a `hargita-megye-muholdrol` és a `hargita-erdovaltozas` cím ugyanazt az appot mutatta (a T02 erdőváltozást). Az alaptérkép közzétett változata „elveszett”.
- Ok (valószínű): a T02 v2.5 frissítésekor (2026-11-06 este) a T01 appot írtuk felül az erdős kóddal („Overwrite with current contents of editor” rossz appnál).
- Javítás: Code Editor → `T01_proba/app_v1` (benne a `T01_app_v3.js` kódja) → Run → Apps → *Hargita megye műholdról* (ceruza) → Overwrite with current contents of editor → Update. Inkognitóban ellenőrizve: működik.
- **Tanulság:** app frissítése előtt az App Details ablak **címét és URL-jét** ellenőrizni; frissítés után mindkét appot inkognitóban megnézni.

## 2026-11-30 este – Webes térkép v1 (`web/terkep.html`)
- A követelménylista fő célja: saját, Earth Engine nélküli térkép. MapLibre GL JS 5.24 (helyben, `web/lib/`), adatok és betűk beágyazva (`web/adat/adat.js`, `betuk.js`), így pendrive-ról is betölt (a háttérképekhez internet kell).
- Alaptérképek: Sentinel-2 cloudless (EOX) 2018/2020/2022/2024, Esri légifotó, domborzat magassági színekkel + árnyékolás (AWS Terrain Tiles), OpenTopoMap. 3D gomb (terrain, 1,6× túlzás).
- Községhatárok, maszk (a környék elhalványul), 264 magyar településnév (kiemeltek megyei nézetben), kereső községre és falura (ékezet nélkül, népies alakra is), községkártya: terület, népesség, falvak gombként; `#Bögöz` közvetlen link.
- Ellenőrzés: html-ellenőrző 4 méretben, minden gomb, régi iPhone-utánzással: 0 JS-hiba (a jelzett „internetet használ” sorok a háttércsempék, ez szándékos). Tanulság: a MapLibre `setTiles` csempehiba után összeomlott a rajzolásban → évenként külön réteg.
- **Élesben még nem láttuk** (a munkakörnyezetből a csempeszolgáltatók nem érhetők el): Zsolt nézze meg a valódi képeket, főleg a 2018-as és 2020-as EOX-réteget és a domborzati színeket.
- Részletek, következő lépések: [[Webes terkep]].
- 18:10 – 3D v1.1: magasságnagyítás-csúszka (×1–×4), Nap iránya csúszka, árnyékok a műholdképen, égbolt/pára, körrepülés, 6 látnivaló-gomb. html-ellenőrző: 0 JS-hiba.
- 19:00 – v1.2: Fogyó hó téma a webes térképen (községenként és 500 m-es képpontokkal, kártyán grafikon), nyomtatható A4-es községlap. html-ellenőrző 0 hiba; PDF-próba Bögözzel és Siménfalvával (14 falu): egy lapra fér. Részletek: [[Webes terkep]].

## 2026-12-01 – Méréseszköz, export a vágásokhoz és az inverzióhoz
- v1.3: távolságmérés és domborzati metszet a webes térképen (html-ellenőrző: 0 hiba).
- Zsolt döntése: a falu szintű (becsült) határokkal nem foglalkozunk, amíg nincs hivatalos határ; a feladatlap most nem kell. Előbb a T02 vágások és a T03 inverzió kerüljön a webes térképre.
- `szkriptek/earth-engine/W01_webes_export.js`: a meglévő assetekből 3 GeoTIFF a Drive „hargita_web” mappájába (vágások 20 m: S2-vágás éve + Hansen; Landsat-hőképek 60 m, 7 nap; MODIS téli/nyári éjszakák 1 km). Zsolt futtatja.
- 20:45 – Zsolt lefuttatta a W01 exportot; a fájlok a Drive-ról a laptop Letöltések mappáján át jöttek (a Drive-kapcsoló a fájlt szövegként adná, nagy fájlra nem jó).
- v1.4: erdőkivágás (Sentinel-2 2019–2025, Hansen 2001–2024) és hőkép/inverzió (7 Landsat-nap, 2 MODIS-átlag) témák; kattintásra érték, községenkénti vágásstatisztika, metszeten hőmérséklet, a nyomtatható lapon jelmagyarázat. html-ellenőrző: 0 hiba.
- 22:30 – v1.5: földrajzi nevek réteg (csúcsok, folyók, tavak, 15 látnivaló leírással) és idegenvezető a körrepüléshez. html-ellenőrző: 0 hiba.

## 2026-12-02 este – Utak és útjavítások téma (v1.6)
- Új téma a webes térképen: DN/DJ utak útszám-feliratokkal, 19 útfelújítás és -javítás 2020–2026 között (állapot szerint színezve), évválasztó, lejátszás, idővonal forrásokkal. Részletek: [[Webes terkep]].
- Adatok: a műhely `adatok/infrastruktura/hargita/` mappájából (TED, megyei tanács, OSM); a munkák listája kézzel összeállítva (`utjavitasok.json`), szkript: `szkriptek/web/utak_adat.py`.
- **Zsolt nézze meg élesben:** az útszámok olvashatók-e műholdképen, és stimmelnek-e a kiemelt szakaszok (főleg a közelítő helyűek: DJ127, DJ123E, DN13A átereszek).
- Következő: kisebb javítások (SEAP), régebbi évek (2016–2019), a hiányzó DJ134C vonala.
- 21:30 – v1.7: az útjavítás-téma helyén közös **🚦 Közlekedés** réteg: közutak és útjavítások, vasút (vonalak, 42 állomás, CFR-pályamunkák 2024–2027 szakaszonként) és repülőterek, kapcsolókkal, közös évválasztóval. Szkript: `szkriptek/web/kozlekedes_adat.py`. html-ellenőrző: 0 hiba. Részletek: [[Webes terkep]].
- 22:45 – v1.8: **👥 Népesség** téma, 8 nézettel (falvak 2011→2021, láthatatlan elvándorlás, üres lakások, miből élnek, felekezetek, honnan jöttek, lakásméret, elérhetőség és fogyás), községkártyával. Adat: a műhely 2011-es és 2021-es népszámlálási táblái + TEMPO POP107D; szkript: `szkriptek/web/nepesseg_adat.py`. html-ellenőrző: 0 hiba. **Zsolt nézze át** a sárga keretes (gyanúsan nagy változású) falvakat: valódi változás vagy átsorolás? Részletek: [[Webes terkep]].

## 2026-12-02
- v1.6: lebegő látnivaló-feliratok vonallal (3D), képhely a felugró ablakban és az idegenvezetőn. Az első kép (Szent Anna-tó) Zsolt letöltésére vár. html-ellenőrző: 0 hiba.
- 22:55 – Első látnivaló-kép: Szent Anna-tó (Commons, Csanády, 2006, public domain), 1000 px-re kicsinyítve, a fehér ég felső 12%-a levágva: `web/kepek/latnivalok/szent-anna-to.jpg`.
- 23:40 – Még hat látnivaló-kép (Zsolt választotta a Commonsból): Mohos-tőzegláp (Csanády, PD), Csomád (Szabi237, CC BY-SA 3.0), Tusnádi-szoros (Emilia Țuțuianu, CC BY-SA 4.0), Gyilkos-tó (Kelemen Ferenc, PD), Békási-szoros (Pear Blossom, CC BY-SA 3.0), Egyes-kő (nyári kép, Csanády, PD). CC BY-SA-nál a felirat licenclinket és „kivágva” megjegyzést kap. Képek: `web/kepek/latnivalok/`, adatok: `KEPEK` a terkep.html-ben.

## 2026-12-03 éjjel – Iskolahálózat téma (v1.9)
- Új téma: **🏫 Iskolahálózat**: a megye 423 oktatási egysége szintenként, megyei érettségi- (2018–2026) és képességvizsga-rangsor (2021–2026), iskolánkénti idősorok, egyetemek. Részletek: [[Webes terkep]].
- Adatgyűjtés a műhelyben (`eszkozok/iskolak/letolt_iskolak.py`, két GitHub Actions-sor). Tanulság: a data.gov.ro és a *.edu.ro oldalak a GitHub-gépről nem érhetők el; a BacPlus, az OSM és a megyei/önkormányzati oldalak igen.
- 04:40 – Diáklétszám nézet (INS TEMPO SCL103D, községenként 1992–2025, változás térképen és községkártyán).
- **Zsolt:** nézze át a magyar iskolaneveket és a közelítő helyű óvodákat; ha van romániai gépe, a `datagov` letöltéssel jöhetnek a hivatalos létszámok.
- 2026-12-03 – v2.0: új téma, **🌿 Védett területek** (Natura 2000 ROSCI/ROSPA és hazai védettség a WDPA-ból, W02 EE-export). A megye 33,7%-a Natura 2000. Részletek: [[Webes terkep]]. **Zsolt:** nézze át a magyar neveket.

## 2026-12-03
- Három újabb látnivaló-kép: Nagy-Hagymás (jeffwarder, 2008, CC BY-SA 3.0, Panoramio), Madarasi-Hargita (Albertistvan, 2007, CC BY-SA 4.0), Parajdi sóbánya (Pasztilla aka Attila Terbócs, 2024, CC BY-SA 4.0). 16:9-re vágva; a Nagy-Hagymásnál a hegy kerül középre, kevés éggel (Zsolt Csomád-kéréséhez igazítva). Kép nélkül maradt: Lucs, Maros és Olt forrása, Borszék, Zetevárallya.
- 2026-12-03 délután – Védett területek: „Mit véd?” a felugró ablakban (kiemelt fajok, teljes faj- és élőhelylista, rezervátumok típusa), forrás a megyei PATJ környezeti fejezete. **Zsolt:** nézze át a magyar fajneveket.
- 2026-12-03 este – Iskolahálózat, hivatalos vizsgaeredmények: érettségi 2014–2026 és képességvizsga 2015–2026 (2017 nélkül) jelöltenként a data.gov.ro-ról (Zsolt Chrome-jából), iskolánként összesítve; a rangsorok most ebből készülnek, minden iskolával (eddig csak a BacPlus által közölt iskolák voltak benne). Az iskolalapon az évenkénti táblák is a hivatalos számokat mutatják; a felvételi átlag marad BacPlus.
- 2026-12-03 este – Községlap 2. változat: népesség 1850–2021 (Varga E. Árpád, mind a 67 község), felekezeti kördiagram (2021, 1910), a bekapcsolt téma jelmagyarázata és adatai, QR-kód; a 2021-es számok és a témaszínek a nyomtatott térképen. Részletek: [[Webes terkep]].

- 2026-12-03: a településnevek forrásmegjelölése javítva: nem Szász Ferenc Zsolt gyűjtése, hanem Varga E. Árpád helységadatai (kia.hu) alapján készült lista (térkép Források panel, községlap lábléce, réteg-attribúció, README, szkriptmegjegyzések).
- 2026-12-03 este – Ötletgyűjtés a meglévő adatokból (témák összekötése, új megjelenítési formák), első számokkal: népességcsúcs három hulláma (1941 / 1977 / 1992), 36 község kisebb, mint 1910-ben; a hó a 800–950 m-es községekben fogy a leggyorsabban. Lásd [[Otletek a meglevo adatokbol]]. **Zsolt:** válasszon, melyik induljon.
- 2026-12-03 este – Új adatforrások felmérése („piackutatás”): 12 ingyenes forrás, tennivalólistával és három fő iránnyal (Parajd-esettanulmány, „fogy a nép, nő a falu”, hivatalos alapok). Lásd [[Uj adatforrasok]]. Zsolt döntése: a 8-assal (GBIF fajmegfigyelések) kezdünk.
- 2026-12-03 este – Obsidian-jegyzetek összekötése: tartalomjegyzék a napló elején, „Kapcsolódó” sor minden jegyzet végén; a „Jelenlegi állapot” frissítve.
- 2026-12-03 este – Községlap: külön „⬇ Mentés PDF-be” gomb (közvetlen letöltés html2canvas-pro + jsPDF), mert a nyomtatási ablakban sok gépen nincs PDF-cél.
- 2026-12-03 este – v2.1: **🦋 Élővilág** téma. Bögöz község élővilága (a Bögözi Általános Iskola iNaturalist-projektje, 3567 megfigyelés, 943 faj) 250 m-es négyzetekben, fotókkal, a diákok neve nélkül; a megyei GBIF-megfigyelések előkészítve. A GBIF keresési API-ja tömeges letöltésre nem működött (4 próbálkozás, HTTP 429 és lassú lapozás) → hivatalos letöltő szolgáltatás. **Zsolt:** GBIF-fiók és három GitHub-titok (lásd [[Webes terkep]], Élővilág).
- 2026-12-04 – Iskolahálózat: **🧒 Óvodai utánpótlás** a községkártyán (várható új óvodások 2026/27–2028/29 a 2, 1, 0 évesekből lakcím szerint, most óvodás korúak és beíratott óvodások, előkészítősök 2026 őszén, helyben maradás a 2023-as évjáratból, születések 2017–2025) és rövid sor az óvodák, bölcsődék felugró ablakában. Forrás: INS TEMPO POP107D és POP201D (a nyers adat a műhelyben: `adatok/iskolak/hargita/tempo/`). Megye: 2789 → 2705 → 2568 új óvodás.
- 2026-12-04 – Iskolahálózat: Vágás (Márton Áron Ált. Isk.) és Dobó (elemi) iskolájának köre kézzel a vágási Szent Ilona-templommal szembe, a DC19-es út nyugati oldalára, É–D irányban egymás alá (Zsolt kérése). Új helyjelölés: h = 3, „kézzel megadott hely” (`KEZI_HELY` az `iskolak_adat.py`-ban).
- 2026-12-04 – **Teendő (Zsolt): önkénteseket keresni a térképek elkészítésére.** Elsőként az OpenStreetMap épületeinek berajzolása, mert a turistatérkép csak a berajzolt házakat mutatja. Berajzolt épületek a falu középpontjától 700 m-en belül (2026-12-04): Décsfalva 72, Bögöz 24, Vágás 5, Agyagfalva 1, Székelydobó 0. Kik jöhetnek szóba: diákok (iskolai OSM-projekt, mint a bögözi iNaturalist), szülők, helyi civilek, a romániai OSM-közösség. Eszköz: openstreetmap.org szerkesztő (iD), légifotó alapján.

## 2026-12-04 – Külön népességföldrajzi térkép

**Elkészült:** a webes térkép két lapra vált, mert túl sok téma volt egy helyen.
- **Természetföldrajz – `terkep.html`:** fogyó hó, erdőkivágás, hőkép és inverzió, közlekedés, védett területek, élővilág.
- **Népességföldrajz – `nepesseg.html`:** népesség (felekezetek, születési hely stb.) és iskolahálózat (óvodák, beíratottak, vizsgák, óvodai utánpótlás); a Népesség témával nyílik.
- A kezdőlapon (`index.html`) két kategória: Természetföldrajz és Népességföldrajz.
- A lapok között a panelen egy link visz át, a kiválasztott községgel együtt (`#Bögöz`).
- **Szerkezet:** a kód közös (`web/lib/terkep.js`, `web/lib/terkep.css`), a HTML-váz a `terkep.html`-ben; a `szkriptek/web/lapok.py` gyártja belőle a `nepesseg.html`-t és állítja a témagombokat. Új téma: a gomb nevét a `lapok.py` `GOMB` táblájába, a lap listájába (`LAPOK`) felvenni, és futtatni.

**Következő lépések (népességföldrajz):**
- [x] Születések évenként községenként (POP201D, már letöltve) külön nézetként a Népesség témában (2026-12-04 este)
- [x] Etnikai összetétel (2011, 2021) és felekezetek idősorban (2026-12-04 este, 1850-től)
- [ ] Óvodák száma és beíratottak idősorban községenként (SCL103D Óvoda szint, megvan)

## 2026-12-04 este – Nemzetiségek, felekezetek, születések, korszerkezet

**Elkészült** a népességföldrajzi térképen (`nepesseg.html`), négy új vagy bővített nézet a Népesség témában (részletek: [[Webes terkep]]):
- **🗣 Nemzetiségek 1850–2021** és **⛪ Felekezetek 1850–2021**: a község legnagyobb csoportja évenként, évválasztó és ▶ lejátszás; a kártyán 100%-os oszlopok a népszámlálások valódi événél. Varga E. Árpád 1850–2002 + INS 2011, 2021.
- **👶 Születések, halálozások** (2016–2025 átlaga ezer lakosra: különbség / születés / halálozás), a kártyán évenkénti grafikon 2005–2025 (INS TEMPO POP201D, POP206D, POP107D).
- **👵 Korszerkezet, eltartottak**: eltartottsági ráta, öregedési index, nyugdíjas egy dolgozóra; a kártyán korfa 2021 (2011 vonallal).
- Első számok: 10 év alatt (2016–2025) 30 139 születés és 38 636 halálozás; csak 11 községben több a születés (Csíkkozmás, Galambfalva, Kápolnásfalu, Székelyvarság, Korond, Etéd…). Az öregedési index a megyében 90 (2011) → 113 (2021); 38 községben több a 65 év feletti, mint a gyerek. Legnagyobb felekezet községszám szerint 1910: 42 r. kat., 8 ref., 7 unit., 5 g. kat., 1 ort.; 2021: 43 r. kat., 9 ort., 9 ref., 6 unit.
- **Javítás:** a régi népességsorban Farkaslaka és Csíkcsicsó 1966 előtti évei hiányoztak, mert az utóbb kivált falvak (Kecsed, Szencsed, Csaracsó) rontották a lefedettséget. Most egy falu csak az első önálló évétől számít bele → mindkét község 1850-től teljes (a községlapon is). Az [[Otletek a meglevo adatokbol|ötletjegyzet]] népességcsúcs-számait emiatt érdemes újraszámolni.
- Ellenőrzés: a 2011-es és 2021-es községi összegek = megyei végösszeg (310 867, 291 950); a Varga-idősor megyei összegei egyeznek Varga megyei soraival (pl. 1992: 348 335); Playwright-próba asztali és telefonos méretben, mind a négy nézet, évváltás, lejátszás, községkártya: 0 JS-hiba.

## 2026-12-04 este – Kétoldalas községlap a népességföldrajzi térképen

- A `nepesseg.html` nyomtatható községlapja **2 oldalas** (a `terkep.html`-é marad 1 oldal). 2. oldal: nemzetiségek és felekezetek 1850–2021 (oszlopok + táblázat 5 kiemelt évvel, legfeljebb 4 csoport, a többi „többi”), születések és halálozások 2005–2025, korfa 2011/2021, „A község a megyéhez mérve” (12 mutató, a megye a községek összegéből), miből élnek, hol születtek, végül kérdések a diákoknak válaszvonalakkal (ami nem fér ki, lemarad; általában 3 fér el).
- Nyomtatás: oldaltörés a 2. oldal előtt; ⬇ Mentés PDF-be: kétoldalas PDF (oldalanként html2canvas). Kód: `lapRajz2`, `lapMutatok`, `lapMegye`, `lapIdoTabla` (`web/lib/terkep.js`), stílus `#lap2` (`terkep.css`).
- Ellenőrzés: Bögöz, Csíkszereda, Siménfalva, Maroshévíz: nyomtatás → 2 oldal, PDF-gomb → 2 oldal, a 2. oldal nem lóg ki, 0 JS-hiba.

## 2026-12-04 este – Parajd-esettanulmány (E01), v1
- Új, görgethető történetmesélő lap: **`web/parajd.html`** („Parajd: mi történt a sóval?”), 10 fejezet, a térkép követi a szöveget; kezdőlapon új kategória: Esettanulmány. Részletek: [[E01 Parajd]].
- Adatok GitHub Actionből (`Parajd adatok`, havonta is fut): 61 felhőmentes Sentinel-2 kivágat 2023–2026 (AWS Earth Search), OSM-vizek és -létesítmények, **INS TEMPO turizmus (TUR104E, TUR105H) – a TEMPO a GitHub-gépről elérhető**.
- Ellenőrzés: saját Playwright-bejárás (minden fejezet táblán és telefonon), 0 JS-hiba; a csempehibák a munkakörnyezet hálózati tiltása miatt vannak.
- **Hiányzik: EGMS talajmozgás** (EU Login kell). **Zsolt:** bejelentkezés az EGMS Explorerbe, vagy a letöltött csempe elküldése.

## 2026-12-08 – Élővilág: a megyei GBIF-megfigyelések a térképen
- A GBIF-letöltés még 2026-12-04-én lefutott (DOI: 10.15468/dl.czp23w), de a térképadat nem készült el belőle (`"gbif": null`, a „Mit véd?” fajsora üres volt). Most: `python3 szkriptek/web/elovilag_adat.py`.
- Eredmény: **44 948 megfigyelés, 3977 faj, 168 adatkészlet**, 1283 db 2 × 2 km-es négyzet; 1029 pontatlan helyű (5 km-nél bizonytalanabb) rekord kimaradt. Csoportok: madarak 19 443, növények 12 452, rovarok 9360 megfigyelés. Fajgazdagabb községek: Gyergyószentmiklós 921, Gyergyóújfalu 782, Zetelaka 696, Bögöz 665 faj. A 25 fajlistás védett területnél a „Mit véd?” ablak megmutatja, mely védett fajokat figyelték meg a területen (pl. békászó sas, haris, sárgahasú unka).
- Magyar fajnevek: 2212/3977 fajnak van (GBIF). Javítva a feldolgozóban (`NEV_JAVITAS`): kódolási hibák (û, õ → ű, ő), „Bálkani gerle” → Balkáni gerle, és 19 gyakori, név nélküli faj (nagy csalán, fekete áfonya, ürömlevelű parlagfű, harlekinkatica…).
- **IUCN-kategória nincs:** a GBIF Simple CSV-je ezt a mezőt üresen adja. Pótlás később: a `gbif_nevek.py` mellé fajonkénti `/species/{key}/iucnRedListCategory` lekérés (GitHub Actionsben).
- Telefonon a négyzet felugró ablaka kilógott a képernyő tetején: új `popupBefer()` (a térkép annyit csúszik, hogy beférjen), és az ablak a lista elejével nyílik (`focusAfterOpen:false`).
- Ellenőrzés: html-ellenőrző 4 méretben 0 JS-hiba (csak a tesztkörnyezetben elérhetetlen csempék); célzott Playwright-próba táblán és telefonon (téma, csoportszűrő, négyzet-popup, községkártya, Védett területek): 0 hiba.
- Érdekesség: a legfajgazdagabb négyzet (523 faj) a megye nyugati szélén nagyrészt 1914–1938-as múzeumi csigagyűjtésekből (Alopia-fajok) áll: jó példa arra, hogy a térkép a gyűjtők munkáját is mutatja, nem csak az élővilágot.

## 2026-12-08 este – IUCN-kategóriák és magyar fajnevek
- Új: `szkriptek/gbif/gbif_iucn.py` + `.github/workflows/gbif_iucn.yml` – fajonként lekéri a GBIF-től a **világszintű** IUCN-kategóriát (`/species/{key}/iucnRedListCategory`) → `adatok/kesz/elovilag/gbif_iucn.csv`, majd újragyártja a `web/adat/elovilag.js`-t. Lefut, ha a szkript változik, vagy kézzel; időkorláttal, újraindítva folytatja. (A munkakörnyezetből a GBIF API nem érhető el, ezért Action.)
- `elovilag_adat.py` beolvassa a `gbif_iucn.csv`-t (LC, NE, DD nem jelenik meg). A térképen a piros IUCN-címke fölé víve kiírja magyarul: kritikusan veszélyeztetett / veszélyeztetett / sérülékeny / mérsékelten fenyegetett.
- Magyar fajnevek: `NEV_POTLAS` – 128 gyakoribb vagy Natura-védett faj kapott kézzel nevet (pl. közönséges lucfenyő, Boldogasszony papucsa, éti csiga, tompa folyamkagyló, nagyfülű denevér, ízletes vargánya). Most **2358/3977** fajnak van magyar neve. Csak biztos neveket vettem fel; név nélkül maradt pl. *Saxifraga hirculus*, *Campanula serrata*, *Carabus hampei*, *Leptidea morsei*, *Sabanejewia balcanica* – ezeket Zsolt nézze meg.
- A romániai (nemzeti) vörös lista nincs benne; ha kell, külön forrás kell hozzá.
- Az Action lefutott (18:34): 4076 fajkulcs, ebből NT 31, VU 16, EN 4, CR 2; a térképen 44 faj kap piros címkét (pl. tompa folyamkagyló EN, kék vércse, fekete sas, parlagi sas, foltos szalamandra, vadgerle VU).
- **Vigyázat, világszintű besorolás:** az amerikai kőris (CR), az üregi nyúl (EN) és a vadgesztenye (VU) az őshazájában veszélyeztetett, itt behurcolt vagy ültetett – órán jó beszélgetésindító, de nem helyi veszélyeztetettség.

## 2026-12-08 késő este – Népességcsúcs-térkép (v2.2)
- Új nézet a `nepesseg.html` Népesség témájában: **⛰ Népességcsúcs 1850–2021**, négy alnézettel: mikor éltek itt a legtöbben (6 korszak), 1910 → 2021, ma a csúcshoz képest, évről évre lejátszással (minden község a saját csúcsa %-ában). Kártya: népességgörbe kiemelt csúccsal. Részletek: [[Webes terkep]] 13.
- Újraszámolva: 1941-ben 19, 1977-ben 14, 1992-ben 10 község volt a legnépesebb; 2021-ben 3 (Korond, Fenyéd, Csíkszentlélek) most a legnépesebb. **37 község** kisebb, mint 1910-ben. Számok: [[Otletek a meglevo adatokbol]].
- Az évválasztó és a lejátszás közös lett (`nepEvek`), így más alnézet is kaphat évgombokat.
- Ellenőrzés: html-ellenőrző mindkét lapon 4 méretben: csak a tesztkörnyezetben elérhetetlen csempék; célzott Playwright-próba táblán és telefonon (mind a 4 alnézet, évgomb, lejátszás, községgomb → kártya): 0 JS-hiba.
- **Zsolt:** Fenyéd és Csíkszentlélek 2002 → 2011 közti +17–20%-a valódi-e.

## 2026-12-08 éjjel – Oktatási térkép (v2.3, `oktatas.html`)
- Új, harmadik térképlap: **Hargita megye oktatási térképe** (a `lapok.py` gyártja, Iskolahálózat témával nyit; a kezdőlapon új kategória: Oktatás). Részletek és ötletek: [[Oktatasi terkep]].
- Új nézetek az Iskolahálózat témában (a népességföldrajzi lapon is): **🏘 Falvak iskolái** (minden falu a legmagasabb szintű működő intézményével, betűs körökkel), **🧒 Óvodák** (beíratottság, várható új óvodások, születések, óvodások 2015 óta), **📊 Képességvizsga községenként** (3/5 éves vagy éves átlag, 5 mutató).
- Községkártya diagramokkal (kör, vonal, oszlop); **kétoldalas tanügyi községlap** nyomtatásra és PDF-be.
- Első számok: 264 településből 17-ben líceum, 80-ban általános iskola, 62-ben csak elemi, 4-ben csak óvoda, 101-ben semmi. Megye: 110 óvodás 100 helyi 3–5 évesre; a születések 2023–25-ben 19%-kal kevesebbek, mint 2017–19-ben.
- Ellenőrzés: html-ellenőrző mindhárom lapon 4 méretben (csak a tesztkörnyezetben elérhetetlen csempék); Playwright: minden nézet, községlap Bögöz, Siménfalva, Csíkszereda, Korond: 0 JS-hiba, a lapok nem lógnak ki.
- **Zsolt:** élesben nézze meg a betűs köröket a műholdképen; a „legmagasabb szint” a 2021-es listából jön.

## 2026-12-08 késő este – Oktatási térkép v2.4: felvételi, 2025/26-os szintek
- Új nézet: **🎒 Hova mennek tovább?** – líceumi felvételi 2025, 2026 (admitere.edu.ro, Zsolt Chrome-jából: 3853 jelölt, név nélkül). Részletek: [[Oktatasi terkep]].
- A falvak legmagasabb szintje a 2025/26-os SIIIR tényleges osztályai szerint; tannyelv az intézményeknél.
- 2026/27-es intézményszintű hálózat nyíltan nem érhető el (csak az önálló intézmények listája a tanfelügyelőségen); a SIIIR 2026/27 2027 elején várható.
- Ellenőrzés: html-ellenőrző kattintós bejárással (oktatas, nepesseg), Playwright: felvételi nézet megyei és községi, községlap Bögöz, Csíkszereda: 0 JS-hiba.

## 2026-12-08 éjjel – Hiányzó évfolyamok (v2.5)
- Új nézet az Iskolahálózat témában: **🕳 Hiányzó évfolyamok** (Zsolt ötlete): SIIIR 2025/26 osztályonként; 48 településen hiányzik legalább egy évfolyam. Részletek: [[Oktatasi terkep]].
- Javítva: Vágás iskolája új SIIIR-kódot kapott; a feldolgozó név szerint összefűzi a régi és az új kódot. A községi listák kattintása (óvodák, vizsgák, felvételi) hibát dobott: javítva.

## 2026-12-09 hajnal – Településpontok javítása
- Zsolt jelezte: Felsőboldogfalva felirata Székelylengyelfalvára „telepedett”. Ok: a falupont (hargita_falvak.csv) rossz koordinátát kapott. Javítva az OSM-pont szerint (46,27447; 25,28040), ugyanott van a falu iskolája is.
- Ellenőrzés mind a 264 településre az OpenStreetMap helységpontjaival (Overpass, Zsolt Chrome-jából): 45 pont 1 km-nél messzebb volt; a 2 km-nél nagyobb eltérésű **24 pontot javítottam** az OSM szerint (pl. Tusnád: Tusnádfürdő helyén volt, Csíkszentgyörgy 7 km, Gyimesközéplok 9 km, Kápolnásfalu 6 km, Homoródszentmárton 6 km, Gyergyóholló 6 km, Gyergyótölgyes 5 km). A javítás az adat.js-ben, nepesseg.js-ben, telepulesek.geojson-ban, a CSV-ben és a két EE-szkriptben is megtörtént (az EE-appokat Zsoltnak újra kell közzétennie, ha ott is kell). Gyürke (9 km eltérés) maradt: az OSM-pont kétes.
- Az 1–2 km-es eltérések (21 db) a falu kiterjedéséből is adódhatnak, ezeket nem bántottam.

## 2026-12-10 – Ki jár majd iskolába? (v2.6)
- Új nézet az Iskolahálózat témában (oktatási és népességföldrajzi lap): **🔮 Ki jár majd iskolába?** – előrejelzés 2026/27–2031/32 községenként és a települések iskoláira, évjárat-továbbvezetéssel (SIIIR 2025/26 évfolyamai + születések 2011–2025). Részletek: [[Oktatasi terkep]].
- Megye 2031/32-ig: elemi −14%, felső tagozat −4%, előkészítős −27% (3214 → kb. 2350). Visszamenőleges próba a TEMPO-idősoron: 4 év alatt a községek felénél 7%-nál kisebb eltérés.
- Új: `szkriptek/web/jovo_adat.py` → `web/adat/jovo.js`; községkártya-szakasz, községlap 2. oldalán egy mondat.
- Ellenőrzés: Playwright táblán (1920×1080) és telefonon (390×844): nézet, minden mutató, tanévváltás, lista → felugró ablak, községkártya (Bögöz, Csíkszereda, Kányád), tanügyi községlap (2 oldal, nem lóg ki; a kérdések száma ugyanannyi, mint előtte): 0 JS-hiba (csak a tesztkörnyezetben elérhetetlen csempék).
- **Zsolt:** élesben megnézni a települési köröket és feliratokat; a kis iskolák (Marosfő, Fülpe, Fundoja) számai csak irányt mutatnak.

## 2026-12-10 – Bögöz: óvodások 2026/27 az iskola SIIIR-listájából
- Bögöz községkártyáján új szakasz (csak itt, mert más községek listájához nincs hozzáférés): 127 óvodás 2026/27-ben, településenként és csoportonként, életkor szerint; az egységek felugró ablakában is. Adat: `web/adat/helyi_siiir.js`, szkript: `szkriptek/web/helyi_siiir_adat.py`. Részletek: [[Oktatasi terkep]].
- Ellenőrzés: Playwright, táblán és telefonon, 0 JS-hiba.

## 2026-12-10 este – ⚠ Összevont osztályok (iskolabezárás-veszély)
- Új nézet az oktatási térképen: az elemi tagozatok várható létszáma 2031/32-ig, négy kategóriában (10 alatt / 10–19 / 20–49 / 50+), a tanügyi törvény osztálylétszám-szabálya szerint. 10 alatt: ma 7, 2031/32-ben várhatóan 11 iskola. Részletek: [[Oktatasi terkep]].
- Ellenőrzés: Playwright, táblán és telefonon, 0 JS-hiba.
- Következő ötlet az oktatási listáról: **bejárási távolság** (iskola nélküli falvakból a legközelebbi iskoláig).

## 2026-12-10 este – 🚌 Bejárás: hány km az iskola?
- Új nézet az oktatási (és népességföldrajzi) térképen: minden településről a legközelebbi elemi tagozat, felső tagozat és líceum úttávolsága, autós ideje és útvonala (OSRM, OpenStreetMap-úthálózat; Zsolt gépének böngészőjéből lekérdezve). Részletek: [[Oktatasi terkep]].
- Felső tagozat 167 településen nincs helyben (48 ezer lakos), átlag 3,5 km; líceum 247 településről átlag 8,9 km, a legmesszebb Bélbor (25,8 km), Farkaspalló, Kászonfeltíz, Homoródújfalu.
- Ellenőrzés: Playwright, táblán és telefonon (nézet, szintváltás, lista → felugró ablak), népességföldrajzi lap: 0 JS-hiba.
- **Zsolt:** a megyehatár menti falvaknál (Bélbor, Homoródújfalu, Székelyszentlélek környéke) érdemes ránézni, nem a szomszéd megyébe járnak-e; Egerszék és Gyürke számai kétesek.
- Következő ötlet az oktatási listáról: **tannyelv-térkép** (4.) vagy **felső tagozat a falvakban 1992-höz képest** (5.).

## 2026-12-10 este – 🗣 Tannyelv
- Új nézet: a magyar és román tannyelvű óvodások, diákok aránya községenként (2015/16–2025/26), eltérés a 2021-es magyar anyanyelvű lakosság arányától, és iskolák településenként. Községkártyán is. Részletek: [[Oktatasi terkep]].
- Óvoda–VIII.: 87,9% tanul magyarul (2015/16: 85,7%), a lakosság 87,2%-a magyar anyanyelvű. Ahol kevesebben tanulnak magyarul, mint várnánk: Galócás, Gyergyótölgyes, Székelyandrásfalva, Maroshévíz, Vasláb, Csíkszentmihály, Gyergyóholló.
- Ellenőrzés: Playwright, táblán és telefonon (mind a három mód, szintváltás, tanévváltás, lista → felugró ablak, községkártya): 0 JS-hiba. (Tesztkörnyezetben a műholdcsempék helyett üres csempék kellenek, különben a térkép nem töltődik be.)
- Következő ötlet: **felső tagozat a falvakban 1992-höz képest** (5.) vagy **vizsga és társadalom** (9.).

## 2026-12-10 este – 📉 Megszűnő tagozatok
- Új nézet: falvanként hol szűnt meg / szünetelt / indult elemi vagy felső tagozat 2016/17–2025/26 (SIIIR), községenként a tanulólétszám változása 2005-höz vagy 2016-hoz képest (TEMPO). Részletek: [[Oktatasi terkep]].
- Az eredeti ötlet (1992-től falvanként) adat híján nem megy: falvankénti adat 2015-től van, a 2015/16-os év hibás (tagintézmények az anyaiskolánál), szintbontás 1995-től, községhatár-változás 2002–2004.
- Felső tagozat megszűnt: Sántatelek; szünetelt: Vágás; új: Székelylengyelfalva. Elemi megszűnt 9 faluban. Megyei felső tagozat 1995→2025: −30%.
- Ellenőrzés: Playwright, táblán és telefonon (mindkét mód, szint- és alapév-váltás, lista → felugró ablak): 0 JS-hiba.
- Következő ötlet: **vizsga és társadalom** (9.) vagy **rangsor-változás 2015 → 2026** (8.).
- Zsolt helyismerete: Vágás = Székelydobó–Vágás–Béta közös iskolája (elemi Dobón és Bétán, felső Vágáson; egyesek Bögözbe, Udvarhelyre járnak). Felugró ablakban „Helyismeret” megjegyzésként (`TAG_MEGJ`).
- Vágás felső tagozata 2023/24–2024/25-ben valóban szünetelt (3–5 gyerek osztályonként, Bögözben tanultak), 2025/26-ban újraindult az V. osztály; a megjegyzés kiegészítve.

## 2026-12-10 este – Tanügyi községlap 3. oldal
- Új 3. oldal a nyomtatható tanügyi községlapon: bejárási térkép és táblázat, évfolyamok, tagozatváltozások (helyismerettel), előrejelzés, tannyelv, kérdések. Részletek: [[Oktatasi terkep]].
- Ellenőrzés: Playwright, 4 község (Bögöz, Maroshévíz, Csíkszentgyörgy, Zetelaka), nyomtatás PDF-be: 3 oldal, nem lóg ki, 0 JS-hiba.
- Javítva: a 3. oldalon a „… a többi a honlapon” sor 10 oszlopos volt, ezért a bejárási táblázat csak a hasáb felét töltötte ki (Zsolt jelezte, Felsőboldogfalva).
- Helyismeret: Székelylengyelfalva Waldorf-iskolája (Udvarhely környékéről, iskolabusz Felsőboldogfalváról Udvarhelyen át); a megjegyzés az előrejelzés és az összevont osztályok felugró ablakában is.
- Rendrakás a 3. oldalon: lakosság nélküli bejárási táblázat, kiegyenlített hasábok, tartalomhoz igazodó térképmagasság, Waldorf-lábjegyzet az előrejelzésnél. Mind a 67 egységen kifér minden, legalább 3 kérdéssel.

## 2026-12-11 este – Parajd (E01) v1.1: friss hírek és fotók
- 9. fejezet idővonala 2026. december 11-ig frissítve: a beomlásveszély csökkent, de a tározó és az elterelő rendszer még nincs kész (prefektus, nov. 4.); 60 bányászt elbocsátottak (nov. 23–24.); a SALROM szerint a régi bánya menthetetlen, sós tó lesz, próbafúrások egy új bányához és látogatható tárnához (jurnalul.ro, dec. 9.); veszélyhelyzet 2027. jan. 4-ig.
- EGMS 2021–2025: a CLMS 2026 utolsó negyedévére ígérte, megjelenése még nem látszik; a lapon ezt jelezzük.
- 6 Commons-fotó a fejezetekben (`web/kepek/parajd/foto/`, 1000 px, összesen kb. 1 MB): Sóhegy sófelszín, József-bánya beszakadt térsége, sós víz a Sóhegyen (RodicaB, CC BY-SA 4.0), bánya bejárata és belseje 2024 (Pasztilla, CC BY-SA 4.0), Erzsébet-tárna 1898, régi képeslap (CC0). A 2025-ös katasztrófáról (Só-szoros, csövek, víznyelők) a Commonson nincs szabad licencű fotó.
- Ellenőrzés: Playwright, tábla (1366×768) és telefon (390×844): 6/6 kép betölt, nincs kilógás, 0 JS-hiba (a csempeszerverek a munkakörnyezetből nem érhetők el, ez nem a lap hibája).

## 2026-12-11 este – Parajd (E01) v2: látványosabb
- **Animált metszet** a 4. fejezetben: a víz útja öt szakaszban (szivárgás, víznyelők, a védőgát enged, látogatható rész, tele a bánya), vízszint-animációval, dátumokkal; magától indul, ha odagörgetünk, gombokkal léptethető; `prefers-reduced-motion` mellett nincs animáció. Térkép nélkül is működik (külön szkript).
- **Új 5. fejezet: „Mekkora 4 millió m³?”** – 158,7 m élű vízkocka nő ki a Sóhegy fölött (fill-extrusion, domborzat nagyítás nélkül), élő m³-számlálóval; ≈1600 olimpiai medence. A többi fejezet eggyel hátrébb került (11 fejezet).
- **„Mi változott?” gomb** az előtte–utána csúszkán: pirossal a kivilágosodott, kevésbé zöld képpontok; a szántók és kaszálók is jelennek, ez feladat lett („minden piros folt a katasztrófa nyoma?”).
- Ötletelés eredménye (nincs kész): a sós víz animált útja, filmszerű nyitás, animált turizmusgrafikon, Esri Wayback nagy felbontású légifotó (ellenőrizendő). A Miskolci Egyetem 2025-ös Parajd-cikkét visszavonták (RETRACTED), nem használjuk.
- Ellenőrzés: Playwright, tábla (1366×768) és telefon (390×844): metszet mind az 5 szakaszban, kocka, változáskiemelés két képpárral, nincs kilógás, 0 JS-hiba (a külső csempéket a teszt letiltotta, mert a munkakörnyezet nem éri el őket).
