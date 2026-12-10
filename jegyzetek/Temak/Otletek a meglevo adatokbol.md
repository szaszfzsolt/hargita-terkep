# Ötletek a meglévő adatokból (2026-12-03)

Átnézés a webes térkép v2.0 után. Az ötletek **nem igényelnek új adatot**: a `web/adat/*.js` és a `web/retegek/` meglévő tartalmából táplálkoznak. A fő gondolat: a témák (hó, vágás, népesség, iskolák, védettség, közlekedés, hőkép) egymás mellett élnek, de nem „beszélgetnek”. A 67 községre szinte minden mutató megvan, ezek összekötése új megközelítést ad.

Kapcsolódik: [[Webes terkep]], [[Temak attekintese]].

## Első próba: mit mutatnak az összefésült adatok?

A `nepesseg.js`, `nepmult.js`, `ho.js` és `vagas_stat.js` községenként összefésülve (67 község, mind párosítva).

### Mikor élt a legtöbb ember a községben? (Varga E. Árpád 1850–2002 + INS 2011, 2021)
Három hullám:
- **1941** (19 község, főleg falvak): Bögöz, Csíkdánfalva, Csíkkarcfalva, Csíkpálfalva, Csíkszentdomokos, Csíkszentmihály, Csíkszenttamás, Csíkszépvíz, Csíktusnád, Ditró, Gyergyóalfalu, Gyergyóremete, Gyergyószárhegy, Homoródalmás, Homoródoklánd, Homoródszentmárton, Kápolnásfalu, Parajd, Siménfalva.
- **1977** (17): Balánbánya, Csíkcsicsó, Csíkmadaras, Csíkszentimre, Csíkszentkirály, Csíkszentlélek, Csíkszentmárton, Csíkszentsimon, Farkaslaka, Fenyéd, Galócás, Gyergyócsomafalva, Gyimesközéplok, Lövéte, Madéfalva, Salamás, Zetelaka.
- **1992** (11, városok és iparosodott helyek): Borszék, Bélbor, Csíkszereda, Gyergyószentmiklós, Korond, Maroshévíz, Máréfalva, Szentegyháza, Székelykeresztúr, Székelyudvarhely, Tusnádfürdő.
- A többi: 1956 (5), 1910 (4), 1900 (4), 1850 (3), 1966 (2), 1920 (1), 1930 (1).
- **36 község** lakossága ma kisebb, mint 1910-ben.
- Óratéma: falusi népességcsúcs → szocialista iparosítás → rendszerváltás utáni fogyás.
- Óvatosan: a 2002 után kivált községeknél a régebbi számok a mai falvak összegéből jönnek (lásd [[Webes terkep]], községlap 2. változat); Balánbányánál és Csíkszentléleknél hiányzó évek vannak.

### A hó a középmagasságban fogy a leggyorsabban (T04, MODIS)
- Havas napok átlaga 2002–2011 (`a`) és 2016–2025 (`b`) között, a község átlagmagassága (`m`) szerint.
- Legnagyobb veszteség (nap/tél): Csíkszentlélek 31,6 (818 m), Madéfalva 30,6 (947 m), Csíkrákos 28,0 (939 m), Balánbánya 26,4 (910 m), Zetelaka 26,0 (872 m).
- Legkisebb: Bélbor 10,4 (1229 m), Borszék 12,3 (1052 m), Gyergyóholló 12,6 (1057 m).
- Magasság ↔ havas napok: r = 0,93; magasság ↔ trend: r = 0,40 (fent lassabban fogy).

### Ami nem jött ki (szintén tanulság)
- Népességváltozás ↔ üres lakások (r = −0,09), ↔ mezőgazdasági foglalkoztatás (0,11), ↔ magasság (−0,08), ↔ vágott terület (−0,12): nincs érdemi összefüggés. (A „fogyás ↔ láthatatlan elvándorlás” r = −0,68 részben abból adódik, hogy a két mutató közös számból készül; nem érdemes egy színnel mutatni.)

## Ötletek

