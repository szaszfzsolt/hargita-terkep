# E01 Parajd: mi történt a sóval? (esettanulmány)

Az első „történetmesélő” nézet: görgethető lap, a térkép követi a fejezeteket.
**Élesben:** https://szaszfzsolt.github.io/hargita-terkep/parajd.html · forrás: `web/parajd.html`

## Fejezetek (v2, 2026-12-11 óta 11 fejezet)
1. Hol vagyunk? – Parajd a megyében
2. A só – miocén só, sódiapír, metszetrajz (saját vázlat), sókarszt, fotó a Sóhegyről
3. A Korond-patak – a patak útja Korondtól, folyásirány-animáció, fotók (József-bánya, sós víz)
4. 2025 tavasza – idővonal, **animált metszet** (5 szakasz: szivárgás → víznyelők → a gát enged → látogatható rész → tele a bánya; magától indul, dátumgombokkal léptethető), Sentinel-2 lapozó (61 felhőmentes felvétel, 2023-03 → 2026-11)
5. **Mekkora 4 millió m³?** – 159 m élű vízkocka nő ki a Sóhegy fölött a 3D-s térképen (domborzat nagyítás nélkül), ≈1600 olimpiai medence, számolós feladat
6. Előtte–utána – csúszkás összevetés (alapból 2024-07-16 ↔ 2025-07-26), nagyítás a Só-szorosra, **„Mi változott?” gomb**: pirossal a kivilágosodott, kevésbé zöld képpontok (fényesség +28 a mediánnal kiegyenlítve, zöldesség −4, utána-fényesség > 110, legalább 6 képpontos foltok). A szántók, kaszálók is pirosak lesznek: ez a feladat része. Csak weboldalként működik (file:// alatt a böngésző tiltja a képpontok olvasását, ezt kiírja).
7. A sós víz útja – Kis-Küküllő Parajdtól Balázsfalváig (OSM, 157 km), ivóvíz Maros megyében
8. Mozog-e a föld? – radar (InSAR) vázlat, EGMS-réteg helye (**adat még nincs**, lásd lent)
9. Turizmus – INS TEMPO: szálláshelyre érkezők évente (TUR104E) és havi vendégéjszakák (TUR105H); 570 ezer látogató (2023), helyi becslés ≈5%; fotók 2024-ből
10. Mi lesz most? – idővonal 2025. július → 2026. december (utoljára frissítve: 2026-12-11), Erzsébet-tárna képeslap
11. Összefoglalás, feladatok

## Adatok és szkriptek
- **Letöltés:** `szkriptek/parajd/parajd_letolt.py`, GitHub Action „Parajd adatok” (`.github/workflows/parajd.yml`): push-ra, kézzel és **havonta (3-án)** fut, így az új felhőmentes képek maguktól bekerülnek.
  - Sentinel-2 L2A: AWS Earth Search (Element 84), fiók nélkül; kivágat 25,075–25,170 K, 46,528–46,578 É, 10 m, Web Mercator; felhőszűrés az SCL-sávval (kivágat < 5%, Só-szoros < 1%); egységes nyújtás (×3,9, gamma 1,35) → `web/kepek/parajd/s2/` (kb. 120 KB/kép)
  - OSM (Overpass): `adatok/kesz/parajd/osm_*.geojson` (a már meglévőket nem kéri újra; `OSM_UJRA=1` kényszeríti)
  - INS TEMPO (a GitHub-gépről elérhető!): `tempo-ins/pivot`, `encQuery` = dimenziónként vesszővel, dimenziók között kettősponttal → `tempo_TUR104E.csv`, `tempo_TUR105H.csv` (Parajd, Korond, Szováta)
- **Weblap-adat:** `python3 szkriptek/web/parajd_adat.py` → `web/adat/parajd.js` (30 KB). **Az Action után kézzel kell futtatni** (vagy Claude futtatja), különben az új képek nem jelennek meg a lapozóban.
- **EGMS:** `szkriptek/parajd/egms_feldolgoz.py LETOLTES.zip` → `adatok/kesz/parajd/egms_parajd.geojson`, utána `parajd_adat.py`. Ortho (L3) függőleges, 2020–2024; EPSG:3035 → WGS84 átszámítás a szkriptben (pyproj-jal ellenőrizve).

## Megfigyelések
- A Sentinel-2 10 m-es képein a változás kicsi: a Só-szorosban a csupasz, világos felszín 2025 nyarától nagyobb (munkagépek, csőfektetés, technológiai út). Nem minden különbség a katasztrófa: évszak, kaszálás, árnyék. Ez maga is jó feladat.
- 2025 májusából nincs felhőmentes kép (esős hónap volt: ez is tanulság), az első 2025-06-06.
- Számok: szálláshelyre érkezett turista Parajdon 2024: 23 452 → 2025: 12 741 (−46%); vendégéjszaka 2024: 49 215 → 2025: 24 729. A helyi egyesület ≈5%-os becslése a napi (szállás nélküli) bánya-látogatókkal együtt értendő.
- A Kis-Küküllő NEM folyik át Szovátán; Parajd alatt Sóvárad, Kibéd, Makfalva, Erdőszentgyörgy, Dicsőszentmárton, Balázsfalva.

## Tennivalók
- [ ] Látványötletek, még nincs kész: a sós víz útja animálva (7. fej., hullám napszámlálóval, települések pirosra váltanak), filmszerű nyitás és repülés, animált turizmusgrafikon. **Esri Wayback** (30–50 cm-es légifotó-archívum): Zsolt nézze meg, van-e 2025 nyara utáni felvétel Parajdról; ha van, az előtte–utána csúszkába kerülhet.
- [ ] **EGMS-adat (Zsolt):** bejelentkezés az EGMS Explorerbe (EU Login), Ortho Vertical 2020–2024 csempe Parajdra → a fájlt Claude feldolgozza. (Claude a beépített böngészőben is letöltheti, ha Zsolt bejelentkezett.)
- [ ] A 2021–2025-ös EGMS-frissítés (várhatóan 2026 végén) már a katasztrófát is mutatja: ha megjelenik, ugyanez a lépés.
- [ ] Zsolt nézze át: a Só-szoros jelölése (a patak OSM-vonalának a sófelszínhez legközelebbi pontja) a valódi betörési helyen van-e.
- [x] Fotók a fejezetekhez (2026-12-11): 6 Commons-kép a 2., 3., 8. és 9. fejezetben, `web/kepek/parajd/foto/`.
- [ ] Katasztrófafotó (Só-szoros 2025, csövek, víznyelők): a Commonson még nincs szabad licencű kép. Ha megjelenik, vagy Zsolt saját fotót készít, a 4. vagy 6. fejezetbe kerülhet.
- [ ] Hírek: a 10. fejezet idővonalát havonta érdemes frissíteni (veszélyhelyzet, új bánya, EGMS 2021–2025 megjelenése).

---
**Kapcsolódó:** [[00 Projektnaplo|Projektnapló]] · [[Uj adatforrasok|Új adatforrások]] · [[Webes terkep|Webes térkép]]
