# Követelmények

Mit kell tudnia a kész térképnek. Ha új igény jön, ide kerül.

## Kötelező

- [x] Interaktív webes térkép, böngészőben fut, telepítés nélkül (webes térkép v1, 2026-11-30)
- [x] Működik okostáblán (nagy kijelző, érintés) és telefonon is (webes térkép v1, 2026-11-30)
- [x] Rétegváltó: műholdkép, domborzat, határok, településnevek ✅ (v1) · témarétegek: T04 Fogyó hó ✅ (v1.2), T02 erdőkivágás ✅ és T03 hőkép/inverzió ✅ (v1.4)
- [x] **Községválasztó** (v1: kereső 67 községre + 264 falura, népies alakra is, pl. Árvádfalva; `#Bögöz` link): legördülő lista / kereső a megye 67 településére (pl. Bögöz); a térkép ráközelít, a határon kívüli rész elhalványul
- [x] Megye → község ráközelítés legyen természetes (webes térkép v1, 2026-11-30)
- [x] Forrásmegjelölés minden rétegnél (Copernicus, USGS/NASA stb.) (webes térkép v1, 2026-11-30)
- [x] Magyar nyelvű felület (webes térkép v1, 2026-11-30)

## Szeretnénk

- [ ] „Előtte–utána" csúszka (két időpont vagy két réteg összehasonlítása)
- [ ] Idővonal (évek közti váltás, pl. erdőváltozás)
- [ ] Régi térkép (mapire.eu, katonai felmérések) vs. mai műholdkép
- [x] 3D domborzat (webes térkép v1, általános; a T06 kiemelt helyei még hátravannak)
- [x] Községenkénti kivágat nyomtatható A4-es lapként (PNG/PDF), jelmagyarázattal, léptékkel (webes térkép v1.2: „Nyomtatható községlap” gomb, böngészőből PDF-be menthető)
- [ ] Községenkénti statisztika (erdő/rét/szántó/település %)
- [x] Településnevek magyarul, kapcsolhatóan, megyei nézetben is (T02 app v2.3)
- [x] Beépített terület / épületkörvonalak, kapcsolhatóan (T02 app v2.3)
- [ ] Falu szintű nézet: becsült faluhatár (Voronoi-felosztás a községen belül) + falu-választó
- [ ] **Ötlet:** történeti faluhatárok (régi kataszteri térképek, katonai felmérések – mapire.eu, Hungaricana) kézi átrajzolással QGIS-ben, kiemelt falvakra (Bögöz környékével kezdve)

## Technikai keretek

- Közzététel: GitHub Pages (≈1 GB / oldal, 100 MB / fájl)
- Teljes megye a 13. zoomszintig, kiemelt helyek a 14–15.-ig
- Rétegformátum: PMTiles vagy COG
- Vetület a weben: Web Mercator (EPSG:3857); forrásadatok gyakran Stereo70 (EPSG:3844) vagy UTM 35N

---
**Kapcsolódó:** [[00 Projektnaplo|Projektnapló]] · [[Webes terkep|Webes térkép]] · [[Temak attekintese|Témák áttekintése]]
