# Adatforrások

Minden használt adat ide kerül: honnan, milyen felbontás, milyen licenc, melyik dátum.

## Műholdképek

| Adat | Felbontás | Mire jó | Honnan | Licenc |
|---|---|---|---|---|
| Sentinel-2 | 10 m (látható, NIR), 20 m (SWIR) | valós színes kép, NDVI, erdő, víz, hó | Earth Engine / Copernicus Data Space | szabad, forrásmegjelöléssel |
| Landsat 5–9 | 30 m, hősáv ~100 m | idősor 1984-től, felszíni hőmérséklet | Earth Engine / USGS | szabad (public domain) |
| Sentinel-1 (radar) | 10 m | felhőn át: árvíz, nedvesség | Earth Engine / Copernicus | szabad |
| Sentinel-2 cloudless mozaik (EOX) | 10 m | kész háttérkép, nem kell tárolni | s2maps.eu | 2016: CC BY 4.0; 2018–2024: CC BY-NC-SA 4.0 (iskolai használat rendben). A webes térkép háttere: `tiles.maps.eox.at/wmts/1.0.0/s2cloudless-ÉV_3857/default/g/{z}/{y}/{x}.jpg` |

## Domborzat

| Adat | Felbontás | Honnan |
|---|---|---|
| Copernicus DEM GLO-30 | 30 m | Earth Engine / Copernicus |

## Tematikus kész termékek

| Adat | Felbontás | Mire jó |
|---|---|---|
| ESA WorldCover | 10 m | felszínborítás (erdő, rét, szántó, beépített…) |
| Corine Land Cover | 100 m | felszínborítás idősor (1990–) |
| VIIRS éjszakai fények | ~500 m | települések, kivilágítás |
| Sentinel-5P | ~5 km | légszennyezés (NO₂ stb.) |
| MODIS hóborítottság | 500 m | napi hóborítás |
| Hansen Global Forest Change | 30 m | erdővesztés évente (2001–) |

## Vektoradatok

| Adat | Mi | Honnan |
|---|---|---|
| Közigazgatási határok (UAT) | megye, községek, városok | geo-spatial.org; GitHub: akaleeroy/romania-uat |
| Települések | nevek, SIRUTA-kód | GitHub: Gabrieldevro/romania-geo-data |
| Utak, vizek, POI | OpenStreetMap | Geofabrik letöltés (Románia) |

## Nagy felbontású / történeti (ellenőrizendő)

| Adat | Felbontás | Megjegyzés |
|---|---|---|
| ANCPI ortofotó | ~0,5 m | WMS; felhasználási feltételeket ellenőrizni |
| Habsburg katonai felmérések | – | mapire.eu, georeferált |
| Hungaricana térképtár | – | régi turistatérképek (Hargita-hegység 1:50 000, 1:110 000) |

## Jelöltek (még nem használt, 2026-12-03 felmérés)

Részletek és tennivalók: [[Uj adatforrasok]].

| Adat | Mi | Licenc / elérés |
|---|---|---|
| EGMS (Copernicus) | talajmozgás mm/év, Sentinel-1 | ingyenes, EGMS Explorer |
| GHSL GHS-BUILT-S R2023A | beépített felület 1975–2030, 100 m | nyílt (JRC), EE |
| ANCPI UAT-határok, LAKI II MNT | hivatalos határok, domborzatmodell | CC BY 4.0 / OGL ROU 1.0, geoportal.ancpi.ro |
| Copernicus HRL Tree Cover Density, Dominant Leaf Type | erdősűrűség, lombtípus, 10 m, 2018– | szabad (Copernicus) |
| Kohesio | uniós projektek, CSV/XLSX | nyílt |
| Világbank: leszakadó vidéki területek atlasza (2016) | falvankénti mutatók | CC BY 3.0 IGO |
| RGA 2020 | mezőgazdasági összeírás, települési táblák | INS, forrásmegjelöléssel |
| GBIF, iNaturalist | fajmegfigyelések | rekordonként CC0 / CC BY / CC BY-NC, DOI-val idézendő |
| ERA5-Land | éghajlat 1950–, ~9 km | Copernicus, EE |
| Jánosi–Berszán–Péter (2012) | CO₂-gázömlések katasztere | publikáció (Hungaricana), kézi felvitel |

## Használt adatok naplója

| Dátum | Adat | Pontos azonosító / időszak | Hol használtuk |
|---|---|---|---|
| 2026-11-04 | geoBoundaries ROU ADM2 (gbOpen) | GitHub: wmgeolab/geoBoundaries, teljes felbontás | `adatok/kesz/hatarok/` – megye + 67 település |
| 2026-11-04 | Sentinel-2 SR Harmonized | 2025-06-01 – 2025-08-31, medián, SCL felhőmaszk | T01 próba |
| 2026-11-30 | Webes térkép háttérrétegei (csempék, nem tároljuk) | EOX Sentinel-2 cloudless 2018/2020/2022/2024; Esri World Imagery; OpenTopoMap; AWS Terrain Tiles (Mapzen Joerd, terrarium) a domborzathoz és a 3D-hez | `web/terkep.html` |
| 2026-11-30 | Határok és nevek a webes térképhez | a `adatok/kesz/` fájljai, mapshaper-rel 12%-ra egyszerűsítve (`web/adat/`), betűk: Noto Sans (protomaps/basemaps-assets, OFL) | `web/adat/adat.js`, `betuk.js` |
| 2026-12-01 | Webes térkép témarétegei | EE-assetek (T02_s2_nyar_*, Hansen GFC v1.12, T03_st_*, T03_modis_*) → W01 GeoTIFF (Drive) → saját csempék | `web/retegek/` |
| 2026-12-03 | Védett területek (Natura 2000, nemzeti park, rezervátumok) | WDPA, Protected Planet (UNEP-WCMC, IUCN), EE „WCMC/WDPA/current/polygons” → W02 GeoJSON (Drive) → `szkriptek/web/vedett_adat.py` | `web/adat/vedett.js` |
| 2026-12-04 | Parajd: Sentinel-2 L2A kivágatok 2023–2026 | AWS Earth Search (Element 84), `sentinel-2-l2a`, fiók nélkül, GitHub Action → `szkriptek/parajd/parajd_letolt.py` | `web/kepek/parajd/s2/` |
| 2026-12-04 | Parajd: vizek, létesítmények, települések | © OpenStreetMap-közreműködők (ODbL), Overpass | `adatok/kesz/parajd/osm_*.geojson` → `web/adat/parajd.js` |
| 2026-12-04 | Parajd: turizmus (érkezések évente, vendégéjszakák havonta) | INS TEMPO Online, TUR104E, TUR105H (pivot API, GitHub Actionből) | `adatok/kesz/parajd/tempo_*.csv` |

---
**Kapcsolódó:** [[00 Projektnaplo|Projektnapló]] · [[Uj adatforrasok|Új adatforrások]] · [[Temak attekintese|Témák áttekintése]] · [[Webes terkep|Webes térkép]]
