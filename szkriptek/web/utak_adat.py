#!/usr/bin/env python3
"""Utak és útjavítások téma adatai a webes térképhez.

Használat:  python3 szkriptek/web/utak_adat.py <muhely-mappa>
Bemenet (a műhelyben, adatok/infrastruktura/hargita/):
  osm/hargita_utak.geojson.zip          – OSM-útvonalak (ref = útszám)
  utjavitasok.json                      – kézzel összeállított útjavítás-projektek
  kozuti_vasuti_szerzodesek_ted.csv     – TED-hirdetmények (forráslinkek, értékek)
  megyei_utugyi_hirek_dokumentumok.csv  – a megyei tanács hírei (forráslinkek)
Kimenet: web/adat/utak.js  (window.HARGITA_UTAK)
Szükséges: shapely, pyproj
"""
import csv, heapq, warnings, json, math, re, sys, unicodedata, zipfile
from pathlib import Path
warnings.filterwarnings('ignore', category=DeprecationWarning)
from shapely.geometry import LineString, MultiLineString, Point, mapping
from shapely.ops import linemerge, substring, transform, nearest_points
from pyproj import Transformer

GYOKER = Path(__file__).resolve().parents[2]
MUHELY = Path(sys.argv[1] if len(sys.argv) > 1 else '/home/claude/muhely')
INF = MUHELY / 'adatok/infrastruktura/hargita'
KI = GYOKER / 'web/adat/utak.js'

fw = Transformer.from_crs(4326, 32635, always_xy=True).transform
bw = Transformer.from_crs(32635, 4326, always_xy=True).transform

def ekezetlen(s):
    return ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if not unicodedata.combining(c))

# --- települések (román név → koordináta) ---
TEL = {}
for f in json.load(open(GYOKER / 'web/adat/telepulesek.geojson', encoding='utf-8'))['features']:
    TEL[ekezetlen(f['properties']['r'])] = (f['geometry']['coordinates'], f['properties']['n'])

def hely(x):
    if isinstance(x, list):
        return tuple(x)
    k = ekezetlen(x)
    if k not in TEL:
        sys.exit('Ismeretlen település: ' + x)
    return tuple(TEL[k][0])

# --- utak ---
z = zipfile.ZipFile(INF / 'osm/hargita_utak.geojson.zip')
U = json.load(z.open(z.namelist()[0]))
UTVONAL = {}   # ref -> [LineString (UTM)]
for f in U['features']:
    for r in (f['properties'].get('ref') or '').replace(' ', '').split(';'):
        if re.fullmatch(r'D[NJ]\d+[A-Z]?', r):
            g = f['geometry']
            parts = [g['coordinates']] if g['type'] == 'LineString' else g['coordinates']
            for c in parts:
                if len(c) > 1:
                    UTVONAL.setdefault(r, []).append(transform(fw, LineString(c)))

def gráf(ref):
    """Csúcsok: kerekített koordináták; élek: szomszédos pontok, hosszal."""
    G = {}
    for ln in UTVONAL[ref]:
        cs = [(round(x, 1), round(y, 1)) for x, y in ln.coords]
        for a, b in zip(cs, cs[1:]):
            if a == b:
                continue
            d = math.dist(a, b)
            G.setdefault(a, {})[b] = d
            G.setdefault(b, {})[a] = d
    # Az OSM-ben az út néha megszakad (pl. kereszteződésnél más útszámot kap):
    # a darabokat a legközelebbi végpontjuknál összekötjük, ha a rés < 500 m.
    while True:
        komp, latott = [], set()
        for n in G:
            if n in latott:
                continue
            c, st = {n}, [n]
            while st:
                for m in G[st.pop()]:
                    if m not in c:
                        c.add(m); st.append(m)
            latott |= c; komp.append(c)
        if len(komp) < 2:
            return G
        legjobb = None
        for i, a in enumerate(komp):
            vegek = [n for n in a if len(G[n]) == 1]
            for b in komp[i + 1:]:
                for x in vegek:
                    for y in b:
                        d = math.dist(x, y)
                        if d < 500 and (legjobb is None or d < legjobb[0]):
                            legjobb = (d, x, y)
        if legjobb is None:
            return G
        d, x, y = legjobb
        G[x][y] = d; G[y][x] = d

