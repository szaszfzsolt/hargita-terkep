"""Védett területek a webes térképhez: Natura 2000 (ROSCI, ROSPA) és a hazai védettség
(nemzeti park, natúrpark, rezervátum, természeti emlék).
Bemenet: a W02_vedett_teruletek_export.js által a Drive-ra írt GeoJSON (WDPA, Protected Planet).
Kimenet: web/adat/vedett.js  (window.HARGITA_VEDETT = {teruletek, megye, kozseg})
Futtatás a repó gyökeréből:  python3 szkriptek/web/vedett_adat.py ÚTVONAL/W02_vedett_teruletek.geojson
"""
import sys, json, re, pathlib, unicodedata
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from shapely.geometry import shape, mapping
from shapely.ops import unary_union, transform
from shapely.validation import make_valid
from pyproj import Transformer

be = pathlib.Path(sys.argv[1])
ki = pathlib.Path('web/adat/vedett.js')

# Stereo70 (EPSG:3844): területszámításhoz méterben
_t = Transformer.from_crs(4326, 3844, always_xy=True).transform
def km2(g): return transform(_t, g).area / 1e6

def megye_geom():
    m = json.load(open('web/adat/megye.geojson', encoding='utf-8'))
    gs = m['geometries'] if m['type'] == 'GeometryCollection' else [m['geometry']]
    return make_valid(unary_union([shape(g) for g in gs]))
MEGYE = megye_geom()
KOZSEGEK = [(f['properties']['nev_hu'], make_valid(shape(f['geometry'])))
            for f in json.load(open('web/adat/kozsegek.geojson', encoding='utf-8'))['features']]

def norm(s):
    s = unicodedata.normalize('NFKD', s or '').encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()

# ---------------- kategóriák ----------------
# k: sci = Natura 2000 élőhelyvédelmi, spa = Natura 2000 madárvédelmi, np = nemzeti park, pn = natúrpark,
#    rez = rezervátum (természetvédelmi, tudományos, tájvédelmi), em = természeti emlék, mas = egyéb
def kategoria(p):
    d = (p.get('DESIG_ENG') or '') + ' | ' + (p.get('DESIG') or '')
    if re.search(r'Community Importance|Habitats Directive|importan.. comunitar', d, re.I): return 'sci'
    if re.search(r'Special Protection Area|Birds Directive|protec.ie special. avifaunistic', d, re.I): return 'spa'
    if re.search(r'National Park|Parc Na.ional', d, re.I): return 'np'
    if re.search(r'Natural Park|Nature Park|Parc Natural', d, re.I): return 'pn'
    if re.search(r'Reserv|Rezerva', d, re.I): return 'rez'   # a „rezervație/monument – în curs de clarificare” is ide kerül
    if re.search(r'Monument', d, re.I): return 'em'
    return 'mas'