### A) Témákat összekötő nézetek
1. **Népességcsúcs-térkép:** a község színe a legnépesebb év; mellé „1910-hez képest” nézet és lejátszás 1850–2021 a meglévő évválasztóval. Adat: `nepmult.js` + `nepesseg.js`.
2. **Hó × magasság diagram:** községpontok (x = átlagmagasság, y = elveszett havas nap), kattintásra községválasztás. Továbbvitel: „legsérülékenyebb hósáv” réteg az 500 m-es hópixelekből és a domborzatból.
3. **Vágás Natura 2000-en belül és kívül:** évenként ha (S2 2019–2025, Hansen 2001–2024). A vágáscsempék (z13) és a `vedett.js` poligonjai megvannak; offline Python-számítás.
4. ✅ (2026-12-10, oktatási térkép, lásd [[Oktatasi terkep]]) **Ki jár majd iskolába?** Az óvodai és elemi létszámokból (TEMPO SCL103D 1992–2025, SIIIR 2015–2025) korcsoport-továbbvezetés: hány ötödikes lesz 4–6 év múlva községenként; összevetve a népességváltozással → mely iskolák ürülhetnek ki.
5. **Hidegzsebben élők:** a MODIS téli éjszakai átlag kiolvasása a falupontokon → „a megye leghidegebb falvai”, a havas napokkal együtt.

### B) Új megjelenítési formák
6. **„Melyik község hasonlít a tiédre?”:** a mutatók (fogyás, foglalkozás, magasság, hó, felekezet, iskolák) alapján a 3 legközelebbi község; kétoszlopos összevető mód (pl. Bögöz ↔ Farkaslaka).
7. **Hatszögrácsos megyetérkép (egyforma cellák) és kis térképek sorban:** a kis városok nem vesznek el; a 10 népszámlálás egy képen. Okostáblára jó.
8. **Két mutató egy színnel (kétváltozós színezés):** pl. hóveszteség × magasság, népességcsúcs éve × mai változás.
9. **Keresztmetszet minden réteggel:** a domborzati metszet (most hőmérséklettel) bővítése falvakkal, lakossággal, havas napokkal, védett sávokkal. Pl. „Székelyudvarhelytől Gyimesig”.
10. **Vezetett történet több témán át:** a körrepülés és az idegenvezető lépésekre bontva (pl. Csíki-medence: inverzió → hó → népességcsúcs → vasút). Előfeltétel: a `#Bögöz` hash kiterjesztése a teljes állapotra (téma, nézet, év, kamera), így minden nézet könyvjelzőként vagy QR-kóddal megosztható.
11. **Adatokból készülő játékok:** „Magasabb vagy alacsonyabb?” (lélekszám), „Melyik község ez?” (körvonal + 3 szám), „Hol vagyok?” (3D-nézetből). Lásd a JÁTÉKMESTER-szabályokat.
12. **Közös idővonal 1850–2026:** minden időbeli téma ugyanazt az évet mutatja („Hargita 2010-ben”).
13. **Adatok letöltése (CSV) községenként:** a diákok Excelben maguk elemezhetnek.

## Elkészült (2026-12-04 este)
- Nemzetiségek és felekezetek 1850–2021, születések és halálozások, korszerkezet és eltartottság: új nézetek a `nepesseg.html` Népesség témájában. Lásd [[Webes terkep]] 9–12.
- Figyelem: a népességcsúcs-számok (fent) a Farkaslaka/Csíkcsicsó-javítás előtt készültek; újraszámolandók.

## Elkészült (2026-12-08): népességcsúcs-térkép (1.)
A `nepesseg.html` Népesség témájában: **⛰ Népességcsúcs 1850–2021** (lásd [[Webes terkep]] 13.). Újraszámolt számok (a Farkaslaka/Csíkcsicsó-javítás után, 2011 és 2021 is beleszámítva):
- csúcsév: 1850–1910: 11 · 1920–1941: 21 (ebből 1941: 19) · 1956–1966: 8 · 1977: 14 · 1992: 10 · 2002–2021: 3 község (Korond, Fenyéd, Csíkszentlélek – mind 2021-ben).
- **37 község** lakossága ma kisebb, mint 1910-ben (64 községről van 1910-es adat).
- Legnagyobb fogyás 1910 óta: Székelyandrásfalva −66%, Székelyderzs −65%, Kányád −62%, Etéd −56%, Kászonaltíz −56%; legnagyobb növekedés: Tusnádfürdő, Csíkszereda, Szentegyháza, Székelyudvarhely.
- Ellenőrizni (Zsolt): Fenyéd (+20%) és Csíkszentlélek (+17%) népessége 2002 és 2011 között feltűnően nőtt – valódi kiköltözés a város mellé, vagy határ-/számlálási eltérés?

## Javasolt sorrend
1. ~~Népességcsúcs-térkép (1.)~~ kész
2. Hó × magasság diagram (2.)
3. Hasonló községek (6.)

Mindhárom a meglévő `.js` adatokból néhány óra alatt elkészülhet. **Zsolt dönti el**, melyik induljon.

---
**Kapcsolódó:** [[00 Projektnaplo|Projektnapló]] · [[Temak attekintese|Témák áttekintése]] · [[Webes terkep|Webes térkép]] · [[Uj adatforrasok|Új adatforrások]]
