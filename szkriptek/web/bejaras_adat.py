#!/usr/bin/env python3
"""Bejárás: minden településről a legközelebbi elemi tagozat (előkészítő–IV.),
felső tagozat (V–VIII.) és líceum úttávolsága, autós menetideje és útvonala.

Használat:
  1. python3 szkriptek/web/bejaras_adat.py jeloltek
       → adatok/kesz/bejaras/jeloltek.json: minden településhez, ahol egy szint
         nincs helyben, légvonalban a 4 legközelebbi (különböző településen levő)
         iskola, amely azt a szintet a 2025/26-os tanévben ténylegesen tanítja
         (iskolak.js n25: ele = előkészítő–IV., alt = V–VIII., lic/pro = líceum).
  2. Az OSRM nyilvános útvonaltervezőjével (router.project-osrm.org, OpenStreetMap
     teljes úthálózata, autós profil) – Zsolt gépének böngészőjéből, mert a
     munkakörnyezetből nem érhető el –:
       /table/v1/driving/<falu>;<jelöltek>?sources=0&annotations=distance,duration
       a legrövidebbre: /route/v1/driving/<falu>;<iskola>?overview=simplified
     Az eredmény: adatok/kesz/bejaras/osrm.json
       {"keszult": "YYYY-MM-DD", "telep": {"<falu index>": {"el": [iskola i, m, s], ...}},
        "geo": {"<falu index>_<iskola i>": "<encoded polyline>"}}
  3. python3 szkriptek/web/bejaras_adat.py
       → web/adat/bejaras.js (window.HARGITA_BEJAR)

A szomszéd megyék iskolái nincsenek a jelöltek közt.
"""
import json, math, sys
from pathlib import Path

GYOKER = Path(__file__).resolve().parents[2]
MAPPA = GYOKER / 'adatok/kesz/bejaras'
KI = GYOKER / 'web/adat/bejaras.js'
SZINTEK = ('el', 'fe', 'li')

def js_betolt(nev):
    s = (GYOKER / 'web/adat' / nev).read_text(encoding='utf-8')
    return json.loads(s[s.index('=') + 1:].rstrip().rstrip(';'))

ISK = js_betolt('iskolak.js')
T = json.load(open(GYOKER / 'web/adat/telepulesek.geojson', encoding='utf-8'))['features']

def kinal(p):
    n = p.get('n25')
    if n:
        k = set()
        if n.get('ele', 0) > 0: k.add('el')
        if n.get('alt', 0) > 0: k.add('fe')
        if n.get('lic', 0) > 0 or n.get('pro', 0) > 0: k.add('li')
        return k
    return {'alt': {'el', 'fe'}, 'ele': {'el'}, 'lic': {'li'}}.get(p['sz'], set())

iskolak = {}
for f in ISK['egysegek']['features']:
    p = f['properties']
    if p.get('all', 1) >= 2 or p['sz'] in ('spec', 'fel', 'post', 'bol'):
        continue
    k = kinal(p)
    if k:
        iskolak[p['i']] = {'k': p['k'], 't': p['t'], 'kin': k, 'c': f['geometry']['coordinates']}
helyben = {(x['k'], x['t'], sz) for x in iskolak.values() for sz in x['kin']}

def legv(a, b):
    return math.hypot((a[0] - b[0]) * math.cos(math.radians(46.4)), a[1] - b[1]) * 111.2

if len(sys.argv) > 1 and sys.argv[1] == 'jeloltek':
    jobs = []
    for j, f in enumerate(T):
        q = f['properties']; c = f['geometry']['coordinates']; cand = {}
        for sz in SZINTEK:
            if (q['k'], q['n'], sz) in helyben: continue
            seen = []
            for i, x in sorted(((i, x) for i, x in iskolak.items() if sz in x['kin']), key=lambda y: legv(c, y[1]['c'])):
                if (x['k'], x['t']) in seen: continue
                seen.append((x['k'], x['t'])); cand.setdefault(i, []).append(sz)
                if len(seen) >= 4: break
        if cand: jobs.append({'j': j, 'key': q['k'] + '|' + q['n'], 'c': c, 'cand': cand})
    MAPPA.mkdir(parents=True, exist_ok=True)
    json.dump(jobs, open(MAPPA / 'jeloltek.json', 'w', encoding='utf-8'), ensure_ascii=False)
    print(len(jobs), 'település,', sum(len(x['cand']) for x in jobs), 'pár')
    sys.exit()

def polyline(s):
    pts, i, lat, lon = [], 0, 0, 0
    while i < len(s):
        v = []
        for _ in range(2):
            r = sh = 0
            while True:
                b = ord(s[i]) - 63; i += 1; r |= (b & 0x1f) << sh; sh += 5
                if b < 0x20: break
            v.append(~(r >> 1) if r & 1 else r >> 1)
        lat += v[0]; lon += v[1]; pts.append([round(lon / 1e5, 5), round(lat / 1e5, 5)])
    return pts

O = json.load(open(MAPPA / 'osrm.json', encoding='utf-8'))
nep = {(f['properties']['k'], f['properties']['n']): f['properties']['b'] for f in js_betolt('nepesseg.js')['falvak']['features']}
ki = {'keszult': O['keszult'], 'telep': {}}
hianyzik = []
for j, f in enumerate(T):
    q = f['properties']; c = f['geometry']['coordinates']; r = O['telep'].get(str(j), {})
    x = {'p': nep.get((q['k'], q['n'])) or 0}  # 2021; ahol nincs adat (néhány lakatlan, tanyás hely): 0
    for sz in SZINTEK:
        if (q['k'], q['n'], sz) in helyben:
            x[sz] = {'km': 0}; continue
        if sz not in r:
            hianyzik.append((q['n'], sz)); continue
        i, m, s = r[sz]; isk = iskolak[i]
        g = polyline(O['geo'][f'{j}_{i}'])
        x[sz] = {'km': round(m / 1000, 1), 'min': max(1, round(s / 60)), 'i': i, 'lv': round(legv(c, isk['c']), 1),
                 'g': [[round(c[0], 5), round(c[1], 5)]] + g + [[round(isk['c'][0], 5), round(isk['c'][1], 5)]]}
    ki['telep'][q['k'] + '|' + q['n']] = x
KI.write_text('window.HARGITA_BEJAR=' + json.dumps(ki, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
if hianyzik: print('Nincs eredmény:', hianyzik)
for sz in SZINTEK:
    l = [(v[sz]['km'], v['p'], k) for k, v in ki['telep'].items() if sz in v and v[sz]['km'] > 0]
    ossz = sum(p for _, p, _ in l)
    print(sz, len(l), 'település', ossz, 'lakos; súlyozott átlag', round(sum(km * p for km, p, _ in l) / max(ossz, 1), 1),
          'km; legtávolabb:', sorted(l, reverse=True)[:5])
print(KI, KI.stat().st_size // 1024, 'KB')
