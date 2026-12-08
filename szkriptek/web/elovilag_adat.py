"""Élővilág téma a webes térképhez: GBIF-megfigyelések (megye) és az iNaturalist-projekt (Bögöz).

Bemenet (adatok/kesz/elovilag/, a GitHub Actions tölti le, lásd szkriptek/gbif/):
  gbif_hargita.csv.gz, gbif_fajnevek_hu.csv, gbif_iucn.csv, gbif_adatkeszletek.csv, gbif_meta.json
  inat_bogoz-kozseg-elovilaga.json
  + web/adat/vedett.js (a Natura 2000-területek és fajlistáik), web/adat/kozsegek.geojson
Kimenet:
  web/adat/elovilag.js      (window.HARGITA_ELO)  – az Élővilág témához
  web/adat/elovilag_ved.js  (window.HARGITA_ELO_VED) – a Védett területek „Mit véd?” ablakához
Futtatás a repó gyökeréből:  python3 szkriptek/web/elovilag_adat.py

Adatvédelem, természetvédelem:
- A megyei megfigyeléseket kb. 2 km-es négyzetekbe összesítjük, pontokat nem közlünk
  (a ritka fajok, pl. orchideák, ragadozómadár-fészkek helye így nem olvasható ki).
- A bögözi iskolai projektet (5–8. osztályos diákok) kb. 250 m-es négyzetekben mutatjuk;
  a megfigyelők nevét nem töltjük le, a fotóknál csak a licenc által előírt szerzőmegjelölés látszik.
"""
import csv, gzip, json, math, os, re, sys
from collections import Counter, defaultdict
from shapely.geometry import shape, Point, box
from shapely.prepared import prep

E = 'adatok/kesz/elovilag'
INAT = os.path.join(E, 'inat_bogoz-kozseg-elovilaga.json')
KI = 'web/adat/elovilag.js'
KI_VED = 'web/adat/elovilag_ved.js'

# Négyzetháló fokban (46,6° szélességen 1° hosszúság ≈ 76,5 km, 1° szélesség ≈ 111,2 km)
MEGYEI = (0.026, 0.018)      # ≈ 2,0 × 2,0 km
BOGOZI = (0.00327, 0.00225)  # ≈ 250 × 250 m
X0, Y0 = 24.80, 46.05        # a háló kezdőpontja (a megye DNy-i sarkán kívül)
MAX_BIZONYTALANSAG = 5000    # m; ennél pontatlanabb helyű GBIF-rekord kimarad

CSOPORTOK = [  # kulcs, emoji, név
    ('nov', '🌿', 'Növények'), ('gom', '🍄', 'Gombák'), ('rov', '🦋', 'Rovarok'), ('pok', '🕷', 'Pókok és rokonaik'),
    ('mad', '🐦', 'Madarak'), ('eml', '🦊', 'Emlősök'), ('ket', '🐸', 'Kétéltűek'), ('hul', '🦎', 'Hüllők'),
    ('hal', '🐟', 'Halak'), ('csi', '🐌', 'Csigák, kagylók'), ('zuz', '🌱', 'Mohák, zuzmók'), ('egy', '🔹', 'Egyéb')]


def csoport_gbif(r):
    k, ph, c = r['kingdom'], r['phylum'], r['class']
    if k == 'Fungi':
        return 'zuz' if c == 'Lecanoromycetes' else 'gom'
    if k == 'Plantae':
        return 'zuz' if ph in ('Bryophyta', 'Marchantiophyta', 'Anthocerotophyta') else 'nov'
    return {'Insecta': 'rov', 'Arachnida': 'pok', 'Aves': 'mad', 'Mammalia': 'eml', 'Amphibia': 'ket',
            'Squamata': 'hul', 'Testudines': 'hul', 'Actinopterygii': 'hal', 'Teleostei': 'hal',
            'Gastropoda': 'csi', 'Bivalvia': 'csi'}.get(c, 'egy')


def csoport_inat(m):
    return {'Plantae': 'nov', 'Fungi': 'gom', 'Insecta': 'rov', 'Arachnida': 'pok', 'Aves': 'mad',
            'Mammalia': 'eml', 'Amphibia': 'ket', 'Reptilia': 'hul', 'Actinopterygii': 'hal',
            'Mollusca': 'csi'}.get(m.get('csoport'), 'egy')


def cella(lon, lat, d):
    return (math.floor((lon - X0) / d[0]), math.floor((lat - Y0) / d[1]))