def legkozelebbi(G, p):
    return min(G, key=lambda n: (n[0] - p[0]) ** 2 + (n[1] - p[1]) ** 2)

def dijkstra(G, s):
    D, E, q = {s: 0}, {s: None}, [(0, s)]
    while q:
        d, n = heapq.heappop(q)
        if d > D[n]:
            continue
        for m, w in G[n].items():
            if d + w < D.get(m, 1e18):
                D[m] = d + w; E[m] = n; heapq.heappush(q, (d + w, m))
    return D, E

def ut(E, cel):
    p = [cel]
    while E[p[-1]] is not None:
        p.append(E[p[-1]])
    return p[::-1]

def utm(ll):
    return fw(*ll)

def szakasz_geom(s):
    if 'pont_ll' in s:
        return Point(utm(hely(s['pont_ll'])))
    ref = s['ref']
    if ref not in UTVONAL:
        sys.exit('Nincs ilyen út az OSM-ben: ' + ref)
    vonalak = MultiLineString(UTVONAL[ref])
    if s.get('egesz'):
        return linemerge(vonalak)
    if 'pont' in s:
        return nearest_points(vonalak, Point(utm(hely(s['pont']))))[0]
    G = gráf(ref)
    if 'tol' in s:
        a = legkozelebbi(G, nearest_points(vonalak, Point(utm(hely(s['tol']))))[0].coords[0])
        b = legkozelebbi(G, nearest_points(vonalak, Point(utm(hely(s['ig']))))[0].coords[0])
        D, E = dijkstra(G, a)
        if b not in D:
            sys.exit(f'{ref}: nincs összefüggő út {s["tol"]} és {s["ig"]} között')
        return LineString(ut(E, b))
    if 'km0' in s:
        a = legkozelebbi(G, nearest_points(vonalak, Point(utm(hely(s['km0']))))[0].coords[0])
        D, E = dijkstra(G, a)
        veg = max(D, key=D.get)
        teljes = LineString(ut(E, veg))
        return substring(teljes, s['tol_km'] * 1000, min(s['ig_km'] * 1000, teljes.length))
    if 'km0_pont' in s:
        a = legkozelebbi(G, nearest_points(vonalak, Point(utm(hely(s['km0_pont']))))[0].coords[0])
        d = (s['km'] - s['km0_ertek']) * 1000
        cel = hely(s['fel'] if d > 0 else s['le'])
        b = legkozelebbi(G, nearest_points(vonalak, Point(utm(cel)))[0].coords[0])
        D, E = dijkstra(G, a)
        vonal = LineString(ut(E, b))
        return vonal.interpolate(min(abs(d), vonal.length))
    sys.exit('Ismeretlen szakaszmegadás: ' + json.dumps(s))

def kerek(g, tol=0):
    g = transform(bw, g)
    if tol:
        g = g.simplify(tol, preserve_topology=False)
    m = mapping(g)
    def r(c):
        return [round(c[0], 5), round(c[1], 5)] if isinstance(c[0], float) else [r(x) for x in c]
    m['coordinates'] = r(m['coordinates'])
    return m

# --- forráslinkek ---
TED = list(csv.DictReader(open(INF / 'kozuti_vasuti_szerzodesek_ted.csv', encoding='utf-8-sig')))
MEGYE = list(csv.DictReader(open(INF / 'megyei_utugyi_hirek_dokumentumok.csv', encoding='utf-8-sig')))

