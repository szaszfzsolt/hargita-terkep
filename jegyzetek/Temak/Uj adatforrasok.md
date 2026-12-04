# Új ingyenes adatforrások – „piackutatás” (2026-12-03)

Milyen, még nem használt ingyenes adatokhoz férünk hozzá, és mit lehetne kezdeni velük a webes térképen. Kapcsolódik: [[Webes terkep]], [[Otletek a meglevo adatokbol]], [[02 Adatforrasok]].

**Elérés:** a román állami oldalak (data.gov.ro, edu.ro, valószínűleg az ANCPI és az INS is) a GitHub-gépről nem érhetők el → Zsolt Chrome-jából. A GBIF és az iNaturalist API a Claude-munkakörnyezetből sem → GitHub Actions. Az EGMS, a GHSL, a HRL és az ERA5 Earth Engine-ből vagy közvetlen letöltéssel.

## Tennivalók (fontossági sorrendben a 3 fő irány, utána a többi)

### Fő irányok
- [ ] **A) Parajd: mi történt a sóval?** (esettanulmány, első „történetmesélő” nézet): EGMS talajmozgás + Sentinel-2 előtte–utána + Korond-patak + turizmus (lásd 1., 12.). **→ 2026-12-04: v1 kész (EGMS nélkül), lásd [[E01 Parajd]].**
- [ ] **B) Fogy a nép, nő a falu:** népesség 1850–2021 + GHSL beépítettség 1975–2030 + leszakadó falvak atlasza (lásd 2., 6.; és a népességcsúcs-térkép az [[Otletek a meglevo adatokbol]]-ből).
- [ ] **C) Erősebb alapok:** ANCPI hivatalos UAT-határok és domborzatmodell (lásd 3.).

### Adatforrások egyenként
- [ ] **1. EGMS – európai talajmozgás-szolgáltatás** (Copernicus, Sentinel-1 radarinterferometria, mm/év, évente frissül, ingyenes; EGMS Explorerben nézhető és tölthető le). Mire: Parajdi sóbánya (2025. május: a Korond-patak elárasztotta, bezárták), csuszamlások a hegyoldalakon. Kérdés: a kalibrált termék 2019–2023 (a katasztrófa előtti állapot); hány mérési pont esik Parajdra.
- [ ] **2. GHSL beépített felület 1975–2030** (JRC, 100 m, 5 évente, EE: `JRC/GHSL/P2023A/GHS_BUILT_S`). Mire: hol nőtt a beépítés a népességcsúcs után.
- [ ] **3. ANCPI** – UAT-határok (INSPIRE letöltés, CC BY 4.0) → a gyanús balánbányai és tusnádfürdői határ javítása; domborzatmodell (LAKI II MNT, OGL ROU 1.0) → élesebb 3D a T06-hoz; megyei/UAT-szintű ingyenes letöltés, EPSG 3844. „Date realizate de ANCPI” forrásmegjelölés.
- [ ] **4. Copernicus HRL Tree Cover Density / Dominant Leaf Type** (10 m, 2018-tól évente, szabad). Mire: fenyves vagy lombos erdőben vágnak-e; lucosok és szúkár.
- [ ] **5. Kohesio** – uniós kohéziós projektek 2014–2020 és 2021–2027, országonként CSV/XLSX. Mire: „Hová ment az uniós pénz?”, útjavításokkal, iskolákkal összevetve. Korlát: nem mind helymeghatározott (Nominatim); a PNRR-bölcsődék valószínűleg nincsenek benne.
- [ ] **6. Világbank: leszakadó vidéki területek és helyi humán fejlettség atlasza (2016)**, CC BY 3.0 IGO, falvankénti adat. Mire: összevetés a 2011–2021-es fogyással, a láthatatlan elvándorlással.
- [ ] **7. Mezőgazdasági összeírás (RGA) 2020** – a megyei kiadványokban települési táblák (használt mezőgazdasági terület, gazdaságok mérete). A hargitai kiadványt meg kell keresni. Mire: „Miből élnek?” bővítése, 2010-zel összevetve.
- [ ] **8. GBIF / iNaturalist fajmegfigyelések** (koordinátás, DOI-val idézhető letöltések). Mire: a „Mit véd?” mellé, hol látták ténylegesen a fajokat. **→ 2026-12-03: elkezdve, lásd lent.**
- [ ] **9. ERA5-Land** (1950-től, óránként, ~9 km, EE: `ECMWF/ERA5_LAND/HOURLY`). Mire: a Fogyó hó 75 évre (hóvastagság, fagyos napok). Korlát: a medencék hidegtavához durva.
- [ ] **10. Borvizek és mofetták** – Jánosi Cs.–Berszán J.–Péter É.: Székelyföld széndioxid-gázömléseinek katasztere (Csíki Székely Múzeum Évkönyve 8, 2012, Hungaricana) + OSM források. Kézi felvitel, a szerzőket megkeresni. Mire: utóvulkáni réteg a T06-hoz.
- [ ] **11. Régi térképek** – Hungaricana (Erdély részletes térképei 1:75 000; Erdély általános térképe 1863, II. katonai felmérés), mapire (felhasználási feltételek ellenőrizendők). → T10.
- [ ] **12. Kisebbek:** műemlékek (LMI, a román Wikipédia listái koordinátákkal, Wiki Loves Monuments-fotók a Commonsban); turizmus (INS TEMPO, a hargitai igazgatóság TUR102D-t közöl; községi bontás ellenőrizendő).

## 8. GBIF fajmegfigyelések – munkanapló
- 2026-12-03 este: kész az 🦋 Élővilág téma; a bögözi iskolai iNaturalist-projekt (3567 megfigyelés, 943 faj) élesben.
- A megyei GBIF-adat (kb. 73 ezer rekord a téglalapban) a keresési API-val nem jött le (GBIF-fékezés). Átírva a hivatalos letöltő szolgáltatásra: **GBIF-fiók kell** (Zsolt teendője: [[Webes terkep]], Élővilág szakasz).

---
**Kapcsolódó:** [[00 Projektnaplo|Projektnapló]] · [[02 Adatforrasok|Adatforrások]] · [[Webes terkep|Webes térkép]] · [[Otletek a meglevo adatokbol|Ötletek a meglévő adatokból]]
