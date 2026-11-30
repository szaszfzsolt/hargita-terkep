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

## Következő lépések (javaslat)
1. Élő ellenőrzés okostáblán és telefonon (Zsolt).
2. Témarétegek beköltöztetése: T04 havas napok (községenként színezve), T02 vágások (EE-exportból PMTiles/PNG), T03 inverzió (MODIS éjszakai átlag).
3. Saját 2025-ös Sentinel-2 mozaik (T01) exportja csempékké, előtte–utána csúszka (követelmény „szeretnénk”).
4. Nyomtatható A4-es községlap, falu szintű nézet (Voronoi), T06 kiemelt 3D helyek (Csomád, Szent Anna-tó) könyvjelzőként.
