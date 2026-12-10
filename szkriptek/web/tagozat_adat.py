#!/usr/bin/env python3
"""Megszűnő tagozatok: hol szűnt meg (vagy indult) az elemi (előkészítő–IV.) és a felső
tagozat (V–VIII.) településenként, 2016/17–2025/26.

Használat:  python3 szkriptek/web/tagozat_adat.py <muhely-mappa>
Bemenet: <muhely>/adatok/iskolak/hargita/datagov/hargita_elevi_inmatriculati_2015-2025.csv
         (data.gov.ro „Elevi înmatriculați”, SIIIR: egység × szint × tannyelv, tanévenként)
         web/adat/iskolak.js, telepulesek.geojson
Kimenet: web/adat/tagozat.js  (window.HARGITA_TAG)

Két tanév kimarad:
- 2015/16: több tagintézmény diákjai az anyaiskolánál szerepelnek (pl. Kászonújfalu,
  Gyergyóhodos, Csíkpálfalva elemi tagozata), ez hamis megszűnéseket adna;
- 2020/21: a forrás csak az önálló intézmények (PJ) összegét adja.
A községi idősor (1995–2025) a meglévő iskolak.js-ben van (INS TEMPO SCL103D).
"""
import csv, json, sys
from pathlib import Path

GYOKER = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(GYOKER / 'szkriptek/web'))
MUHELY = Path(sys.argv[1] if len(sys.argv) > 1 else '/home/claude/muhely')
SIIIR = MUHELY / 'adatok/iskolak/hargita/datagov/hargita_elevi_inmatriculati_2015-2025.csv'
KI = GYOKER / 'web/adat/tagozat.js'
KIMARAD = {2015, 2020}
SZINT = {'Primar': 'e', 'Gimnazial': 'a'}

import unicodedata, re
def norm(s):
    s = ''.join(c for c in unicodedata.normalize('NFD', (s or '').upper().replace('Ş', 'Ș').replace('Ţ', 'Ț'))
                if not unicodedata.combining(c))
    return re.sub(r'[\s\-]+', ' ', s).strip()

s = (GYOKER / 'web/adat/iskolak.js').read_text(encoding='utf-8')
ISK = json.loads(s[s.index('=') + 1:].rstrip().rstrip(';'))
kod = {str(f['properties']['c']): (f['properties']['k'], f['properties']['t'])
       for f in ISK['egysegek']['features'] if f['properties'].get('c')}
tel_nev = {}
for f in json.load(open(GYOKER / 'web/adat/telepulesek.geojson', encoding='utf-8'))['features']:
    tel_nev.setdefault(norm(f['properties']['r']), []).append((f['properties']['k'], f['properties']['n']))

sorok = list(csv.DictReader(open(SIIIR, encoding='utf-8-sig')))
EVEK = sorted({int(r['ev_tanev_kezdete']) for r in sorok} - KIMARAD)
V, hiany = {}, set()
for r in sorok:
    ev = int(r['ev_tanev_kezdete']); sz = SZINT.get(r['nivel']); n = int(float(r['elevi'] or 0))
    if ev in KIMARAD or not sz or not n:
        continue
    hol = kod.get(r['cod_unitate'])
    if not hol:
        j = tel_nev.get(norm(r['localitate']), [])
        hol = j[0] if len(j) == 1 else None
    if not hol:
        hiany.add(r['localitate']); continue
    x = V.setdefault(hol[0] + '|' + hol[1], {'e': [0] * len(EVEK), 'a': [0] * len(EVEK)})
    x[sz][EVEK.index(ev)] += n
if hiany: print('Nem talált település:', sorted(hiany))

ki = {'keszult': __import__('datetime').date.today().isoformat(), 'evek': EVEK, 'telep': V}
KI.write_text('window.HARGITA_TAG=' + json.dumps(ki, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
for sz, nev in (('a', 'felső tagozat'), ('e', 'elemi')):
    for k, x in sorted(V.items()):
        s_ = x[sz]
        if (s_[0] > 0) != (s_[-1] > 0) or (0 in s_ and any(s_)):
            print(nev, k, s_)
print(len(V), 'település;', KI, KI.stat().st_size, 'bájt')