# ---------------- magyar nevek és rövid leírások ----------------
# A Natura 2000-területek kódja és neve: ro.wikipedia „Lista siturilor Natura 2000 în România” (wikiro-adatbázis).
# hu: magyar név (Zsolt nézze át), sz: egy mondat a gyerekeknek. A WDPA-ban a kód nincs benne, ezért a román névvel párosítunk.
N2K = {
    'ROSCI0007': ('Bazinul Ciucului de Jos', 'Alcsíki-medence', 'A medence nedves rétjei, lápjai és az Olt menti élőhelyek védelmére.'),
    'ROSCI0019': ('Calimani Gurghiu', 'Kelemen- és Görgényi-havasok', 'A vulkáni hegyvidék erdei, havasi rétjei és nagyragadozói (medve, farkas, hiúz) védelmére.'),
    'ROSCI0027': ('Cheile Bicazului Hasmas', 'Békás-szoros és Nagy-Hagymás', 'Mészkőszurdokok, sziklagyepek és ritka hegyi növények: itt van a Gyilkos-tó is.'),
    'ROSPA0018': ('Cheile Bicazului Hasmas', 'Békás-szoros és Nagy-Hagymás (madárvédelmi)', 'A szurdok és a Hagymás-hegység sziklákon fészkelő és erdei madarainak védelmére.'),
    'ROSCI0036': ('Cheile Varghisului', 'Vargyas-szoros', 'Mészkőszoros barlangokkal (például az Orbán Balázs-barlang) és denevérekkel.'),
    'ROSPA0027': ('Dealurile Homoroadelor', 'Homoródi-dombvidék (madárvédelmi)', 'Kaszálók, legelők és erdők a Homoródok mentén, a dombvidék madarainak védelmére.'),
    'ROSPA0028': ('Dealurile Tarnavelor si Valea Nirajului', 'Küküllő-menti dombok és a Nyárád völgye (madárvédelmi)', 'Dombvidéki erdők, rétek és gyümölcsösök madarainak védelmére.'),
    'ROSPA0033': ('Depresiunea si Muntii Giurgeului', 'Gyergyói-medence és Gyergyói-havasok (madárvédelmi)', 'A medence nedves rétjei és a környező hegyek madarainak védelmére.'),
    'ROSPA0034': ('Depresiunea si Muntii Ciucului', 'Csíki-medence és Csíki-havasok (madárvédelmi)', 'A medence rétjei, lápjai és a hegyek madarainak védelmére.'),
    'ROSCI0090': ('Harghita Madaras', 'Madarasi-Hargita', 'A Hargita vulkáni gerince: lucfenyvesek, havasi rétek, tőzeglápok és nagyragadozók.'),
    'ROSPA0133': ('Muntii Calimani', 'Kelemen-havasok (madárvédelmi)', 'A Kelemen-havasok erdei és havasi madarainak védelmére.'),
    'ROSCI0113': ('Mlastina dupa Lunca', 'Mlaștina după Luncă (láp)', 'Kis kiterjedésű láp ritka lápi növényekkel.'),
    'ROSCI0323': ('Muntii Ciucului', 'Csíki-havasok', 'A Csíki-havasok erdei, rétjei és patakjai, nagyragadozókkal.'),
    'ROSCI0189': ('Paraul Barlangos', 'Barlangos-patak', 'A patak és völgye élőhelyeinek védelmére.'),
    'ROSCI0357': ('Porumbeni', 'Galambfalva', 'Dombvidéki gyepek és erdők a Nagy-Küküllő mentén.'),
    'ROSCI0241': ('Tinovul Apa Lina Honcsok', 'Honcsok-tőzegláp', 'Tőzegláp tőzegmohával és jégkorszaki maradványnövényekkel.'),
    'ROSCI0243': ('Tinovul de la Dealul Albinelor', 'Tinovul de la Dealul Albinelor (tőzegláp)', 'Tőzegláp tőzegmohával és jégkorszaki maradványnövényekkel.'),
    'ROSCI0244': ('Tinovul de la Fantana Brazilor', 'Tinovul de la Fântâna Brazilor (tőzegláp)', 'Tőzegláp tőzegmohával és jégkorszaki maradványnövényekkel.'),
    'ROSCI0246': ('Tinovul Luci', 'Lucs-tőzegláp', 'Székelyföld egyik legnagyobb tőzeglápja, a Csomád-hegység vulkáni területén.'),
    'ROSCI0248': ('Tinovul Mohos Lacul Sf Ana', 'Mohos-tőzegláp és Szent Anna-tó', 'Két egymásba nőtt kráter a Csomádban: az egyikben tó, a másikban tőzegláp.'),
    'ROSCI0252': ('Toplita Scaunul Rotund Borsec', 'Maroshévíz és a borszéki Kerek-szék', 'Erdők, rétek és sziklás élőhelyek Maroshévíz és Borszék környékén.'),
    'ROSCI0279': ('Borzont', 'Borzont', 'Kisebb élőhelyvédelmi terület.'),
    'ROSCI0327': ('Nemira Lapos', 'Nemere–Lapos', ''),
    'ROSCI0383': ('Raul Tarnava Mare intre Odorheiu Secuiesc si Vanatori', 'A Nagy-Küküllő Székelyudvarhely és Héjjasfalva között', ''),
    'ROSCI0439': ('Valea Chiurutilor', 'Valea Chiuruților', ''),
    'ROSPA0169': ('Tinovul Apa Lina Honcsok', 'Honcsok-tőzegláp (madárvédelmi)', ''),
}
# Hazai védett területek: román név (normalizálva) → magyar név. Ami nincs itt, román néven jelenik meg.
HAZAI_HU = {
    'lacul sfanta ana': 'Szent Anna-tó', 'tinovul mohos': 'Mohos-tőzegláp', 'tinovul luci': 'Lucs-tőzegláp',
    'cheile bicazului': 'Békás-szoros', 'cheile bicazului si lacul rosu': 'Békás-szoros és Gyilkos-tó',
    'parcul national cheile bicazului hasmas': 'Békás-szoros–Nagy-Hagymás Nemzeti Park',
    'parcul national calimani': 'Kelemen-havasi Nemzeti Park',
    'masivul hasmasul mare piatra singuratica hasmasul negru': 'Nagy-Hagymás, Egyes-kő és Fekete-Hagymás',
    'cheile varghisului si pesterile din chei': 'Vargyas-szoros és barlangjai',
    'muntele de sare praid': 'Parajdi Sóhegy', 'dealul firtus': 'Firtos', 'scaunul rotund': 'Kerek-szék (Borszék)',
    'tinovul de la plaiesii de jos': 'Kászonaltízi tőzegláp', 'popasul pasarilor de la sanpaul': 'Homoródszentpáli madárpihenő',
    'mlastina nyirkert': 'Nyírkert-láp', 'piemontul nyires': 'Nyíres', 'mlastina nadas': 'Nádas-láp', 'mlastina benes': 'Benes-láp',
    'mlastina borsaros sancraieni': 'Borsáros-láp (Csíkszentkirály)', 'mlastina budos santimbru': 'Büdös-láp (Csíkszentimre)',
    'poiana narciselor de la vlahita': 'Szentegyházi nárciszos rét', 'dealul melcului': 'Csiga-domb (Korond)',
    'pestera sugau': 'Súgó-barlang', 'piatra soimilor': 'Sólyomkő (Tusnádfürdő)',
    'vulcanii noroiosi de la filias': 'Fiatfalvi sárvulkánok', 'rezervatia geologica de la sancraieni': 'Csíkszentkirályi földtani rezervátum',
    'rezervatia botanica borsec': 'Borszéki növénytani rezervátum', 'lacul dracului': 'Ördög-tó', 'mlastina dupa lunca': 'Mlaștina după Luncă (láp)',
    # Natura 2000-területek, amelyek nincsenek a kódlistában
    'tinovul apa lina honcsok': 'Honcsok-tőzegláp (madárvédelmi)', 'nemira lapos': 'Nemere–Lapos',
    'raul tarnava mare intre odorheiu secuiesc si vanatori': 'A Nagy-Küküllő Székelyudvarhely és Héjjasfalva között',
    'dealurile tarnavei mici biches': 'Kis-Küküllő menti dombok (Bikes)',
}