def cella_poli(i, j, d):
    x, y = X0 + i * d[0], Y0 + j * d[1]
    k = lambda v: round(v, 5)
    return [[[k(x), k(y)], [k(x + d[0]), k(y)], [k(x + d[0]), k(y + d[1])], [k(x), k(y + d[1])], [k(x), k(y)]]]


def js_betolt(ut):
    s = open(ut, encoding='utf-8').read()
    return json.loads(s[s.index('=') + 1:].strip().rstrip(';'))


def nagybetu(s):
    return s[:1].upper() + s[1:] if s else s


# A GBIF magyar köznapi neveinek javítása, pótlása (a leggyakoribb fajoknál átnézve, 2026-12-08).
# A régi kódolású forrásokból û, õ érkezik ű, ő helyett: ezt minden névben javítjuk.
NEV_JAVITAS = {
    'Streptopelia decaocto': 'Balkáni gerle', 'Phaseolus vulgaris': 'Veteménybab',
    'Erigeron canadensis': 'Kanadai betyárkóró', 'Bassia scoparia': 'Seprűparéj',
    'Xanthium orientale': 'Keleti szerbtövis', 'Reynoutria bohemica': 'Cseh óriáskeserűfű',
    'Lonicera xylosteum': 'Ükörkelonc', 'Lycium barbarum': 'Közönséges ördögcérna',
    'Geranium pratense': 'Réti gólyaorr', 'Harmonia axyridis': 'Harlekinkatica',
    'Ambrosia artemisiifolia': 'Ürömlevelű parlagfű', 'Decticus verrucivorus': 'Szemölcsevő szöcske',
    'Digitalis grandiflora': 'Sárga gyűszűvirág', 'Carlina acaulis': 'Szártalan bábakalács',
    'Zootoca vivipara': 'Elevenszülő gyík', 'Polyommatus icarus': 'Közönséges boglárka',
    'Vaccinium myrtillus': 'Fekete áfonya', 'Chamaenerion angustifolium': 'Erdei deréce',
    'Urtica dioica': 'Nagy csalán', 'Leucanthemum rotundifolium': 'Kereklevelű margitvirág',
}

