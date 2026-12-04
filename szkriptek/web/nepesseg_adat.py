#!/usr/bin/env python3
"""Népesség téma adatai a webes térképhez (2011-es és 2021-es népszámlálás, INS TEMPO).

Használat:  python3 szkriptek/web/nepesseg_adat.py <muhely-mappa>
Bemenet (a műhelyben, adatok/demografia/hargita/):
  nepszamlalas_2021/hargita_csv/  – 1.22 (falvanként), 1.6.2 (születési hely), 2.4.2 (vallás),
                                    5.29 (aktivitás), 5.30 (ágazatok), 7.12 (lakások)
  nepszamlalas_2011/hargita_csv/  – lakónépesség falvanként, Tab13 (vallás)
  tempo/POP107D_*.csv             – állandó lakcímes népesség településenként (2022. jan. 1.)
és a térkép saját adatai (web/adat/kozsegek.geojson, telepulesek.geojson), valamint
web/adat/kozlekedes.js (utak, vasútállomások) az elérhetőségi összefüggéshez.
Kimenet: web/adat/nepesseg.js  (window.HARGITA_NEP)
"""
import csv, json, math, re, sys, unicodedata, warnings
from pathlib import Path
warnings.filterwarnings('ignore')
from shapely.geometry import shape, Point
from shapely.ops import transform
from pyproj import Transformer

GYOKER = Path(__file__).resolve().parents[2]
MUHELY = Path(sys.argv[1] if len(sys.argv) > 1 else '/home/claude/muhely')
DEM = MUHELY / 'adatok/demografia/hargita'
N21 = DEM / 'nepszamlalas_2021/hargita_csv'
N11 = DEM / 'nepszamlalas_2011/hargita_csv'
KI = GYOKER / 'web/adat/nepesseg.js'
fw = Transformer.from_crs(4326, 32635, always_xy=True).transform

def norm(s):
    s = ''.join(c for c in unicodedata.normalize('NFD', s.upper()) if not unicodedata.combining(c))
    s = re.sub(r'^(JUDETUL\s+)?(MUNICIPIUL|ORAS|COMUNA)\s+', '', s.strip())
    return re.sub(r'[\s\-]+', ' ', s).strip()

def szam(x):
    x = (x or '').strip()
    if x in ('-', ''):
        return 0
    if x == '*':          # titkosított kis szám (1–2 fő): 0-nak vesszük
        return 0
    return float(x)

def sorok(fajl):
    return list(csv.reader(open(fajl, encoding='utf-8-sig')))

# --- a térkép községei és falvai ---
KOZ = json.load(open(GYOKER / 'web/adat/kozsegek.geojson', encoding='utf-8'))['features']
TEL = json.load(open(GYOKER / 'web/adat/telepulesek.geojson', encoding='utf-8'))['features']
KOZ_RO = {norm(f['properties']['nev_ro']): f['properties']['nev_hu'] for f in KOZ}
HU_RO = {f['properties']['nev_hu']: norm(f['properties']['nev_ro']) for f in KOZ}

def kozseg_sor(fajl, nevoszlop, kezdo=0):
    """{község magyar neve: sor} a táblából, a községek nevei alapján."""
    ki = {}
    for r in sorok(fajl)[kezdo:]:
        if len(r) <= nevoszlop:
            continue
        k = norm(r[nevoszlop])
        if k in KOZ_RO and KOZ_RO[k] not in ki:
            ki[KOZ_RO[k]] = r
    hiany = set(HU_RO) - set(ki)
    if hiany:
        print(f'  {Path(fajl).name}: hiányzó községek: {sorted(hiany)}')
    return ki

kozseg = {hu: {} for hu in HU_RO}

