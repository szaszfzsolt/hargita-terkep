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

## ⚠ Összevont osztályok – bezárás-veszély (2026-12-10)
- Új nézet: minden település, ahol ma van elemi oktatás (146), a kör színe az elemi tagozat (előkészítő–IV.) várható létszámának kategóriája a választott tanévben: **10 alatt** (az egész elemi egy osztály, bezárás/csatolás határa) · **10–19** (egy-két összevont osztály) · **20–49** (részben összevont) · **50+** (minden évfolyam külön lehet). Fehér keret: lejjebb csúszik a mostani kategóriájából. Lista a 20 alattiakról, felugró ablakban évről évre sor és évfolyamtábla; a községkártya „🔮” részében egy sor a 20 alatti iskolákról.
- Eredmény: 10 alatt 2025/26-ban 7, 2031/32-ben várhatóan 11 iskola (pl. Marosfő, Fülpe, Fundoja, Hargitafürdő, Kalnács, Atyha, Hidegkút, Lóvész, Küküllőkeményfalva, Tibód, Hodgya); 10–19 között 25 → 26.
- Határ: 198/2023-as törvény 23. cikk a 141/2025-tel módosítva: elemi osztály 12–24 diák, kisebbségi tannyelvű osztály legalább ennek 80%-a (≈10). Kivételt a minisztérium engedélyezhet.
- Adat: nincs új fájl, a `jovo.js`-ből számol. Kód: `VESZ_KAT`, `iskVeszAllit`, `veszGeo`, `veszHtml` (`web/lib/terkep.js`), gomb a három lapon (`data-im="vesz"`).

## Helyi SIIIR-adat: Bögöz óvodásai 2026/27 (2026-12-10)
- Csak Bögöz községnél: a községkártyán „🧸 Óvodások 2026/27 – az iskola SIIIR-listájából” (település × csoport táblázat a 2025/26-os SIIIR-számmal összevetve, életkor-oszlopdiagram), és az óvodás egységek felugró ablakában egy sor. 127 óvodás (Bögöz 48, Agyagfalva 44, Székelydobó 22, Béta 13).
- Forrás: az iskola saját SIIIR-tanulólistája, Zsolt gépén név nélkül összesítve (muhely: `eszkozok/iskolak/ovodasok_siiir.py`, eredmény: `adatok/iskolak/hargita/siiir_ovodasok/bogoz-2026-2027/`). A weboldalra csak település × csoport és település × korcsoport összeg kerül, nemek szerinti bontás nem.
- Frissítés: `python3 szkriptek/web/helyi_siiir_adat.py <a reszletes.csv útvonala>` → `web/adat/helyi_siiir.js`. Napközi az exportban nincs jelölve.

## Ki jár majd iskolába? (2026-12-10, v2.6)
- Új nézet: **🔮 Ki jár majd iskolába?** Előrejelzés 2026/27–2031/32-re, községenként (színezés) és a települések iskoláira (körök, mellettük a várható létszám). Mutató: elemi tagozat, felső tagozat, előkészítősök, ötödikesek, előkészítő–VIII.; tanévválasztó. Lista: községek a legnagyobb csökkenéssel kezdve, és a 15 legkisebb várható létszámú település (kattintásra odarepül, felugró ablak évfolyamonként 2025/26 és a választott év).
- **Módszer (évjárat-továbbvezetés):** a SIIIR 2025/26-os évfolyamai évről évre feljebb lépnek (elemin belül, felső tagozaton belül); az új előkészítősök a 6 évvel, az új ötödikesek a 11 évvel korábbi születésekből (INS TEMPO POP201D, az anya lakhelye szerint) jönnek, a község mai „elemis / született” és „felső tagozatos / született” arányával (ebben benne van a bejárás és az elvándorlás). Településre a község új évjáratát a település mai részesedése szerint osztja el. 2031/32-ig minden évjárat megszületett.
- **Ellenőrzés visszafelé** (TEMPO SCL103D): a 2021-es arányokkal a 2025-ös elemis létszám a községek felénél 7,1%-nál kevesebbel tért el (átlag 8,2%, a „nincs változás” feltevésé 11,0%); a 2019-es arányokkal (6 év) a medián 9,4%. Felső tagozat: medián 8–12%. Részletek a szkript kimenetében.
- **Első számok (megye):** elemi 15 711 → 13 451 (−14%), felső tagozat 11 867 → 11 402 (−4%); előkészítős 3214 (2025) → kb. 2350 (2031, −27%); ötödikes 3125 → kb. 2730. Legnagyobb csökkenés (elemi): Fenyéd −37%, Balánbánya −30%, Salamás −29%, Székelyudvarhely −29%; növekedés: Kányád +37%, Csíkkarcfalva +34%, Borszék +18%. 2031-ben 30 iskolás településen lesz 15-nél kevesebb elemis (ma 22).
- **Községkártya:** vonaldiagram 2012-től (TEMPO 2024-ig, 2025/26 a SIIIR-ből, szaggatott előrejelzés), évfolyam-oszlopdiagram most és 2031/32-ben, településtáblázat. **Tanügyi községlap 2. oldal:** egy mondat az előrejelzésről a létszám-diagram alatt.
- Adat: `python3 szkriptek/web/jovo_adat.py` → `web/adat/jovo.js` (a meglévő `iskolak.js` és `nepesseg.js` adataiból; újra kell futtatni, ha ezek frissülnek). Kód: `iskJovoAllit`, `jovoKartya`, `jovoDg`, `jovoHtml` (`web/lib/terkep.js`).
- **Korlátok:** nem látja előre az iskolabezárást, összevonást, egy falu gyerekeinek átirányítását; a mostani arányokat állandónak veszi (Vágás: a 2025/26-os egyetlen V. osztály miatt a felső tagozatos részesedése is állandó). Kis iskolánál ±2–3 gyerek is nagy százalék. A „Gyergyóholló” településen a SIIIR szerint csak felső tagozat van (az elemi más egységnél): ez az adat sajátossága.

