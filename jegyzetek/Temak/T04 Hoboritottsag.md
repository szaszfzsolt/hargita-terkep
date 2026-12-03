# T04 – Hóborítottság: fogyó hó Hargita megyében

**Állapot:** ✅ kész (2026-11-30) · oldal: `web/hargita-fogyo-ho.html` (GitHub Pages: https://szaszfzsolt.github.io/hargita-terkep/hargita-fogyo-ho.html, ha a Pages be van kapcsolva)

## Mit mutat
- Fő megállapítás: a falvak magasságában ma kb. harmadával kevesebb a havas nap, mint húsz éve (2016–2025 vs. 2002–2011).
- Térképrétegek: a havas napok változása, a két időszak átlaga, csak domborzat. Kattintható községek (havas napok telenként, trend), települések (Árvátfalva kiemelve), ANM-állomások (évi középhőmérséklet 1961–2023).
- Alatta: havas napok magasság szerint telenként; a megye évi középhőmérséklete 1901–2023.

## Adatok
- NASA MODIS hótakaró, 500 m, napi, 2002–2026.
- Copernicus DEM (domborzat), OpenStreetMap (folyók), geo-spatial.org/ANCPI (községhatárok).
- ANM-állomások homogenizált hőmérsékletsorai (RoCliHom), ERA5-Land összevetéshez.

## Miben más, mint a T01–T03
- Nem Earth Engine-app, hanem önálló HTML-oldal: az adatok előre kiszámolva vannak benne, ezért gyors, és letöltve internet nélkül is működik (a betűk is beágyazva).
- Ez az első darab a saját webes térképből (`web/` mappa, GitHub Pages).

## Hol a forrás
- A privát műhelyben (`szaszfzsolt/muhely`): `anyagok/foldrajz/8-osztaly/hargita-fogyo-ho-forras/` (build.py, build2.py, inject.py, sablon.html), adatok: `adatok/meteo/hargita/hotakaro/`, eredmények: `adatok/meteo/hargita/EREDMENYEK.md`.
- **Frissítés:** a műhelyben újraépíteni, majd a kész `hargita-fogyo-ho.html`-t ide, a `web/` mappába másolni. Mindig a műhelyben javítsunk, ne itt.

## Ellenőrzés (2026-11-30)
- html-ellenőrző: 4 méretben (okostábla 1920×1080, 1366×768; telefon 844×390, 740×360), minden gomb végigkattintva, 0 hiba.
- Javítva: a Google Fonts-hivatkozás helyett beágyazott Archivo- és Inter-betűk (offline működés).

## Későbbre
- Tanórai változat (okostábla + telefon) kérdésekkel, a szemléltetők stílusában.
- Sentinel-2 (20 m) részletes hóhatár egy-egy kiválasztott napon.

---
**Kapcsolódó:** [[00 Projektnaplo|Projektnapló]] · [[Temak attekintese|Témák áttekintése]] · [[Webes terkep|Webes térkép]] · [[Otletek a meglevo adatokbol|Ötletek a meglévő adatokból]]