# A GBIF-ből magyar név nélkül jött, gyakoribb vagy védett fajok (2026-12-08, kézi pótlás; csak biztos nevek)
NEV_POTLAS = {
    'Picea abies': 'Közönséges lucfenyő',
    'Pinus sylvestris': 'Erdei fenyő',
    'Pinus mugo': 'Törpefenyő',
    'Juniperus communis': 'Közönséges boróka',
    'Sambucus nigra': 'Fekete bodza',
    'Plantago major': 'Nagy útifű',
    'Lamium album': 'Fehér árvacsalán',
    'Lamium galeobdolon': 'Sárga árvacsalán',
    'Petasites albus': 'Fehér acsalapu',
    'Filipendula vulgaris': 'Koloncos legyezőfű',
    'Melampyrum sylvaticum': 'Erdei csormolya',
    'Geranium phaeum': 'Fodros gólyaorr',
    'Silene flos-cuculi': 'Kakukkszegfű',
    'Bistorta officinalis': 'Kígyógyökerű keserűfű',
    'Coronilla varia': 'Tarka koronafürt',
    'Sorbus aucuparia': 'Madárberkenye',
    'Epipactis atrorubens': 'Vörösbarna nőszőfű',
    'Prunus padus': 'Zselnicemeggy',
    'Lysimachia vulgaris': 'Közönséges lizinka',
    'Astrantia major': 'Nagy völgycsillag',
    'Viscaria vulgaris': 'Enyves szegfű',
    'Scabiosa ochroleuca': 'Vajszínű ördögszem',
    'Stellaria graminea': 'Pázsitos csillaghúr',
    'Hypopitys monotropa': 'Fenyőspárga',
    'Linaria vulgaris': 'Közönséges gyújtoványfű',
    'Gentiana utriculosa': 'Hólyagos tárnics',
    'Trifolium alpestre': 'Bérci here',
    'Viburnum lantana': 'Ostorménfa',
    'Mentha longifolia': 'Lómenta',
    'Euphorbia amygdaloides': 'Erdei kutyatej',
    'Neottia ovata': 'Tojásdad békakonty',
    'Silene latifolia': 'Fehér mécsvirág',
    'Aconitum lycoctonum': 'Farkasölő sisakvirág',
    'Artemisia vulgaris': 'Fekete üröm',
    'Trifolium montanum': 'Hegyi here',
    'Viola tricolor': 'Vadárvácska',
    'Epipactis palustris': 'Mocsári nőszőfű',
    'Datura stramonium': 'Csattanó maszlag',
    'Primula elatior': 'Sudár kankalin',
    'Prunella grandiflora': 'Nagyvirágú gyíkfű',
    'Prunus spinosa': 'Kökény',
    'Cirsium rivulare': 'Csermelyaszat',
    'Verbascum nigrum': 'Fekete ökörfarkkóró',
    'Potentilla erecta': 'Vérontó pimpó',
    'Aquilegia vulgaris': 'Közönséges harangláb',
    'Cornus sanguinea': 'Veresgyűrű som',
    'Rubus idaeus': 'Málna',
    'Hepatica nobilis': 'Nemes májvirág',
    'Polygala major': 'Nagy pacsirtafű',
    'Vicia sylvatica': 'Erdei bükköny',
    'Ribes alpinum': 'Havasi ribiszke',
    'Dactylorhiza majalis': 'Széleslevelű ujjaskosbor',
    'Epilobium hirsutum': 'Borzas füzike',
    'Pteridium aquilinum': 'Saspáfrány',
    'Myosotis scorpioides': 'Mocsári nefelejcs',
    'Myosotis sylvatica': 'Erdei nefelejcs',
    'Polygonum aviculare': 'Madárkeserűfű',
    'Cirsium vulgare': 'Lándzsás aszat',
    'Galium boreale': 'Északi galaj',
    'Daphne cneorum': 'Henye boroszlán',
    'Lycopus europaeus': 'Vízi peszérce',
    'Impatiens noli-tangere': 'Erdei nebáncsvirág',
    'Tragopogon orientalis': 'Keleti bakszakáll',
    'Orchis militaris': 'Vitézkosbor',
    'Viola odorata': 'Illatos ibolya',
    'Viola hirta': 'Borzas ibolya',
    'Hypericum maculatum': 'Pettyes orbáncfű',
    'Calamagrostis epigejos': 'Siskanádtippan',
    'Arctium lappa': 'Közönséges bojtorján',
    'Rumex obtusifolius': 'Réti lórom',
    'Artemisia absinthium': 'Fehér üröm',
    'Scirpus sylvaticus': 'Erdei káka',
    'Gymnocarpium dryopteris': 'Közönséges tölgyespáfrány',
    'Asplenium viride': 'Zöld fodorka',
    'Asplenium trichomanes': 'Aranyos fodorka',
    'Saxifraga paniculata': 'Fürtös kőtörőfű',
    'Homogyne alpina': 'Havasi papsapka',
    'Humulus lupulus': 'Komló',
    'Pilosella officinarum': 'Ezüstös hölgymál',
    'Quercus robur': 'Kocsányos tölgy',
    'Barbarea vulgaris': 'Közönséges borbálafű',
    'Hedera helix': 'Közönséges borostyán',
    'Anemone sylvestris': 'Erdei szellőrózsa',
    'Gentiana pneumonanthe': 'Kornistárnics',
    'Agrimonia eupatoria': 'Közönséges párlófű',
    'Carduus acanthoides': 'Útszéli bogáncs',
    'Huperzia selago': 'Részeg korpafű',
    'Dipsacus fullonum': 'Erdei mácsonya',
    'Orobanche lutea': 'Sárga vajvirág',
    'Centaurea scabiosa': 'Vastövű imola',
    'Urtica urens': 'Apró csalán',
    'Tilia cordata': 'Kislevelű hárs',
    'Solanum lycopersicum': 'Paradicsom',
    'Chaerophyllum hirsutum': 'Szőrös baraboly',
    'Cypripedium calceolus': 'Boldogasszony papucsa',
    'Amanita rubescens': 'Piruló galóca',
    'Amanita pantherina': 'Párducgalóca',
    'Boletus edulis': 'Ízletes vargánya',
    'Helix pomatia': 'Éti csiga',
    'Unio crassus': 'Tompa folyamkagyló',
    'Gryllus campestris': 'Mezei tücsök',
    'Macroglossum stellatarum': 'Kacsafarkú szender',
    'Coenonympha pamphilus': 'Kis ökörszemlepke',
    'Lycaena phlaeas': 'Közönséges tűzlepke',
    'Maculinea arion': 'Nagyfoltú hangyaboglárka',
    'Maculinea alcon': 'Szürkés hangyaboglárka',
    'Arctia caja': 'Közönséges medvelepke',
    'Iphiclides podalirius': 'Kardoslepke',
    'Ochlodes venata': 'Erdei busalepke',
    'Deilephila elpenor': 'Szőlőszender',
    'Phalera bucephala': 'Holdfoltos púposszövő',
    'Ladoga camilla': 'Kis lonclepke',
    'Melitaea athalia': 'Közönséges tarkalepke',
    'Mellicta athalia': 'Közönséges tarkalepke',
    'Lysandra coridon': 'Ezüstös boglárka',
    'Lysandra bellargus': 'Csillogó boglárka',
    'Cyaniris semiargus': 'Mezei boglárka',
    'Erebia medusa': 'Tavaszi szerecsenlepke',
    'Clossiana dia': 'Kis gyöngyházlepke',
    'Fabriciana adippe': 'Ibolyás gyöngyházlepke',
    'Platycnemis pennipes': 'Széleslábú szitakötő',
    'Culex pipiens': 'Dalos szúnyog',
    'Carabus coriaceus': 'Bőrfutrinka',
    'Calliptamus italicus': 'Olasz sáska',
    'Agrotis segetum': 'Vetési bagolylepke',
    'Phylloscopus sibillatrix': 'Sisegő füzike',
    'Lacerta viridis': 'Zöld gyík',
    'Myotis bechsteinii': 'Nagyfülű denevér',
}
NEV_JAVITAS = {**NEV_POTLAS, **NEV_JAVITAS}


