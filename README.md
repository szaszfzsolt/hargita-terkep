# Hargita megye műholdról – interaktív térképprojekt

Ingyenesen elérhető műholdadatokból (Sentinel, Landsat, Copernicus DEM stb.) készülő interaktív Hargita megye-térkép(ek), oktatási és felfedező céllal.

Készíti: Szász Ferenc Zsolt, Claude segítségével
Indult: 2026. november 4.

## 🗺️ Az interaktív térképek

**Kezdőlap az összes térképpel: https://szaszfzsolt.github.io/hargita-terkep/**

**Új: a saját webes térkép (alaptérkép): https://szaszfzsolt.github.io/hargita-terkep/terkep.html** · **népességföldrajzi térkép: https://szaszfzsolt.github.io/hargita-terkep/nepesseg.html** · **oktatási térkép: https://szaszfzsolt.github.io/hargita-terkep/oktatas.html**

Mind böngészőben fut, bejelentkezés nélkül (telefonon, okostáblán is). Az első **a megye mai képét** mutatja, a második **a változást két év között**.

| Térkép | Mire jó | Mit kell kipróbálni |
|---|---|---|
| **[0. Hargita megye térképe](https://szaszfzsolt.github.io/hargita-terkep/terkep.html)** (webes térkép, v1) | A projekt saját térképe, Earth Engine nélkül: felhőmentes Sentinel-2 műholdkép (2018/2020/2022/2024), légifotó, domborzat magassági színekkel, 3D, turistatérkép; községhatárok, 264 magyar településnév, községválasztó és falukereső. Gyors, okostáblán és telefonon is. | Írd be: Árvátfalva → ráközelít Felsőboldogfalvára, és megmutatja a falut. Utána: Domborzat + 3D. Közvetlen link egy községre: `terkep.html#Bögöz`. Témák: ❄ Fogyó hó, 🌲 Erdőkivágás (Sentinel-2 2019–2025 és Hansen 2001–2024), 🌡 Hőkép és inverzió (7 Landsat-nap, MODIS éjszakai átlagok), 🚦 Közlekedés: közutak DN/DJ útszámokkal és 19 útfelújítással (2020–2026), vasútvonalak, 42 állomás és a CFR pályamunkái (2024–2027), 7 repülőtér; évválasztó és lejátszás. 👥 Népesség és 🏫 Iskolahálózat: 2026-12-04 óta a külön népességföldrajzi térképen (`nepesseg.html`): falvanként 2011 → 2021, láthatatlan elvándorlás, üres lakások, miből élnek, nemzetiségek és felekezetek 1850–2021 (évválasztó, lejátszás), születések és halálozások, korszerkezet és eltartottak, honnan jöttek, lakásméret; iskolák, óvodák, diáklétszám, vizsgaeredmények, óvodai utánpótlás. 🌿 Védett területek: Natura 2000 (élőhely- és madárvédelmi) és hazai védettség (nemzeti park, rezervátum), kattintásra kiírja, mi érvényes ott. Eszköz: 📏 távolságmérés és domborzati metszet (hőképnél a hőmérséklettel). Réteg: hegyek, folyók, tavak, látnivalók; 3D-ben a körrepülés „idegenvezetője” kiírja, mi van előttünk. A községkártyán: 🖨 nyomtatható A4-es községlap. |
| **[Oktatási térkép](https://szaszfzsolt.github.io/hargita-terkep/oktatas.html)** (v2.3) | Falvanként a legmagasabb szintű iskola (betűs körök), óvodák (beíratottság, utánpótlás, születések), képességvizsga községenként, rangsorok, diáklétszám 1992-től; kétoldalas tanügyi községlap oszlop-, kör- és vonaldiagramokkal. | Írd be: Siménfalva → 🖨 Kétoldalas tanügyi községlap. Nézet: 📊 Képességvizsga községenként. |
| **[1. Hargita megye műholdról](https://tidal-velocity-494919-e2.projects.earthengine.app/view/hargita-megye-muholdrol)** (T01) | Alaptérkép: mi hol van ma. 2025 nyári műholdkép, infravörös, NDVI (növényzet), domborzat, Google légifotó. | Válassz egy községet (pl. Bögöz) → kivágás, terület, magasság. |
| **[2. Hargita erdőváltozás 2018–2025](https://tidal-velocity-494919-e2.projects.earthengine.app/view/hargita-erdovaltozas)** (T02) | Mi változott: két év összehasonlítása függönnyel, évenkénti vágás és erdőkár, erdővesztés 2001–2024 (Hansen), községi számok és grafikon, épületek, magyar településnevek. | Állíts be két különböző évet, és húzd a függönyt (pl. Gyergyótölgyes 2018 ↔ 2025). |
| **[3. Hőmérsékleti inverzió Hargita megyében](https://tidal-velocity-494919-e2.projects.earthengine.app/view/homersekleti-inverzio-hargita-megyeben)** (T03) | Miért hidegebb télen a medencealj, mint a hegyoldal (a Csíki- és a Gyergyói-medence „hidegtava”). Landsat-felszínhőmérséklet és MODIS éjszakai átlagok, diagram. | Téli éjszaka ↔ nyári éjszaka a Gyergyói-medencében. |
| **[Parajd: mi történt a sóval?](https://szaszfzsolt.github.io/hargita-terkep/parajd.html)** (E01, esettanulmány) | Görgethető történet a 2025-ös bányaelárasztásról: sótömzs, Korond-patak, 61 felhőmentes Sentinel-2 kép lapozóval és előtte–utána csúszkával, a sós víz útja a Kis-Küküllőn, turizmus az INS-statisztikában, radar (EGMS – az adat még érkezik). | Görgess végig; az 5. fejezetben húzd a csúszkát a Só-szoroson. |
| **[4. Fogyó hó Hargita megyében](https://szaszfzsolt.github.io/hargita-terkep/hargita-fogyo-ho.html)** (T04) | Hogyan fogy a hó: havas napok 2002 és 2026 között minden községre (NASA MODIS, 500 m), az állomások hőmérsékletével együtt. Önálló oldal, nem Earth Engine: letöltve internet nélkül is működik. | Kattints a saját községedre: havas napok telenként, és a változás 20 év alatt. |

Az árvíztémához (T07) nem készült app, csak Earth Engine-szkriptek és jegyzet: [T07 Arviz](jegyzetek/Temak/T07%20Arviz.md).

## Mappaszerkezet

| Mappa | Mi van benne |
|---|---|
| `jegyzetek/` | Projektnapló, követelmények, adatforrások, témák, útmutatók. Obsidian-tárként is megnyitható. |
| `szkriptek/earth-engine/` | Google Earth Engine-szkriptek (JavaScript, a Code Editorba másolhatók) – használat: [README](szkriptek/earth-engine/README.md) |
| `szkriptek/qgis/` | QGIS-lépések, Python-szkriptek |
| `adatok/nyers/` | Letöltött, feldolgozatlan adatok (NEM kerül a GitHubra) |
| `adatok/kesz/` | Kivágott, feldolgozott rétegek (GeoTIFF, GeoJSON) |
| `web/` | A GitHub Pages-en közzétett oldalak (`.github/workflows/pages.yml` teszi közzé minden feltöltéskor): `index.html` (kezdőlap), `terkep.html` (természetföldrajzi térkép) és `nepesseg.html` (népességföldrajzi térkép): közös kód és stílus a `lib/terkep.js`-ben és a `lib/terkep.css`-ben; a HTML-váz a `terkep.html`-ben, ebből a `python3 szkriptek/web/lapok.py` készíti a `nepesseg.html`-t és az `oktatas.html`-t, és ez állítja be a két lap témagombjait (a váz módosítása után futtatni kell). Adatok az `adat/` mappában, a MapLibre a `lib/`-ben, újragyártás: `python3 szkriptek/web/adat_js.py`, `hargita-fogyo-ho.html` (T04). A T04 forrása a privát műhelyben van, ide csak a kész oldal kerül. |

## Hol tartunk?

Lásd: [jegyzetek/00 Projektnaplo.md](jegyzetek/00%20Projektnaplo.md)

## Licenc és források

A projekt saját munkája (szkriptek, weboldalak, jegyzetek) **MIT licencű**, lásd: [LICENSE](LICENSE). Szabadon felhasználható, másolható és átalakítható, ha a szerzői megjegyzés megmarad.

Az idegen adatokra, képekre és könyvtárakra **a saját licencük vonatkozik**, nem az MIT:

| Mi | Hol | Forrás és licenc |
|---|---|---|
| Község- és megyehatárok | `adatok/kesz/hatarok/`, `web/adat/*.geojson` | geoBoundaries (wmgeolab), CC BY 4.0 |
| Utak, vasút, vizek, földrajzi nevek, részben iskolák | `web/adat/kozlekedes.js`, `foldrajz.js`, `iskolak.js` | © OpenStreetMap-közreműködők, ODbL 1.0 |
| Magyar településnevek | `adatok/kesz/telepulesek/` | Varga E. Árpád adatai nyomán |
| Élővilág-megfigyelések | `adatok/kesz/elovilag/`, `web/adat/elovilag*.js` | GBIF.org, iNaturalist; rekordonként CC0, CC BY vagy CC BY-NC |
| Védett területek | `web/adat/vedett.js` | UNEP-WCMC és IUCN, Protected Planet (WDPA) |
| Népesség | `web/adat/nepesseg.js`, `nepmult.js` | INS, 2011-es és 2021-es népszámlálás, INS TEMPO; 1850–2002: Varga E. Árpád, Erdély etnikai és felekezeti statisztikája |
| Parajd-esettanulmány műholdképei | `web/kepek/parajd/s2/` | módosított Copernicus Sentinel-2 adatok (ESA), AWS Earth Search; szabad felhasználás forrásmegjelöléssel |
| Parajd-esettanulmány fotói | `web/kepek/parajd/foto/` | Wikimedia Commons: RodicaB, Pasztilla aka Attila Terbócs (CC BY-SA 4.0), régi képeslap (CC0); szerző és licenc képenként a lapon |
| Parajd: turizmus | `adatok/kesz/parajd/tempo_*.csv` | INS TEMPO Online (TUR104E, TUR105H) |
| Témacsempék (vágás, erdővesztés, hőmérséklet) | `web/retegek/` | saját számítás Copernicus Sentinel-2, Hansen/UMD/Google/USGS/NASA (CC BY 4.0), USGS/NASA Landsat és NASA MODIS adatokból |
| Látnivalók fotói | `web/kepek/latnivalok/` | Wikimedia Commons; közkincs, CC BY-SA 3.0 vagy 4.0; szerző és licenc képenként a térképen |
| Betűk | `szkriptek/web/betuk/`, `web/lib/betuk/` | Noto Sans, SIL Open Font License |
| Könyvtárak | `web/lib/` | MapLibre GL JS, jsPDF, html2canvas-pro, qrcode: saját licencfájljaik szerint |

A térkép háttérrétegeit (EOX Sentinel-2 cloudless, Esri, OpenTopoMap, Mapzen Joerd domborzat) a repó nem tárolja, ezeket a böngésző tölti be közvetlenül a szolgáltatótól. Az EOX-mozaik 2018–2024-es évei CC BY-NC-SA 4.0 licencűek, vagyis kereskedelmi célra nem használhatók.

Minden forrás részletesen, dátummal: [jegyzetek/02 Adatforrasok.md](jegyzetek/02%20Adatforrasok.md).