## 🚌 Bejárás: hány km az iskola? (2026-12-10 este)
- Új nézet az Iskolahálózat témában (oktatási és népességföldrajzi lap): minden településről a legközelebbi **elemi tagozat** (előkészítő–IV.), **felső tagozat** (V–VIII.) és **líceum** úttávolsága, autós menetideje és útvonala; szintválasztó, öt távolság-kategória (helyben / 5 km alatt / 5–10 / 10–20 / 20 km fölött), lista a legalább 10 km-re levő lakott falvakról, felugró ablak mindhárom szinttel és a cél iskola nevével, tannyelvével.
- **Mi számít „helyben”-nek:** a 2025/26-os SIIIR tényleges osztályai (iskolak.js `n25`: ele = előkészítő–IV., alt = V–VIII., lic/pro = líceum); SIIIR-adat nélkül a hivatalos típus.
- **Módszer:** településenként és szintenként légvonalban a 4 legközelebbi (különböző településen levő) iskola a jelölt; ezekre az **OSRM** útvonaltervező (router.project-osrm.org, a teljes OpenStreetMap-úthálózat, autós profil) távolság-táblája, a legrövidebbre az útvonal is (kb. 100 m-es egyszerűsítéssel). A lekérdezés Zsolt gépének beépített böngészőjéből ment (a munkakörnyezetből nem érhető el); az Overpass-szerverek ekkor nem működtek (overpass-api.de letiltott, a kumi és private.coffee belső hibát adott). Ellenőrzés: mind a 448 útvonal a megfelelő falu–iskola párhoz tartozik, hossza az OSRM-távolság 85–100%-a, végpontjai 1,5 km-en belül.
- **Első számok** (lakosság 2021): felső tagozat 167 településen nincs helyben (47 982 lakos), a bejárók átlagos útja (lakossággal súlyozva) 3,5 km; elemi 111 település (21 167 lakos), 3,1 km; líceum 247 település (157 342 lakos), 8,9 km. Líceumig a legmesszebb: Bélbor 25,8 km (Maroshévíz), Farkaspalló 25,7, Kászonfeltíz 25,6, Homoródújfalu 25,5 km.
- **Fájlok:** `szkriptek/web/bejaras_adat.py jeloltek` → `adatok/kesz/bejaras/jeloltek.json`; OSRM-eredmény: `adatok/kesz/bejaras/osrm.json`; `python3 szkriptek/web/bejaras_adat.py` → `web/adat/bejaras.js`. Kód: `iskBejarAllit`, `bejHtml`, `bejGeo` (`web/lib/terkep.js`). Újra kell számolni, ha az iskolak.js (SIIIR) vagy a településpontok változnak.
- **Korlátok:** a legközelebbi iskola, nem az, ahová a gyerekek ténylegesen járnak (anyaiskola, községközpont, tannyelv). A szomszéd megyék iskolái nincsenek benne (Bélbor, Marosfő, Székelyszentlélek környéke, Homoródújfalu: lehet közelebbi Maros, Kovászna vagy Brassó megyében). A perc szabad úton, autóval. **Kétes pontok:** Gyürke (a falupont eltér az OSM-től, l. 2026-12-09), Egerszék (elemi 22,9 km a csíkszentgyörgyi úton), Csobányos és Úzvölgye (2021-ben lakatlanok, ezért nincsenek a listában).