# 1.22: lakónépesség 2021 (községi összeg) és falvanként
F21 = {}
akt = None
for r in sorok(N21 / 'tabel-1-22__tab-1-22-rpl2021.csv'):
    if len(r) > 3 and r[0] == 'HARGHITA' and r[3].strip():
        if not r[2].startswith('  '):
            akt = KOZ_RO.get(norm(r[2]))
            if akt:
                kozseg[akt]['n21'] = int(szam(r[3]))
            continue
        if akt:
            F21[(akt, norm(r[2]))] = None if r[3].strip() == '*' else int(szam(r[3]))
# 2011: lakónépesség falvanként
F11 = {}
akt, bent = None, False
for r in sorok(N11 / 'rpl-2011-populatia-pe-categorii-de-localitati__pop-pe-categ-de-localitati.csv')[4:]:
    if not r or not r[0].strip():
        continue
    t = r[0]; beh = len(t) - len(t.lstrip())
    if t.strip() == 'HARGHITA':
        bent = True; continue
    if not bent:
        continue
    if beh == 2 and t.strip() not in ('A. MUNICIPII SI ORASE', 'B. COMUNE'):
        break
    if beh == 3:
        akt = KOZ_RO.get(norm(t))
        if akt:
            kozseg[akt]['n11'] = int(szam(r[1]))
        continue
    if beh >= 6 and akt:
        F11[(akt, norm(t))] = None if '*' in r[1] else int(szam(r[1]))

# TEMPO POP107D: állandó lakcímes népesség 2022. jan. 1.
for r in csv.reader(open(next((DEM / 'tempo').glob('POP107D_*.csv')), encoding='utf-8-sig'), skipinitialspace=True):
    if len(r) > 6 and r[0] == 'Total' and r[1] == 'Total' and r[4] == 'Anul 2022':
        k = KOZ_RO.get(norm(re.sub(r'^\d+\s+', '', r[3])))
        if k:
            kozseg[k]['dom22'] = int(float(r[6]))

# TEMPO POP201D, POP206D: élveszületések, halálozások (lakcím szerint) 2005–2025; POP107D: lakcímes népesség jan. 1.
# 2005-től, mert 2002–2004-ben 9 község vált ki, és előtte az anyaközség számaiban vannak.
SZH_EV0, SZH_EV1 = 2005, 2025
def tempo_ev(kod, ertekoszlop, szuro=lambda r: True):
    ki = {}
    for r in csv.reader(open(next((DEM / 'tempo').glob(kod + '_*.csv')), encoding='utf-8-sig'), skipinitialspace=True):
        if len(r) <= ertekoszlop or not szuro(r): continue
        ev = re.search(r'Anul (\d{4})', ','.join(r))
        k = next((KOZ_RO.get(norm(re.sub(r'^\d+\s+', '', x))) for x in r if re.match(r'^\d{5,6}\s', x)), None)
        if ev and k and SZH_EV0 <= int(ev.group(1)) <= SZH_EV1 + 1:
            ki.setdefault(k, {})[int(ev.group(1))] = int(float(r[ertekoszlop]))
    return ki
SZUL = tempo_ev('POP201D', 4); HAL = tempo_ev('POP206D', 4)
DOM = tempo_ev('POP107D', 6, lambda r: r[0] == 'Total' and r[1] == 'Total')
for k in kozseg:
    evek = range(SZH_EV0, SZH_EV1 + 1)
    kozseg[k]['szh'] = {'ev0': SZH_EV0, 'sz': [SZUL[k].get(e) for e in evek], 'h': [HAL[k].get(e) for e in evek],
                        'd': [DOM[k].get(e) for e in evek]}   # d: lakcímes népesség az év elején

# népszámlálás: korcsoportok (0–4, 5–9, …, 80–84, 85+), 2011: Tab3 „Ambele sexe”, 2021: 1.3.2
for k, r in kozseg_sor(N21 / 'tabel-1-03-1-3-1-si-1-03-2__tab-1-03-2-rpl2021.csv', 0).items():
    kozseg[k]['kor21'] = [int(szam(x)) for x in r[2:20]]