def nev_javit(sci, hu):
    if sci in NEV_JAVITAS:
        return NEV_JAVITAS[sci]
    return (hu or '').replace('û', 'ű').replace('õ', 'ő').replace('Û', 'Ű').replace('Õ', 'Ő')


# ---------- közös ----------
KOZSEGEK = [(f['properties']['nev_hu'], prep(shape(f['geometry'])), shape(f['geometry']))
            for f in json.load(open('web/adat/kozsegek.geojson', encoding='utf-8'))['features']]


def kozseg_itt(lon, lat):
    p = Point(lon, lat)
    for n, pg, g in KOZSEGEK:
        if pg.contains(p):
            return n
    return None


VED = js_betolt('web/adat/vedett.js')


def ved_fajok(p):
    """A „Mit véd?” fajlistájának tudományos nevei (a zárójelekből)."""
    out = []
    for cs in (p.get('mv') or {}).get('csop', []):
        for t in cs[2]:
            m = re.search(r'\(([A-Z][a-z]+ [a-z\-]+)', t)
            if m:
                out.append((m.group(1), t.split(' (')[0], cs[0]))
    return out


VEDETT_NEVEK = {sci for f in VED['teruletek']['features'] for sci, _, _ in ved_fajok(f['properties'])}

# ---------- GBIF (megye) ----------
def gbif():
    ut = os.path.join(E, 'gbif_hargita.csv.gz')
    if not os.path.exists(ut):
        print('Nincs GBIF-adat, kimarad:', ut)
        return None, None
    hu = {}
    if os.path.exists(os.path.join(E, 'gbif_fajnevek_hu.csv')):
        for r in csv.DictReader(open(os.path.join(E, 'gbif_fajnevek_hu.csv'), encoding='utf-8')):
            hu[r['species']] = r['hu']
    iucn = {}   # globális IUCN-kategória fajonként (szkriptek/gbif/gbif_iucn.py)
    if os.path.exists(os.path.join(E, 'gbif_iucn.csv')):
        for r in csv.DictReader(open(os.path.join(E, 'gbif_iucn.csv'), encoding='utf-8')):
            if r['iucn'] not in ('', 'LC', 'NE', 'DD', 'NA'):
                iucn[r['species']] = r['iucn']
    meta = json.load(open(os.path.join(E, 'gbif_meta.json'), encoding='utf-8'))
    adatk = list(csv.DictReader(open(os.path.join(E, 'gbif_adatkeszletek.csv'), encoding='utf-8')))

    faj_n, faj_ev, faj_cs, faj_iucn = Counter(), {}, {}, {}
    cell_faj = defaultdict(Counter)
    cell_n, cell_cs = Counter(), defaultdict(Counter)
    koz_n, koz_faj, koz_cs = Counter(), defaultdict(set), defaultdict(Counter)
    pontok = []   # (lon, lat, species, ev) a védett területekhez
    ev_n, kimaradt = Counter(), 0
    for r in csv.DictReader(gzip.open(ut, 'rt', encoding='utf-8')):
        u = r['coordinateUncertaintyInMeters']
        if u and float(u) > MAX_BIZONYTALANSAG:
            kimaradt += 1
            continue
        lon, lat = float(r['decimalLongitude']), float(r['decimalLatitude'])
        cs = csoport_gbif(r)
        sp = r['species']
        ev = int(r['year']) if r['year'] else None
        c = cella(lon, lat, MEGYEI)
        cell_n[c] += 1
        cell_cs[c][cs] += 1
        k = kozseg_itt(lon, lat)
        if k:
            koz_n[k] += 1
            koz_cs[k][cs] += 1
        if ev:
            ev_n[ev] += 1
        if sp:
            faj_n[sp] += 1
            faj_cs[sp] = cs
            if sp in iucn:
                faj_iucn[sp] = iucn[sp]
            elif r['iucnRedListCategory'] not in ('', 'LC', 'NE', 'DD', 'NA'):
                faj_iucn[sp] = r['iucnRedListCategory']
            if ev:
                faj_ev[sp] = max(faj_ev.get(sp, 0), ev)
            cell_faj[c][sp] += 1
            if k:
                koz_faj[k].add(sp)
            if sp in VEDETT_NEVEK:
                pontok.append((lon, lat, sp, ev))

    # fajok indexe gyakoriság szerint
    fajlista = sorted(faj_n, key=lambda s: -faj_n[s])
    idx = {s: i for i, s in enumerate(fajlista)}
    fajok = [[s, nagybetu(nev_javit(s, hu.get(s, ''))), faj_cs[s], faj_n[s], faj_ev.get(s, 0), faj_iucn.get(s, ''),
              1 if s in VEDETT_NEVEK else 0] for s in fajlista]
    feats, cfajok = [], []
    for ci, c in enumerate(sorted(cell_n)):
        fl = sorted(cell_faj[c].items(), key=lambda x: -x[1])
        cfajok.append([[idx[s], n] for s, n in fl])
        feats.append({'type': 'Feature', 'id': ci, 'geometry': {'type': 'Polygon', 'coordinates': cella_poli(*c, MEGYEI)},
                      'properties': {'id': ci, 'n': cell_n[c], 'f': len(fl), 'cs': dict(cell_cs[c])}})
    kozseg = {k: {'n': koz_n[k], 'f': len(koz_faj[k]), 'cs': dict(koz_cs[k]),
                  'top': [idx[s] for s in sorted(koz_faj[k], key=lambda s: -faj_n[s])[:12]]} for k in koz_n}

    # védett területek: a „Mit véd?” fajaiból melyiket figyelték meg a területen belül
    ved = {}
    for f in VED['teruletek']['features']:
        p = f['properties']
        lista = ved_fajok(p)
        if not lista:
            continue
        g = prep(shape(f['geometry']))
        bb = p['bb']
        talalt = defaultdict(lambda: [0, 0])
        nevek = {sci for sci, _, _ in lista}
        for lon, lat, sp, ev in pontok:
            if sp in nevek and bb[0] <= lon <= bb[2] and bb[1] <= lat <= bb[3] and g.contains(Point(lon, lat)):
                t = talalt[sp]; t[0] += 1; t[1] = max(t[1], ev or 0)
        ved[p['id']] = {'osszes': len(nevek),
                        'talalt': sorted([[sp, next(h for s, h, _ in lista if s == sp), next(e for s, _, e in lista if s == sp), n, ev]
                                          for sp, (n, ev) in talalt.items()], key=lambda x: -x[3])}
    dsz = sum(1 for a in adatk if int(a['rekord']) > 0)
    out = {'meta': {'letoltve': meta['letoltve'], 'rekord': sum(cell_n.values()), 'kimaradt_pontatlan': kimaradt,
                    'faj': len(fajlista), 'adatkeszlet': dsz, 'idezes': meta['idezes'],
                    'top_adatk': [[a['cim'], int(a['rekord']), a['licenc']] for a in adatk[:8]],
                    'evek': sorted(ev_n.items())},
           'fajok': fajok, 'racs': {'type': 'FeatureCollection', 'features': feats}, 'cfajok': cfajok,
           'kozseg': kozseg}
    print(f'GBIF: {out["meta"]["rekord"]} rekord ({kimaradt} pontatlan kimaradt), {len(fajlista)} faj, '
          f'{len(feats)} négyzet, {len(kozseg)} község, {len(ved)} védett terület fajlistával')
    return out, ved