## 🗣 Tannyelv (2026-12-10 este)
- Új nézet az Iskolahálózat témában (oktatási és népességföldrajzi lap), három móddal: **magyar tannyelvű arány községenként** (tanévválasztó 2015/16–2025/26), **eltérés a magyar anyanyelvű lakosság arányától** (százalékpont, 2025/26 vs. 2021-es népszámlálás), **iskolák településenként** (kör: szín = magyar arány, méret = létszám; felugró ablakban intézményenként). Szintválasztó: óvoda–VIII. (alap, mert itt helyben járnak), óvoda, elemi, felső tagozat, líceum+szakiskola, mind. Községkártya: „🗣 Tannyelv” táblázat 2015/16 és 2025/26 szintenként + a lakosság nemzetisége, anyanyelve.
- **Források:** SIIIR „Elevi înmatriculați” 2015–2025 (data.gov.ro, egység × szint × tannyelv; a 2020/21 kimarad, mert csak PJ-összeg); INS 2021, 2.2.2 (nemzetiség) és 2.3.2 (anyanyelv) tábla községenként. Az arány a nemzetiségét / anyanyelvét megadók közül számolva (a megyében kb. 7% „nincs adat”).
- **Első számok:** óvoda–VIII. 2025/26: 38 316 gyerekből 87,9% magyar tannyelvű (2015/16: 85,7%); a lakosság 87,2%-a magyar anyanyelvű. Legnagyobb negatív eltérés: Galócás −22 pont (22% magyar anyanyelvű, nincs magyar osztály), Gyergyótölgyes −15, Székelyandrásfalva −15 (21,5% roma), Maroshévíz −12 (8% tanul magyarul, 20% magyar anyanyelvű), Vasláb −11, Csíkszentmihály −9, Gyergyóholló −8 (nincs magyar osztály). Pozitív: Borszék +9, Tusnádfürdő +8.
- **Fájlok:** `python3 szkriptek/web/tannyelv_adat.py <muhely>` → `web/adat/tannyelv.js`. Kód: `iskTnyAllit`, `tnyKartya`, `tnyTelepHtml` (`web/lib/terkep.js`).
- **Korlátok:** a népszámlálás a teljes lakosságról szól, nem a gyerekekről (a roma családokban több a gyerek); a líceumi szinten a bejárás torzít; a „tannyelv” az osztályé, nem a gyereké (vegyes családok).

## 📉 Megszűnő tagozatok (2026-12-10 este)
- Új nézet az Iskolahálózat témában (oktatási és népességföldrajzi lap), két móddal: **Falvak** (hol szűnt meg, szünetelt vagy indult elemi / felső tagozat 2016/17–2025/26, SIIIR; pont + lista + felugró ablak évenkénti létszámmal) és **Községek** (a felső tagozatosok vagy elemisek számának változása %-ban 2005/06-hoz vagy 2016/17-hez képest, elemi: 2012/13-hoz vagy 2016/17-hez; INS TEMPO SCL103D).
- **Miért nem 1992-től falvanként:** falvankénti (egységenkénti) adat csak a SIIIR-ből van, 2015-től. A TEMPO községi, és a felső tagozatot csak 1995-től bontja (1992–94: nincs szintbontás). 1995-ös községi összevetés sincs, mert 2002–2004-ben 9 község vált ki (Csíkcsicsó, Csíkkozmás, Csíkszentlélek, Csíkmadaras, Galambfalva, Csíkrákos, Csíkszentimre, Máréfalva, Csíkszenttamás) – ezért a községi alap 2005. Megyei szinten: 1995: 17 043 → 2025: 11 871 felső tagozatos (−30%).
- **Adathibák a forrásban:** 2015/16-ban több tagintézmény diákjai az anyaiskolánál szerepelnek (Kászonújfalu, Kászonfeltíz, Gyergyóhodos, Csíkpálfalva elemi, Petek) → hamis megszűnések, ezért a falusi idősor 2016/17-től indul. 2020/21: csak PJ-összeg, kimarad.
- **Eredmények 2016/17–2025/26:** felső tagozat megszűnt: Sántatelek (utoljára 2016/17); szünetelt: Vágás (2023–24, 2025/26-ban egy V. osztály); új: Székelylengyelfalva (Waldorf-iskola, 2024/25-től). Elemi megszűnt: Vágás (2017/18 után), Ülke, Gyergyóholló (→ Hollósarka, 2019/20-tól ott van), Egerszék, Farcád, Barackospatak, Székelyfancsal, Székelydálya, Városfalva. Új elemi: Székelydobó, Hollósarka. Községenként (felső tagozat 2005→2025) a legnagyobb csökkenés: Balánbánya −75%.
- **Helyismeret (Zsolt, 2026-12-10):** a vágási iskola Székelydobó, Vágás és Béta közös iskolája; az elemisek Székelydobón és Bétán tanulnak (a SIIIR-ben: Vágás elemi 2017/18-ig, Székelydobó elemi 2018/19-től – ugyanaz az átszervezés). Nem mindenki jár Vágásra: egyesek Bögözbe, mások (szülők hordják) Székelyudvarhelyre. A térképen `TAG_MEGJ` (kézi megjegyzés a felugró ablakban). Vágás felső tagozata 2023/24–2024/25-ben valóban szünetelt: osztályonként 3–5 gyerek volt, önálló osztály nem indulhatott, összevont osztály helyett Bögözben tanultak; 2025/26-ban újraindult az V. osztály, a következő tanévben ismét lesz ötödik, utána bizonytalan (Zsolt). Jó tananyag az „⚠ Összevont osztályok” nézethez is. **Székelylengyelfalva** (Zsolt, 2026-12-10): Waldorf-iskola, Udvarhely egész környékéről kapja a diákjait, felmenő ágon bővül (2024/25-től felső tagozat), a szülők adományaiból fejlődik; a Felsőboldogfalváról induló iskolabusz Udvarhelyen át gyűjti a gyerekeket – az előrejelzés (helyi születésekből) itt nem érvényes. A `TAG_MEGJ` megjegyzés most az előrejelzés és az összevont osztályok felugró ablakában is megjelenik (`tagMegjHtml`). Nyitott: Csíkpálfalva elemi tagozata.
- **Fájlok:** `python3 szkriptek/web/tagozat_adat.py <muhely>` → `web/adat/tagozat.js`. Kód: `iskTagAllit`, `tagHtml`, `tagEsemeny` (`web/lib/terkep.js`).