akt = None
for r in sorok(N11 / 'sr-tab-3__sheet1.csv'):
    if not r: continue
    if r[0].strip() and not r[1].strip():
        akt = KOZ_RO.get(norm(r[0]))
    elif akt and r[0].strip() == 'Ambele sexe' and 'kor11' not in kozseg[akt]:
        kozseg[akt]['kor11'] = [int(szam(x)) for x in r[2:20]]

# 1.6.2: születési hely
for k, r in kozseg_sor(N21 / '1-06-1-06-1-si-1-06-2__tab-1-6-2.csv', 0).items():
    kozseg[k]['szul'] = {'helyben': szam(r[2]), 'megye': szam(r[3]), 'mas_megye': szam(r[6]), 'kulfold': szam(r[9])}

# 2.4.2: vallás 2021, Tab13: vallás 2011
VALLAS = {2: 'ortodox', 3: 'római katolikus', 4: 'református', 10: 'unitárius'}
for k, r in kozseg_sor(N21 / 'tabel-2-04-1-si-tabel-2-04-2__tab-2-4-2.csv', 0).items():
    ossz = szam(r[1]); v = {n: szam(r[i]) for i, n in VALLAS.items()}
    v['görögkatolikus'] = szam(r[6])
    v['neoprotestáns, más'] = sum(szam(r[i]) for i in (5, 7, 8, 9, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20))
    v['nincs vallása'] = sum(szam(r[i]) for i in (21, 22, 23))
    v['nem válaszolt'] = szam(r[24])
    kozseg[k]['vallas'] = {n: int(x) for n, x in v.items()}
for k, r in kozseg_sor(N11 / 'sr-tab-13__sheet1.csv', 0).items():
    kozseg[k]['vallas11'] = {n: int(szam(r[i])) for i, n in VALLAS.items()}
    kozseg[k]['vallas11']['össz'] = int(szam(r[1]))

# 5.29: aktivitás, 5.30: ágazatok (a településsorok a C oszlopban)
for k, r in kozseg_sor(N21 / 'tabel-5-29__tabel-5-29.csv', 2).items():
    kozseg[k]['akt'] = {'ossz': szam(r[3]), 'aktiv': szam(r[4]), 'fogl': szam(r[5]), 'munkan': szam(r[6]),
                        'tanulo': szam(r[8]), 'nyugdij': szam(r[9]), 'haztart': szam(r[10])}
for k, r in kozseg_sor(N21 / 'tabel-5-30__tabel-5-30.csv', 2).items():
    c = [szam(x) for x in r[3:23]]
    kozseg[k]['agazat'] = {'fogl': c[0], 'mezo': c[1], 'ipar': c[2] + c[3] + c[4] + c[5], 'epito': c[6],
                           'kereskedelem': c[7] + c[8] + c[9], 'kozszolg': c[15] + c[16] + c[17],
                           'egyeb_szolg': c[10] + c[11] + c[12] + c[13] + c[14] + c[18] + c[19]}

# 7.12: lakások
for k, r in kozseg_sor(N21 / 'rpl2021-tabel-7-12__tab-7-12.csv', 0).items():
    kozseg[k]['lakas'] = {'ossz': szam(r[3]), 'lakott': szam(r[4]), 'szoba': szam(r[6]), 'terulet': szam(r[9])}

