# Buktatók és tanulságok

Amibe belefutottunk (vagy várhatóan belefutunk), és hogyan oldottuk meg.

## Előre ismert buktatók

- **Felhő:** hegyvidéken kevés a tiszta nap → évszakos kompozit (medián, felhőmaszkkal).
- **Hegyárnyék:** télen az északi lejtők sötétek, torzítja az indexeket → nyári képek, vagy domborzati korrekció.
- **Vetület:** Stereo70 (EPSG:3844) vs. Web Mercator (EPSG:3857) vs. UTM 35N (EPSG:32635) → mindig ellenőrizni, átvetíteni.
- **Felbontás:** a kivágás nem javítja a felbontást; 10 m-en házak nem látszanak.
- **Méret:** minden zoomszint ~4× több csempe → a teljes megye max. 13. szintig.
- **Licenc:** Google/Esri műholdkép csak háttérnek, elemezni nem szabad.
- **Claude munkakörnyezete:** a külső adatszervereket (Copernicus, USGS) nem éri el letöltésre → a letöltés Earth Engine-ben vagy a saját gépen történik.

## Menet közben szerzett tanulságok

<!-- Formátum: ### ÉÉÉÉ-HH-NN – rövid cím  +  Mi történt / Mi lett a megoldás -->

### 2026-11-04 – Pontatlan megyehatár a FAO GAUL-ban
**Mi történt:** az Earth Engine beépített `FAO/GAUL/2015/level1` határa erősen egyszerűsített, Székelyderzs és Székelymuzsna kimaradt a kivágásból.
**Megoldás:** saját határfájl a geoBoundaries ROU ADM2 teljes felbontású adatából (Hargita megye 67 települése, 10 m-es topológiamegőrző egyszerűsítés, magyar nevekkel), feltöltve Earth Engine-assetként. Terület: 6637 km² (hivatalos: 6639 km²).
**Tanulság:** megyei/községi léptékben soha ne használjunk globális határadatbázist.

### 2026-11-04 – Ékezetes fájlnevek ZIP-ben
**Mi történt:** a Windows beépített kibontója elrontotta az ékezetes fájlneveket.
**Megoldás:** fájlnevek ékezet nélkül, a tartalom maradhat ékezetes.

### 2026-11-04 – A GitHub Desktop nem tudott klónozni a Dokumentumok mappába
**Mi történt:** `could not create work tree dir … No such file or directory` – a Windows zsarolóvírus elleni védelme (vezérelt mappahozzáférés) blokkolta.
**Megoldás:** a repó helye `C:\Users\Zsolt\hargita-terkep` (védett mappán kívül).

### 2026-11-04 – A közzétett app nem töltötte be a határokat
**Mi történt:** inkognitóban a községlista „Betöltés…" maradt, nem volt műholdréteg.
**Megoldás:** az app által használt asseteket meg kell osztani (Assets → asset → SHARE → *Anyone can read*). Az appot nem kell újra közzétenni.
**Tanulság:** közzététel után mindig inkognitóablakban is tesztelni.

### 2026-11-07 – Szkript felülírása a Code Editorban
**Mi történt:** a T03 nyári napkereső kódját a már megnyitott `T03_tiszta_napok` szkriptbe másoltuk be és mentettük (Ctrl+S), így az felülírta a téli napkeresőt. Kétszer is megtörtént.
**Megoldás:** a szkript a GitHubon megvan, újra bemásolható; az Earth Engine a korábbi változatot is őrzi (Revision history). Az új [[U02 Earth Engine szkript futtatasa]] útmutató és a szkriptek fejlécének „Mentés új szkriptként” sora ezért kerül be.
**Tanulság:** minden új szkript előtt NEW → File; mentés előtt a szerkesztő fölötti fül nevét ellenőrizni.

### 2026-11-07 – A 0 érték „hiányzónak” számított
**Mi történt:** a `ee.Algorithms.If(v, v, -999)` a 0-t is hamisnak vette, így havasság nélküli (nyári) napoknál a „havas arány” -101218% lett.
**Megoldás:** `ee.Algorithms.If(ee.Algorithms.IsEqual(v, null), -999, v)`.
**Tanulság:** Earth Engine-ben a null vizsgálatához `IsEqual(v, null)`, ne a puszta értéket használjuk.

### 2026-11-07 – Teljesen felhős felvétel null értéket adott
**Mi történt:** `Number.subtract: Parameter 'left' is required and may not be null` – ha az egész terület felhős, a `reduceRegion` null-t ad.
**Megoldás:** jelzőérték (-999) a nullok helyett, majd szűrés (`gt('st_alj', -900)`).

### 2026-11-07 – A megye keleti széle szürke a T03 térképen
**Mi történt:** a Landsat-hőképeken Gyimes, Úz-völgye és Kászon (a megye keleti szegélye) nincs lefedve, a szürke rész éle egyenes, ferde vonal.
**Ok:** egy Landsat-felvétel kb. 185 km széles; a szomszédos sávot a műhold 7–8 nappal később fényképezi, így azonos napra nem egyesíthető.
**Megoldás:** az appban kiírva (szürke = nincs adat). **Javítás (2026-11-07):** korábban tévesen azt írtuk, hogy a Csíki-medence teljesen lefedett; valójában Csíkszereda is a lefedetlen sávban van. A napkereső a derült arányt csak a lefedett pixelekre számolta, ezért nem szűrte ki a hiányos lefedettségű napokat. Későbbre: MODIS (1 km, a teljes megyét lefedi) vagy a keleti sáv külön napokkal.

### 2026-11-07 – Asset megosztása szkriptből nem megy
**Mi történt:** a `T03_megosztas.js` hibát adott: „Internal error: object not in API" – az `ee.data.setAssetAcl` nem érhető el a Code Editorban.
**Megoldás:** a megosztás kézzel (Assets fül → asset → SHARE → *Anyone can read*); a szkript törölve, az útmutató (U02) leírja a lépéseket.

### 2026-11-07 – Eltűntek a Code Editor oldalpanelei (szkriptlista, Console)
**Mi történt:** böngészőnagyítás (Ctrl + görgő) közben a bal és a jobb oldali panel összecsukódott, csak a szerkesztő és a térkép látszott. A Ctrl+0 (nagyítás visszaállítása) és az F5 (újratöltés) nem állította vissza.
**Megoldás:** a panelek szélén lévő szaggatott függőleges vonalat (a képernyő bal és jobb szélén, kb. a szerkesztő magasságában) kell az egérrel befelé húzni.
**Tanulság:** a Chrome Fordítója (angol → magyar) is zavarhatja az oldalt; az Earth Engine-hez érdemes kikapcsolni (⋮ → „Soha ne fordítsa az angol nyelvet").

### 2026-11-30 – Felülírt Earth Engine-app
- Mi történt: a T01 app forrását a T02 kódja írta felül, két cím ugyanazt mutatta három hétig.
- Megoldás: Apps → a jó app ceruzája → Overwrite with current contents of editor (a jó szkripttel a szerkesztőben) → Update. Frissítés előtt mindig nézd meg az App Details ablak címét és URL-jét.

---
**Kapcsolódó:** [[00 Projektnaplo|Projektnapló]] · [[U02 Earth Engine szkript futtatasa|U02 EE-szkript]] · [[Webes terkep|Webes térkép]]
