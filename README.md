# Hargita megye műholdról – interaktív térképprojekt

Ingyenesen elérhető műholdadatokból (Sentinel, Landsat, Copernicus DEM stb.) készülő interaktív Hargita megye-térkép(ek), oktatási és felfedező céllal.

Készíti: Szász Ferenc Zsolt, Claude segítségével
Indult: 2026. november 4.

## 🗺️ Az interaktív térképek

Mindhárom böngészőben fut, bejelentkezés nélkül (telefonon, okostáblán is). Az első kettő ugyanarra a nyári műholdképre nyílik, de mást mutat: az első **a megye mai képét**, a második **a változást két év között**.

| Térkép | Mire jó | Mit kell kipróbálni |
|---|---|---|
| **[1. Hargita megye műholdról](https://tidal-velocity-494919-e2.projects.earthengine.app/view/hargita-megye-muholdrol)** (T01) | Alaptérkép: mi hol van ma. 2025 nyári műholdkép, infravörös, NDVI (növényzet), domborzat, Google légifotó. | Válassz egy községet (pl. Bögöz) → kivágás, terület, magasság. |
| **[2. Hargita erdőváltozás 2018–2025](https://tidal-velocity-494919-e2.projects.earthengine.app/view/hargita-erdovaltozas)** (T02) | Mi változott: két év összehasonlítása függönnyel, évenkénti vágás és erdőkár, erdővesztés 2001–2024 (Hansen), községi számok és grafikon, épületek, magyar településnevek. | Állíts be két különböző évet, és húzd a függönyt (pl. Gyergyótölgyes 2018 ↔ 2025). |
| **[3. Hőmérsékleti inverzió Hargita megyében](https://tidal-velocity-494919-e2.projects.earthengine.app/view/homersekleti-inverzio-hargita-megyeben)** (T03) | Miért hidegebb télen a medencealj, mint a hegyoldal (a Csíki- és a Gyergyói-medence „hidegtava”). Landsat-felszínhőmérséklet és MODIS éjszakai átlagok, diagram. | Téli éjszaka ↔ nyári éjszaka a Gyergyói-medencében. |

Az árvíztémához (T07) nem készült app, csak Earth Engine-szkriptek és jegyzet: [T07 Arviz](jegyzetek/Temak/T07%20Arviz.md).

## Mappaszerkezet

| Mappa | Mi van benne |
|---|---|
| `jegyzetek/` | Projektnapló, követelmények, adatforrások, témák, útmutatók. Obsidian-tárként is megnyitható. |
| `szkriptek/earth-engine/` | Google Earth Engine-szkriptek (JavaScript, a Code Editorba másolhatók) – használat: [README](szkriptek/earth-engine/README.md) |
| `szkriptek/qgis/` | QGIS-lépések, Python-szkriptek |
| `adatok/nyers/` | Letöltött, feldolgozatlan adatok (NEM kerül a GitHubra) |
| `adatok/kesz/` | Kivágott, feldolgozott rétegek (GeoTIFF, GeoJSON) |
| `web/` | Az interaktív térképoldal (ez kerül a GitHub Pages-re) |

## Hol tartunk?

Lásd: [jegyzetek/00 Projektnaplo.md](jegyzetek/00%20Projektnaplo.md)