# ---------- iNaturalist: Bögöz ----------
def bogoz():
    if not os.path.exists(INAT):
        print('Nincs iNaturalist-adat, kimarad:', INAT)
        return None
    d = json.load(open(INAT, encoding='utf-8'))
    ms = [m for m in d['megfigyelesek'] if m['lat'] is not None]
    taxon = {}
    for m in ms:
        t = taxon.setdefault(m['taxon_id'], {'sci': m['tud_nev'] or '–', 'hu': nagybetu(m['hu_nev']) or ('' if m['tud_nev'] else 'Még azonosítatlan'), 'rang': m['rang'],
                                            'cs': csoport_inat(m), 'n': 0, 'kut': 0, 'kep': None})
        t['n'] += 1
        if m['minoseg'] == 'research':
            t['kut'] += 1
        # kép: a kutatási szintű megfigyelés első fotója az elsőbb, licenccel
        if m['fotok'] and m['fotok'][0]['licenc'] and (t['kep'] is None or (m['minoseg'] == 'research' and not t['kep'][2])):
            f = m['fotok'][0]
            # A szerző nevét (diák felhasználóneve) nem vesszük át: a CC BY(-NC) 4.0 szerint a szerzőmegjelölés
            # a forrásra mutató linkkel is teljesíthető, a név a megfigyelés iNaturalist-oldalán látszik.
            t['kep'] = [f['url'], f['licenc'], m['minoseg'] == 'research', m['link']]
    tl = sorted(taxon, key=lambda k: -taxon[k]['n'])
    idx = {k: i for i, k in enumerate(tl)}
    taxonok = [[taxon[k]['sci'], taxon[k]['hu'], taxon[k]['cs'], taxon[k]['n'], taxon[k]['kut'],
                taxon[k]['rang'], taxon[k]['kep']] for k in tl]
    cell = defaultdict(Counter)
    for m in ms:
        cell[cella(m['lon'], m['lat'], BOGOZI)][m['taxon_id']] += 1
    feats, cfaj = [], []
    for ci, c in enumerate(sorted(cell)):
        fl = sorted(cell[c].items(), key=lambda x: -x[1])
        cfaj.append([[idx[t], n] for t, n in fl])
        feats.append({'type': 'Feature', 'id': ci, 'geometry': {'type': 'Polygon', 'coordinates': cella_poli(*c, BOGOZI)},
                      'properties': {'id': ci, 'n': sum(cell[c].values()), 'f': len(fl)}})
    fajszint = [k for k in tl if taxon[k]['rang'] in ('species', 'subspecies', 'variety', 'form', 'hybrid')]
    honap = Counter((m['datum'] or '')[:7] for m in ms if m['datum'])
    kozsegben = Counter(kozseg_itt(m['lon'], m['lat']) or 'a községen kívül' for m in ms)
    out = {'projekt': d['projekt'], 'letoltve': d['letoltve'], 'n': len(ms),
           'kutatasi': sum(1 for m in ms if m['minoseg'] == 'research'),
           'faj': len(fajszint), 'taxon': len(tl),
           'cs': dict(Counter(csoport_inat(m) for m in ms)),
           'honap': sorted(honap.items()), 'hol': kozsegben.most_common(),
           'elsok': [], 'taxonok': taxonok, 'racs': {'type': 'FeatureCollection', 'features': feats}, 'cfaj': cfaj,
           'bb': [min(m['lon'] for m in ms), min(m['lat'] for m in ms), max(m['lon'] for m in ms), max(m['lat'] for m in ms)]}
    print(f'Bögöz: {len(ms)} megfigyelés, {len(fajszint)} faj ({len(tl)} taxon), {len(feats)} négyzet; hol: {kozsegben.most_common(4)}')
    return out


def main():
    g, ved = gbif()
    b = bogoz()
    out = {'csoportok': CSOPORTOK, 'gbif': g, 'bogoz': b}
    with open(KI, 'w', encoding='utf-8') as f:
        f.write('window.HARGITA_ELO=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print(KI, os.path.getsize(KI) // 1024, 'KB')
    if True:
        ved = ved or {}
        with open(KI_VED, 'w', encoding='utf-8') as f:
            f.write('window.HARGITA_ELO_VED=' + json.dumps({'letoltve': g['meta']['letoltve'] if g else '', 'ter': ved},
                                                           ensure_ascii=False, separators=(',', ':')) + ';\n')
        print(KI_VED, os.path.getsize(KI_VED) // 1024, 'KB')


if __name__ == '__main__':
    main()