## Tanügyi községlap 3. oldala (2026-12-10 este)
- „Iskolába járás ma és holnap”: **térképkép** (188×66 mm) a község falvaiból a legközelebbi felső tagozatig vezető utakkal (szín = távolság-kategória, zöld pont = felső tagozatos iskola), **bejárási táblázat** (elemi / felső / líceum: km, cél iskola, perc), **évfolyamok 2025/26** településenként (narancs = nincs diák, sárga = összevont), **tagozatok változása 2016 óta** (a helyismereti megjegyzés első mondatával), **előrejelzés** (évfolyam-oszlopdiagram most és 2031/32, iskolánként elemi/felső most → 2031/32, színe az összevont-osztály kategória), **tannyelv** (2015/16 és 2025/26, lakosság 2021), **kérdések** az adatokból (2–5 fér ki).
- Ha nem fér ki: a hosszabb oszlop legmagasabb táblázatának utolsó sorai maradnak le („… a többi a honlapon”), a kérdések rovata legalább 24 mm. Tesztelve: Bögöz, Maroshévíz, Csíkszentgyörgy (9 település), Zetelaka – vágás nélkül kifér.
- Kód: `lapOkt3Terkep` (második rejtett térkép, a bejárási rétegekkel), `lapRajzOkt3`, `lapOkt3Bejar/Evf/Jovo/Tag/Tny`; CSS: a `#lap2` szabályai `#lap3`-ra is; a PDF-mentés és a nyomtatás mindhárom oldalt viszi.

## Ötletek: mit lehet még a meglévő adatokból
1. ✅ (2026-12-10, „🚌 Bejárás” nézet) **Bejárási távolság**: minden iskola nélküli faluból a legközelebbi általános iskola és líceum úttávolsága (OSM-úthálózat már megvan a közlekedési témában). Térkép: „hány km-t utazik egy ötödikes”.
2. ✅ (2026-12-10, „⚠ Összevont osztályok” nézet) **Iskolabezárás-veszély**: összevonható az évjárat-adat (0–6 évesek) és az iskolák mostani létszáma → mely elemi iskolákba jár 2030-ban kevesebb mint 10 gyerek (összevont osztályok).
3. **Nyolcadikosból érettségiző**: a községi nyolcadikosszám (képességvizsga-jelentkezők) és négy évvel később a megyei érettségizők aránya → becsült lemorzsolódás (csak megyei szinten megbízható).
4. ✅ (2026-12-10, „🗣 Tannyelv” nézet) **Tannyelv**: az anyanyelvi vizsgajegy jelzi a magyar tagozatot; térkép a magyar és a román tannyelvű egységekről, nemzetiségi adattal (Népesség téma) összevetve.
5. ✅ (2026-12-10, „📉 Megszűnő tagozatok” nézet; falvanként csak 2016-tól, községenként 2005-től) **Felső tagozat a falvakban 1992-höz képest**: a SCL103D szinti idősorból, hol szűnt meg az V–VIII. osztály.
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
- ✅ A bejárás a 3. oldalra került (térkép + táblázat).
- 2. oldal: tannyelvenkénti bontás, osztálylétszám (osztályok száma), tanárok, és egy előrejelzés-sáv a vonaldiagramon (2026–2031 az évjáratokból).

## Kapcsolódó
[[Webes terkep]] · [[Otletek a meglevo adatokbol]] · [[Uj adatforrasok]] · [[00 Projektnaplo]]
