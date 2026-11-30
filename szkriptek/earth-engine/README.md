# Earth Engine-szkriptek

A szkriptek a Google Earth Engine **Code Editorba** másolhatók (https://code.earthengine.google.com). Részletes lépések és gyakori hibák: [U02 – Earth Engine-szkript futtatása](../../jegyzetek/Utmutatok/U02%20Earth%20Engine%20szkript%20futtatasa.md).

**Fontos:** minden szkriptet **új szkriptként** hozz létre (NEW → File, a fájlnév kiterjesztés nélkül), különben felülírsz egy meglévőt.

| Téma | Szkriptek |
|---|---|
| T01 – Felhőmentes műholdmozaik | `T01_*` |
| T02 – Erdőváltozás | `T02_*` |
| T03 – Hőmérsékleti inverzió | `T03_tiszta_napok_v2.js` (újabb, teljes lefedettség-ellenőrzéssel; a v1 hiányos lefedettségű napokat is átengedett) / `T03_tiszta_napok.js` (1. téli napok keresése) → `T03_nyari_napok.js` (2. nyári napok) → `T03_export.js` (3. export asset) → `T03_modis_export.js` (3b. MODIS éjszakai átlagok, 1 km, az egész megyére: `T03_modis_tel_ej`, `T03_modis_nyar_ej`) → assetek kézi megosztása (lásd U02) → `T03_app_v1.js` (4. az interaktív app) |
| T07 – Árvíz (lezárva) | `T07_arviz_napok.js` (1. Sentinel-1/2 napkereső, 2025 és 2018) → `T07_arviz_terkep_v1.js` (2. radaros elöntéstérkép – **kísérleti, nem megbízható**, lásd a jegyzetet) → `T07_landsat_napok.js` (3. Landsat 5/7 napkereső a 2005/2010-es eseményekhez) → `T07_arviz_2010_landsat.js` (4. **2010, Olt:** árvíz utáni nyomok, MNDWI, 30 m) · `T07_arviz_2005_nyiko.js` (5. 2005, Nyikó: előtte–utána – csíkos, nem használható) · `T07_nyiko_2005_miert.js` (6. **2005, Nyikó:** domborzati magyarázó térkép) |