# --- mutatók községenként ---
for k, d in kozseg.items():
    n = d.get('n21') or 0
    m = {}
    if d.get('dom22') and n:
        m['rejt'] = round((d['dom22'] - n) / d['dom22'] * 100, 1)       # lakcím van, de nem itt él
    if d.get('lakas'):
        L = d['lakas']; m['ures'] = round((L['ossz'] - L['lakott']) / L['ossz'] * 100, 1)
        m['lakter'] = round(L['terulet'] / n, 1) if n else None          # lakószoba-terület / fő (m²)
    if d.get('agazat') and d['agazat']['fogl']:
        A = d['agazat']; f = A['fogl']
        m['mezo'] = round(A['mezo'] / f * 100, 1)
        m['ipar'] = round((A['ipar'] + A['epito']) / f * 100, 1)
        m['szolg'] = round((A['kereskedelem'] + A['kozszolg'] + A['egyeb_szolg']) / f * 100, 1)
    if d.get('akt') and d['akt']['ossz']:
        a = d['akt']; m['fogl'] = round(a['fogl'] / a['ossz'] * 100, 1)
    if d.get('szul') and n:
        s = d['szul']; m['mashol'] = round((s['mas_megye'] + s['kulfold']) / n * 100, 1)
        m['kulf'] = round(s['kulfold'] / n * 100, 1)
    if d.get('vallas'):
        v = {x: y for x, y in d['vallas'].items() if x not in ('nem válaszolt',)}
        fo = max(v, key=v.get); valaszolt = sum(v.values())
        m['vfo'] = fo; m['vszaz'] = round(v[fo] / valaszolt * 100, 1) if valaszolt else 0
    if d.get('kor21'):
        c = d['kor21']; gy, ak, id_ = sum(c[0:3]), sum(c[3:13]), sum(c[13:])
        m['elt'] = round((gy + id_) / ak * 100, 1)        # eltartottsági ráta: (0–14 + 65+) / 15–64
        m['idx'] = round(id_ / gy * 100) if gy else None  # öregedési index: 65+ / 0–14
        m['id65'] = round(id_ / sum(c) * 100, 1)
    if d.get('akt') and d['akt']['fogl']:
        m['nyfo'] = round(d['akt']['nyugdij'] / d['akt']['fogl'], 2)   # nyugdíjas egy foglalkoztatottra
    S = d.get('szh')
    if S:   # 10 év átlaga (2016–2025), ezer lakcímes lakosra
        i = [j for j in range(len(S['sz'])) if SZH_EV0 + j >= SZH_EV1 - 9 and S['sz'][j] is not None and S['h'][j] is not None and S['d'][j]]
        sz = sum(S['sz'][j] for j in i); h = sum(S['h'][j] for j in i); dd = sum(S['d'][j] for j in i)
        m['szr'] = round(sz / dd * 1000, 1); m['hr'] = round(h / dd * 1000, 1); m['ter'] = round((sz - h) / dd * 1000, 1)
    if d.get('n11') and n:
        m['valt'] = round((n - d['n11']) / d['n11'] * 100, 1)
    d['m'] = m

# --- falvak: 2011 → 2021, elérhetőség ---
K = json.loads(re.sub(r'^window\.HARGITA_KOZL=|;\s*$', '', (GYOKER / 'web/adat/kozlekedes.js').read_text(encoding='utf-8')))
def utm_geom(g):
    return transform(fw, shape(g))
dn = [utm_geom(f['geometry']) for f in K['utak']['features'] if f['properties']['k'] == 'DN']
allomas = [Point(fw(*f['geometry']['coordinates'])) for f in K['allomasok']['features']]
varos = [(Point(fw(*f['geometry']['coordinates'])), f['properties']['n']) for f in TEL if f['properties']['rang'] == 2]
from shapely.ops import unary_union
DN = unary_union(dn)

falvak, kimaradt = [], []
for f in TEL:
    p = f['properties']; kozhu = p['k']; ro = norm(p['r'])
    kulcs = (kozhu, ro)
    n21, n11 = F21.get(kulcs), F11.get(kulcs)
    pt = Point(fw(*f['geometry']['coordinates']))
    vt = min(varos, key=lambda v: v[0].distance(pt))
    rec = {'n': p['n'], 'r': p['r'], 'k': kozhu, 'v': p['rang'], 'a': n11, 'b': n21,
           'dv': round(vt[0].distance(pt) / 1000, 1), 'vn': vt[1],
           'dn': round(DN.distance(pt) / 1000, 1),
           'da': round(min(a.distance(pt) for a in allomas) / 1000, 1)}
    if n11 and n21 is not None:
        rec['c'] = round((n21 - n11) / n11 * 100, 1)
        rec['gy'] = 1 if abs(rec['c']) >= 50 and n11 >= 50 else 0   # gyanús: közigazgatási változás lehet
    if n21 is None and n11 is None:
        kimaradt.append(p['n'])
    falvak.append({'type': 'Feature', 'geometry': f['geometry'], 'properties': rec})
