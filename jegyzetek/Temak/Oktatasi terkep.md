# Oktatási térkép (oktatas.html, v2.3)

Indult: 2026-12-08. A népességföldrajzi térkép Iskolahálózat-témájának folytatása, külön lapon.

## Mi van rajta
- **🏘 Falvak iskolái** (a lap ezzel nyílik): mind a 264 település a legmagasabb szintű *működő* intézményével. Betű a körben: F egyetem, L líceum, P posztliceális, Á általános (I–VIII.), E elemi (I–IV.), S speciális, Ó csak óvoda, B csak bölcsőde; üres kör = semmi. Kattintásra az intézmények listája létszámmal.
  - Megyei kép: 17 településen van líceum (3-ban egyetem is), 80-ban általános iskola a legmagasabb, 62-ben csak elemi, 4-ben csak óvoda, **101 településen semmi** (városrészekkel együtt kb. 28 ezer lakos).
- **🧒 Óvodák** (községi színezés, 4 mutató): óvodába járók aránya (óvodás / 3–5 éves helyi lakos), várható új óvodások változása, születések 2023–25 vs 2017–19, óvodások 2015 óta. Megye: 110 óvodás 100 helyi 3–5 évesre; új óvodás 2026/27 → 2028/29: −7,9%; születések −19,2%.
- **📊 Képességvizsga községenként**: a község iskoláinak vizsgázói együtt, súlyozott átlag; időszak (utolsó 3/5 év vagy egy év) és mutató (átlag, ≥5 arány, román, matek, anyanyelv). Alapból 3 év, mert a kis iskolák egy-egy éve sokat ingadozik.
- A meglévő nézetek (Intézmények, Diáklétszám, két rangsor) változatlanok; a három új nézet a népességföldrajzi lapon is megvan.
- **Községkártya**: falutáblázat, kördiagram (kik tanulnak), vonaldiagram (létszám 1992–2025), évjárat-oszlopdiagram (született / ma itt lakik), képességvizsga-vonal a megyéhez mérve, érettségi (átlag és átmenési arány), ahol van líceum.
- **Kétoldalas tanügyi községlap** (A4, nyomtatás és PDF):
  1. oldal: térkép a falvak betűs köreivel, jelmagyarázat, adatsor, „Települések és iskoláik” táblázat, kördiagram, oszlopdiagram településenként, QR-kód.
  2. oldal: létszám szintenként (vonal), évjáratok és óvodai utánpótlás (oszlop), képességvizsga (vonal + táblázat), érettségi vagy nyolcadikosok száma, „A község a megyéhez mérve” (13 mutató), létszám intézményenként (oszlop), kérdések a diákoknak (ami nem fér ki, lemarad; nagy városoknál nincs hely kérdésre).
- Kód: `web/lib/terkep.js` (`iskFalvak`, `iskOvodAllit`, `iskEnkAllit`, `dgVonal`/`dgOszlop`/`dgKor`, `lapRajzOkt`, `lapRajzOkt2`), lap: `szkriptek/web/lapok.py` (`oktatas.html`).

## Frissítés 2026-12-08 késő este: felvételi és a 2025/26-os tényleges szintek
- **🎒 Hova mennek tovább?** (új nézet): a 2025-ös és 2026-os líceumi felvételi, jelöltenként, név nélkül (static.admitere.edu.ro, számítógépes elosztás, 1. kör; Zsolt Chrome-jából). Mutatók községenként: milyen messze van a líceum (légvonal, km), elméleti (reál, humán) osztályba jutók aránya, felvételi átlag, a saját községben maradók aránya. Vonalak: megyei nézetben községből líceumvárosba (≥3 fő), kiválasztott községnél iskolából líceumba. Líceum felugró ablaka: honnan jöttek a kilencedikesek; iskola: hova kerültek a nyolcadikosai. A községlap 2. oldalán „Hova mentek tovább?” sávdiagram.
  - 2026: 2027 hargitai nyolcadikos az elosztásban; átlagosan 9,5 km-re került a líceum; 59-en más megyébe, 64-en jöttek más megyéből. Legmesszebb: Borszék (47,7 km), Tusnádfürdő, Siménfalva.
  - A szakiskolába (profesional, dual) jelentkezők nincsenek benne (külön eljárás).
  - Nyers adat: műhely `adatok/iskolak/hargita/admitere/`; feldolgozás: `szkriptek/web/felveteli_adat.py` → `web/adat/felveteli.js`. A régebbi évek (2024 előtt) más címen vannak: következő lépés.
- **Legmagasabb szint 2025/26 szerint:** a falvak betűje mostantól a SIIIR 2025/26-os tényleges osztályai szerint (13 egység változott, pl. több „elemi iskola” ma már csak óvoda, Korond és Sántatelek általános iskolájában már csak I–IV. osztály van). Új mezők az `iskolak.js`-ben: `c` (SIIIR-kód), `n25` (szintenkénti létszám 2025/26), `ny` (tannyelv).
- **2026/27-es hálózat:** intézményszintű nyílt lista nincs. A tanfelügyelőség (portal.eduhr.ro) csak az önálló intézményeket sorolja fel (130), a tagintézményeket nem; a prefektúra szerint a hálózat 436 egység és más típusú egység (2026. 09. 01.). A SIIIR 2026/27-es adata a data.gov.ro-n 2027 elején várható; addig a 2025/26-os a legfrissebb.
- 21 egység nem szerepelt a 2025/26-os SIIIR-ben a régi kódján. Vágás iskolája új SIIIR-kódot kapott (1962106945, 2025/26: 12 felső tagozatos): a feldolgozó most név szerint összefűzi a régi és az új kód adatait. A többi 20 (pl. Városfalva, Barackospatak elemi iskolája, több tagóvoda) valószínűleg az anyaiskolánál szerepel; Zsolt jelzése: attól, hogy nincs nyolcadik osztálya vagy külön létszáma, az iskola nem szűnt meg.