import vedett_ertekek as VE
def ertekek(kod, nev_ro, k):
    """Mit véd a terület: kiemelések, fajcsoportok, élőhelyek (Natura 2000), ill. típus és leírás (hazai)."""
    if kod and kod in VE.N2K:
        taj, eh, fl = VE.N2K[kod]
        fajok = []
        for sci in [x for x in fl.split('|') if x]:
            if sci in VE.MADAR: hu, w = VE.MADAR[sci]; cs = 'mad'
            elif sci in VE.FAJ: hu, cs, w = VE.FAJ[sci]
            else: raise SystemExit('Ismeretlen faj: ' + sci)
            fajok.append((w, hu, cs, sci))
        kiem, db = [], {}
        for w, hu, cs, sci in sorted(fajok, key=lambda x: -x[0]):
            if w < 3 or len(kiem) >= 5: continue
            if db.get(cs, 0) >= (1 if cs == 'den' else 2 if len({f[2] for f in fajok}) > 1 else 5): continue   # változatosság: csoportonként legfeljebb 2, denevér 1
            if cs == 'den':
                n = sum(1 for f in fajok if f[2] == 'den'); hu = f'denevérek ({n} faj)' if n > 1 else hu
            db[cs] = db.get(cs, 0) + 1; kiem.append([VE.CSOP[cs][0], hu])
        csop = [[VE.CSOP[c][0], VE.CSOP[c][1], [f'{hu} ({sci})' if hu != sci and not hu.startswith(sci) else hu for w, hu, cs, sci in fajok if cs == c]]
                for c in VE.CSOP if any(f[2] == c for f in fajok)]
        return {'taj': taj, 'kiem': kiem, 'csop': csop, 'eh': [e for e in eh.split('|') if e]}
    t = VE.HAZAI.get(norm(nev_ro))
    if t: return {'tip': VE.TIPUS[t[0]][1], 'em': VE.TIPUS[t[0]][0], 'taj': t[1]}
    return None

def n2k_kod(nev, k):
    nn = norm(nev).replace(' sci', '').replace(' spa', '')
    jel = 'ROSCI' if k == 'sci' else 'ROSPA'
    talal = [kod for kod, (ro, _, _) in N2K.items() if kod.startswith(jel) and norm(ro) == nn]
    if not talal:   # részleges egyezés (pl. „Harghita-Mădăraș” vs „Harghita Madaras”)
        talal = [kod for kod, (ro, _, _) in N2K.items() if kod.startswith(jel) and (norm(ro) in nn or nn in norm(ro))]
    return talal[0] if len(talal) == 1 else None

KAT_SZ = {'sci': 'Natura 2000-terület, az élőhelyek és a ritka fajok védelmére (élőhelyvédelmi irányelv).',
          'spa': 'Natura 2000-terület, a madarak védelmére (madárvédelmi irányelv).',
          'np': 'Nemzeti park: nagy, természetközeli terület, a magja szigorúan védett.',
          'pn': 'Natúrpark: táj és hagyományos gazdálkodás együttes védelme.',
          'rez': 'Rezervátum: kisebb, szigorúan védett terület egy különleges élőhely vagy jelenség körül.',
          'em': 'Természeti emlék: egy különleges képződmény (szikla, forrás, fa) védelme.',
          'mas': 'Védett terület.'}