print(f'  falvak: {len(falvak)}, ebből 2011-es és 2021-es adattal: {sum(1 for f in falvak if "c" in f["properties"])}; adat nélkül: {kimaradt}')

# --- elérhetőség és népességváltozás (városok nélkül, a gyanús esetek és az 50 fő alatti falvak nélkül) ---
minta = [f['properties'] for f in falvak if 'c' in f['properties'] and f['properties']['v'] < 2
         and not f['properties']['gy'] and f['properties']['a'] >= 50]
def savok(kulcs, hatarok, cimkek):
    ki = []
    for (a, b), c in zip(hatarok, cimkek):
        x = [m for m in minta if a <= m[kulcs] < b]
        if x:
            ossz11 = sum(m['a'] for m in x); ossz21 = sum(m['b'] for m in x)
            ki.append({'c': c, 'db': len(x), 'valt': round((ossz21 - ossz11) / ossz11 * 100, 1),
                       'nott': sum(1 for m in x if m['c'] > 0)})
    return ki
osszefugges = {
    'varos': savok('dv', [(0, 5), (5, 10), (10, 20), (20, 999)], ['5 km-en belül', '5–10 km', '10–20 km', '20 km-nél messzebb']),
    'dn': savok('dn', [(0, 1), (1, 5), (5, 999)], ['1 km-en belül', '1–5 km', '5 km-nél messzebb']),
    'allomas': savok('da', [(0, 2), (2, 10), (10, 999)], ['2 km-en belül', '2–10 km', '10 km-nél messzebb']),
    'minta': len(minta),
}

ki = {
    'kozseg': {k: {'n11': d.get('n11'), 'n21': d.get('n21'), 'dom22': d.get('dom22'), 'm': d['m'],
                   'szul': d.get('szul'), 'vallas': d.get('vallas'), 'vallas11': d.get('vallas11'),
                   'agazat': d.get('agazat'), 'akt': d.get('akt'), 'lakas': d.get('lakas'),
                   'szh': d.get('szh'), 'kor11': d.get('kor11'), 'kor21': d.get('kor21')} for k, d in kozseg.items()},
    'falvak': {'type': 'FeatureCollection', 'features': falvak},
    'osszefugges': osszefugges,
    'megye': {'n11': 310867, 'n21': 291950, 'dom22': sum(d.get('dom22') or 0 for d in kozseg.values()),
              'szh': {x: [sum(d['szh'][x][j] or 0 for d in kozseg.values()) for j in range(SZH_EV1 - SZH_EV0 + 1)] for x in ('sz', 'h', 'd')} | {'ev0': SZH_EV0},
              'kor11': [sum(d['kor11'][j] for d in kozseg.values()) for j in range(18)],
              'kor21': [sum(d['kor21'][j] for d in kozseg.values()) for j in range(18)]},
}
KI.write_text('window.HARGITA_NEP=' + json.dumps(ki, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
M = ki['megye']; c = M['kor21']; S = M['szh']
print(f'  megye: kor11 {sum(M["kor11"])}, kor21 {sum(c)}; eltartottság {round((sum(c[:3])+sum(c[13:]))/sum(c[3:13])*100,1)}%, öregedési index {round(sum(c[13:])/sum(c[:3])*100)}')
print(f'  születések: {S["sz"]}\n  halálozások: {S["h"]}')
print(f'{KI}: {KI.stat().st_size/1024:.0f} KB')
print('  összefüggés:', json.dumps(osszefugges, ensure_ascii=False))