## Hiányzó évfolyamok (2026-12-08 éjjel, Zsolt kérése)
- Új nézet: **🕳 Hiányzó évfolyamok**. Csak azok a települések, ahol 2025/26-ban valamelyik évfolyamban nincs diák (felső tagozatos iskolánál előkészítő–VIII., elemi iskolánál előkészítő–IV.); a kör fölött a hiányzó évfolyamok, kattintásra osztályonkénti létszám, az összevont (szimultán) osztályok sárgával. A községkártyán településenként ugyanez a táblázat.
- Adat: data.gov.ro „elevi-inmatriculati-2025” (SIIIR), osztályonként („Tip formatiune studiu”), Hargita, csak tömegoktatás: műhely `adatok/iskolak/hargita/datagov/elevi_hargita_osztalyonkent_2025.json` (Zsolt Chrome-jából). Feldolgozás: `iskolak_adat.py` → `evf`, `szim` mező.
- Első számok: 149 iskolás településből 48-ban hiányzik legalább egy évfolyam; leggyakrabban a IV. (28 településen), a III. (19) és a II. (16). Vágáson 2025/26-ban csak V. osztály van (12 diák), Dobóban csak I. (14), Bétán csak III. (15).
- A régebbi évek XLSX-fájljai más oszlopnevekkel vannak; idősorhoz külön kell feldolgozni.

- A „legmagasabb szint” a 2021-es egységlistán alapul (a 2025-ös összevonások nélkül). Ahol egy tagintézmény létszáma már az anyaiskolánál szerepel (pl. Vágás 2023 óta), a táblázatban „–” áll.
- Az óvodába járók aránya lakcím szerinti gyerekszámmal számol: a külföldön élő, de itt bejelentett gyerekek lefelé húzzák.

## Ötletek: mit lehet még a meglévő adatokból
1. **Bejárási távolság**: minden iskola nélküli faluból a legközelebbi általános iskola és líceum úttávolsága (OSM-úthálózat már megvan a közlekedési témában). Térkép: „hány km-t utazik egy ötödikes”.
2. **Iskolabezárás-veszély**: összevonható az évjárat-adat (0–6 évesek) és az iskolák mostani létszáma → mely elemi iskolákba jár 2030-ban kevesebb mint 10 gyerek (összevont osztályok).
3. **Nyolcadikosból érettségiző**: a községi nyolcadikosszám (képességvizsga-jelentkezők) és négy évvel később a megyei érettségizők aránya → becsült lemorzsolódás (csak megyei szinten megbízható).
4. **Tannyelv**: az anyanyelvi vizsgajegy jelzi a magyar tagozatot; térkép a magyar és a román tannyelvű egységekről, nemzetiségi adattal (Népesség téma) összevetve.
5. **Felső tagozat a falvakban 1992-höz képest**: a SCL103D szinti idősorból, hol szűnt meg az V–VIII. osztály.
6. **Hó és iskola**: télen a hegyi falvakból való bejárás (Fogyó hó + iskolanélküli falvak) – földrajzórai feladat.
7. **Születés → óvoda → iskola „folyosó”**: évjáratonként animáció, ahogy egy 2019-es évjárat végigmegy (született, ma itt lakik, óvodás, előkészítős 2025-ben).
8. **Rangsor-változás**: iskolák helyezése 2015 → 2026 lejtődiagramon (slope chart).
9. **Vizsga és társadalom**: képességvizsga-átlag a községben vs. foglalkoztatottság, iskolai végzettség, elvándorlás (Népesség téma adatai) – szórásdiagram.

## Milyen adat kellene még
- **Tanulók lakóhely szerint (bejárók)**: hány diák jár át egyik községből a másikba – ISJ Harghita / SIIIR (kérvény), vagy a 2021-es népszámlálás ingázási táblái (INS, „navetiști”).
- **Osztályok, csoportok száma és összevont osztályok** iskolánként – SIIIR „formațiuni de studiu” (data.gov.ro, Romániából letölthető).
- **Tanárok**: létszám, képesítettek aránya, ingázó tanárok – INS TEMPO SCL104D (megyei/községi), ISJ.
- **Tannyelv és tagozat** egységenként – SIIIR „limba de predare” (data.gov.ro).
- **Iskolabusz-útvonalak** – megyei tanács / ISJ (a mikrobuszok listája).
- **Lemorzsolódás, évismétlés** – INS TEMPO SCL110/SCL112 (abandon școlar), községi szinten csak kérvényre.
- **Épületek állapota, felújítások, PNRR-pályázatok** (napelem, iskolabusz, digitalizálás) – a TED/SEAP és a PNRR-térkép (közlekedési témához hasonló gyűjtés).
- **Felvételi elosztás** (ki melyik líceumba jutott, honnan) – admitere.edu.ro jelöltszintű adatai, iskolánként összesítve: „hova mennek tovább a falvak nyolcadikosai”.
- **Óvodai férőhelyek, napközis csoportok** – ISJ; a bölcsődékhez a CNI/PNRR-listák.

## Mit érdemes még a két oldalon bemutatni
- 1. oldal: a térképre a legközelebbi líceum felé vezető bejárási vonal (ha megvan a 1. ötlet), és „X km a legközelebbi líceumig”.
- 2. oldal: tannyelvenkénti bontás, osztálylétszám (osztályok száma), tanárok, és egy előrejelzés-sáv a vonaldiagramon (2026–2031 az évjáratokból).

## Kapcsolódó
[[Webes terkep]] · [[Otletek a meglevo adatokbol]] · [[Uj adatforrasok]] · [[00 Projektnaplo]]