def forras(fo):
    if 'web' in fo:
        return fo['web'], 'web'
    if 'ted' in fo:
        sor = [r for r in TED if r['datum'] == fo['ted'] and fo.get('q', '') in r['cim']]
        if not sor:
            sys.exit('Nincs TED-sor: ' + json.dumps(fo))
        return sor[0]['url'], 'TED'
    sor = [r for r in MEGYE if r['datum'] == fo['megye'] and r['tipus'] == 'hír' and fo.get('q', '') in r['cim']]
    if not sor:
        sys.exit('Nincs megyei hír: ' + json.dumps(fo))
    return sor[0]['url'], 'Hargita Megye Tanácsa'

def ertek(q):
    sor = [r for r in TED if q in r['cim'] and r['ertek'] and 'supraveghere' not in r['cim']]
    if not sor:
        return None
    # elsőbbség: odaítélés (can-standard) > módosítás (can-modif) > felhívás becsült értéke (cn)
    for tipus in ('can-standard', 'can-modif', 'cn'):
        kesz = [r for r in sor if r['hirdetmeny_tipus'].startswith(tipus)]
        if kesz:
            break
    r = max(kesz, key=lambda r: r['datum'])
    kesz = tipus != 'cn'
    return {'v': round(float(r['ertek'])), 'd': r['datum'], 'b': 0 if kesz else 1}

# --- összeállítás ---
J = json.load(open(INF / 'utjavitasok.json', encoding='utf-8'))
projektek, geo = [], []
for p in J['projektek']:
    esem = []
    for e in sorted(p['esemenyek'], key=lambda e: e['d']):
        u, nev = forras(e['forras'])
        esem.append({'d': e['d'], 'f': e['f'], 'sz': e['sz'], 'u': u, 'fn': nev})
    pr = {k: p[k] for k in ('id', 'cim', 'tipus', 'pontos', 'km', 'leiras')}
    pr['e'] = esem
    pr['utak'] = sorted({s['ref'] for s in p['szakaszok'] if 'ref' in s})
    if p.get('ertek_ted'):
        pr['ertek'] = ertek(p['ertek_ted'])
    hossz = 0
    for s in p['szakaszok']:
        g = szakasz_geom(s)
        if g.geom_type in ('LineString', 'MultiLineString'):
            hossz += g.length
        geo.append({'type': 'Feature', 'properties': {'p': p['id']}, 'geometry': kerek(g, 0.00004)})
    pr['hossz_km'] = round(hossz / 1000, 1)
    projektek.append(pr)

utak, cimkek = [], []
for ref, ls in sorted(UTVONAL.items()):
    g = linemerge(MultiLineString(ls))
    utak.append({'type': 'Feature', 'properties': {'r': ref, 'k': ref[:2], 'h': round(g.length / 1000, 1)},
                 'geometry': kerek(g, 0.00008)})
    # Útszám-feliratok pontként (a kanyargós vonal mentén a felirat nem fér el):
    # kb. 12 km-enként, de két azonos felirat legalább 9 km-re legyen egymástól.
    darabok = sorted(getattr(g, 'geoms', [g]), key=lambda x: -x.length)
    lerakott = []
    for d in darabok:
        if d.length < 3000 and lerakott:
            continue
        n = max(1, round(d.length / 12000))
        for i in range(n):
            pt = d.interpolate((i + 0.5) / n, normalized=True)
            if all(pt.distance(q) > 9000 for q in lerakott):
                lerakott.append(pt)
                cimkek.append({'type': 'Feature', 'properties': {'r': ref, 'k': ref[:2]}, 'geometry': kerek(pt)})

ki = {
    'utak': {'type': 'FeatureCollection', 'features': utak},
    'cimkek': {'type': 'FeatureCollection', 'features': cimkek},
    'szakaszok': {'type': 'FeatureCollection', 'features': geo},
    'projektek': projektek,
    'keszult': '2026-12-02',
}
KI.write_text('window.HARGITA_UTAK=' + json.dumps(ki, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
print(f'{KI}: {KI.stat().st_size/1024:.0f} KB, {len(utak)} út, {len(projektek)} projekt, {len(geo)} szakasz/pont')
for p in projektek:
    print(f"  {p['id']:16} {p['hossz_km']:6} km  {len(p['e'])} esemény  {p.get('ertek')}")