# ---------------- feldolgozás ----------------
src = json.load(open(be, encoding='utf-8'))
teruletek, geomok, hianyzo = [], [], []
for f in src['features']:
    p = f['properties']; k = kategoria(p)
    g = make_valid(shape(f['geometry']))
    if g.is_empty: continue
    nev_ro = p.get('NAME') or p.get('ORIG_NAME') or '?'
    kod = n2k_kod(nev_ro, k) if k in ('sci', 'spa') else None
    if kod: hu, sz = N2K[kod][1], N2K[kod][2]
    else:
        hu = HAZAI_HU.get(norm(nev_ro)); sz = None
        if k in ('sci', 'spa') and not hu: hianyzo.append(nev_ro)
    bent = g.intersection(MEGYE)
    # a megyehatár mentén csak egy keskeny szélével belógó területek (rajzolási pontatlanság) kimaradnak
    if km2(bent) < 1 and km2(bent) < 0.5 * km2(g): continue
    egysz = g.simplify(0.0004, preserve_topology=True)   # kb. 30–45 m
    gj = mapping(egysz)
    gj = json.loads(json.dumps(gj), parse_float=lambda x: round(float(x), 5))
    id_ = len(teruletek)
    teruletek.append({'type': 'Feature', 'id': id_, 'geometry': gj, 'properties': {
        'id': id_, 'k': k, 'kod': kod or '', 'n': hu or nev_ro, 'ro': nev_ro,
        'des': p.get('DESIG') or '', 'iucn': p.get('IUCN_CAT') or '',
        'ev': int(p['STATUS_YR']) if str(p.get('STATUS_YR') or '').isdigit() and int(p['STATUS_YR']) > 0 else None,
        'km': round(km2(g), 1), 'mkm': round(km2(bent), 1),
        'sz': sz or '', 'ksz': KAT_SZ[k], 'kez': p.get('MANG_AUTH') if p.get('MANG_AUTH') not in (None, 'Not Reported') else '',
        'bb': [round(v, 4) for v in g.bounds], 'mv': ertekek(kod, nev_ro, k)}})
    geomok.append((k, g))

def osszeg(kats, terulet):
    gs = [g.intersection(terulet) for k, g in geomok if k in kats]
    return km2(unary_union(gs)) if gs else 0.0

N, H = ('sci', 'spa'), ('np', 'pn', 'rez', 'em', 'mas')
mt = km2(MEGYE)
megye = {'km': round(mt), 'n2k': round(osszeg(N, MEGYE)), 'sci': round(osszeg(('sci',), MEGYE)), 'spa': round(osszeg(('spa',), MEGYE)),
         'hazai': round(osszeg(H, MEGYE)), 'barmi': round(osszeg(N + H, MEGYE))}
kozseg = {}
for nev, kg in KOZSEGEK:
    kt = km2(kg)
    if kt <= 0: continue
    itt = [t['properties']['id'] for t, (k, g) in zip(teruletek, geomok) if g.intersects(kg) and km2(g.intersection(kg)) > 0.05]
    kozseg[nev] = {'n2k': round(osszeg(N, kg) / kt * 100, 1), 'barmi': round(osszeg(N + H, kg) / kt * 100, 1), 't': itt}

# a nagyobbak alul, a kicsik felül rajzolódjanak, és a kicsik kattinthatók maradjanak
teruletek.sort(key=lambda f: -f['properties']['km'])
ki.write_text('window.HARGITA_VEDETT=' + json.dumps({'teruletek': {'type': 'FeatureCollection', 'features': teruletek},
              'megye': megye, 'kozseg': kozseg}, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
print(ki, round(ki.stat().st_size / 1024), 'KB;', len(teruletek), 'terület')
print('Megye:', megye, f"→ Natura 2000: {megye['n2k']/megye['km']*100:.1f}%, bármilyen védettség: {megye['barmi']/megye['km']*100:.1f}%")
from collections import Counter
print('Kategóriák:', Counter(t['properties']['k'] for t in teruletek))
for t in teruletek:
    p = t['properties']; print(f"  {p['k']:4} {p['kod']:10} {p['mkm']:8.1f}/{p['km']:8.1f} km²  {p['n']}  [{p['ro']} · {p['des']}]")
nincs = [t['properties']['n'] for t in teruletek if not t['properties']['mv']]
if nincs: print('ℹ „Mit véd” adat nélkül:', nincs)
if hianyzo: print('⚠ Natura 2000, kód nélkül (nincs a listában):', hianyzo)
