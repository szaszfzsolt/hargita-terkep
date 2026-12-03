# Hargita megye műholdról – interaktív térképprojekt

Ingyenesen elérhető műholdadatokból (Sentinel, Landsat, Copernicus DEM stb.) készülő interaktív Hargita megye-térkép(ek), oktatási és felfedező céllal.

Készíti: Szász Ferenc Zsolt, Claude segítségével
Indult: 2026. november 4.

## 🗺️ Az interaktív térképek

**Kezdőlap az összes térképpel: https://szaszfzsolt.github.io/hargita-terkep/**

**Új: a saját webes térkép (alaptérkép): https://szaszfzsolt.github.io/hargita-terkep/terkep.html**

Mind böngészőben fut, bejelentkezés nélkül (telefonon, okostáblán is). Az első **a megye mai képét** mutatja, a második **a változást két év között**.

| Térkép | Mire jó | Mit kell kipróbálni |
|---|---|---|
| **[0. Hargita megye térképe](https://szaszfzsolt.github.io/hargita-terkep/terkep.html)** (webes térkép, v1) | A projekt saját térképe, Earth Engine nélkül: felhőmentes Sentinel-2 műholdkép (2018/2020/2022/2024), légifotó, domborzat magassági színekkel, 3D, turistatérkép; községhatárok, 264 magyar településnév, községválasztó és falukereső. Gyors, okostáblán és telefonon is. | Írd be: Árvátfalva → ráközelít Felsőboldogfalvára, és megmutatja a falut. Utána: Domborzat + 3D. Közvetlen link egy községre: `terkep.html#Bögöz`. Témák: ❄ Fogyó hó, 🌲 Erdőkivágás (Sentinel-2 2019–2025 és Hansen 2001–2024), 🌡 Hőkép és inverzió (7 Landsat-nap, MODIS éjszakai átlagok), 🚦 Közlekedés: közutak DN/DJ útszámokkal és 19 útfelújítással (2020–2026), vasútvonalak, 42 állomás és a CFR pályamunkái (2024–2027), 7 repülőtér; évválasztó és lejátszás. 👥 Népesség: falvanként 2011 → 2021, láthatatlan elvándorlás (lakcím és lakóhely különbsége), üres lakások, miből élnek, felekezetek, honnan jöttek, lakásméret, elérhetőség és fogyás. 🌿 Védett területek: Natura 2000 (élőhely- és madárvédelmi) és hazai védettség (nemzeti park, rezervátum), kattintásra kiírja, mi érvényes ott. Eszköz: 📏 távolságmérés és domborzati metszet (hőképnél a hőmérséklettel). Réteg: hegyek, folyók, tavak, látnivalók; 3D-ben a körrepülés „idegenvezetője” kiírja, mi van előttünk. A községkártyán: 🖨 nyomtatható A4-es községlap. |
| **[1. Hargita megye műholdról](https://tidal-velocity-494919-e2.projects.earthengine.app/view/hargita-megye-muholdrol)** (T01) | Alaptérkép: mi hol van ma. 2025 nyári műholdkép, infravörös, NDVI (növényzet), domborzat, Google légifotó. | Válassz egy községet (pl. Bögöz) → kivágás, terület, magasság. |
| **[2. Hargita erdőváltozás 2018–2025](https://tidal-velocity-494919-e2.projects.earthengine.app/view/hargita-erdovaltozas)** (T02) | Mi változott: két év összehasonlítása függönnyel, évenkénti vágás és erdőkár, erdővesztés 2001–2024 (Hansen), községi számok és grafikon, épületek, magyar településnevek. | Állíts be két különböző évet, és húzd a függönyt (pl. Gyergyótölgyes 2018 ↔ 2025). |
| **[3. Hőmérsékleti inverzió Hargita megyében](https://tidal-velocity-494919-e2.projects.earthengine.app/view/homersekleti-inverzio-hargita-megyeben)** (T03) | Miért hidegebb télen a medencealj, mint a hegyoldal (a Csíki- és a Gyergyói-medence „hidegtava”). Landsat-felszínhőmérséklet és MODIS éjszakai átlagok, diagram. | Téli éjszaka ↔ nyári éjszaka a Gyergyói-medencében. |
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
| `web/` | A GitHub Pages-en közzétett oldalak (`.github/workflows/pages.yml` teszi közzé minden feltöltéskor): `index.html` (kezdőlap), `terkep.html` (webes térkép; adatai az `adat/` mappában, a MapLibre a `lib/`-ben, újragyártás: `python3 szkriptek/web/adat_js.py`), `hargita-fogyo-ho.html` (T04). A T04 forrása a privát műhelyben van, ide csak a kész oldal kerül. |

## Hol tartunk?

Lásd: [jegyzetek/00 Projektnaplo.md](jegyzetek/00%20Projektnaplo.md)
