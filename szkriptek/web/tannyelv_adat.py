#!/usr/bin/env python3
"""Tannyelv: a magyar és a román tannyelvű óvodások, diákok száma községenként és
településenként, 2015/16–2025/26, összevetve a 2021-es népszámlálás nemzetiségi
és anyanyelvi adataival.

Használat:  python3 szkriptek/web/tannyelv_adat.py <muhely-mappa>
Bemenet (a műhelyben):
  adatok/iskolak/hargita/datagov/hargita_elevi_inmatriculati_2015-2025.csv
      data.gov.ro „Elevi înmatriculați” (SIIIR): egység × szint × tannyelv, tanévenként
  adatok/demografia/hargita/nepszamlalas_2021/hargita_csv/
      tabel-2-02-…__tab-2-2-2.csv (nemzetiség), tabel-2-03-…__tab-2-3-2.csv (anyanyelv)
  web/adat/iskolak.js, kozsegek.geojson, telepulesek.geojson
Kimenet: web/adat/tannyelv.js  (window.HARGITA_TNY)

A 2020/21-es tanév kimarad: abban az évben a forrás csak az önálló intézmények
(PJ) összegét adja, a tagintézményekét nem, így a község nem állapítható meg.
"""
import csv, json, re, sys, unicodedata
from pathlib import Path

GYOKER = Path(__file__).resolve().parents[2]
MUHELY = Path(sys.argv[1] if len(sys.argv) > 1 else '/home/claude/muhely')
SIIIR = MUHELY / 'adatok/iskolak/hargita/datagov/hargita_elevi_inmatriculati_2015-2025.csv'
N21 = MUHELY / 'adatok/demografia/hargita/nepszamlalas_2021/hargita_csv'
KI = GYOKER / 'web/adat/tannyelv.js'

SZINT = {'Preșcolar': 'ovo', 'Primar': 'ele', 'Gimnazial': 'alt', 'Liceal': 'lic', 'Profesional': 'lic'}
SZ_SOR = ['ovo', 'ele', 'alt', 'lic']   # a kimenet tömbjeinek sorrendje; a 'mind' ezek összege

def norm(s):
    s = ''.join(c for c in unicodedata.normalize('NFD', (s or '').upper().replace('Ş', 'Ș').replace('Ţ', 'Ț'))
                if not unicodedata.combining(c))
    s = re.sub(r'^(JUDETUL\s+)?(MUNICIPIUL|ORAS|COMUNA)\s+', '', s.strip())
    return re.sub(r'[\s\-]+', ' ', s).strip()

def szam(x):
    x = (x or '').strip()
    return 0 if x in ('-', '', '*') else int(float(x))

def js(nev):
    s = (GYOKER / 'web/adat' / nev).read_text(encoding='utf-8')
    return json.loads(s[s.index('=') + 1:].rstrip().rstrip(';'))

KOZ = json.load(open(GYOKER / 'web/adat/kozsegek.geojson', encoding='utf-8'))['features']
KOZ_RO = {norm(f['properties']['nev_ro']): f['properties']['nev_hu'] for f in KOZ}
TEL = json.load(open(GYOKER / 'web/adat/telepulesek.geojson', encoding='utf-8'))['features']
tel_nev = {}
for f in TEL:
    tel_nev.setdefault(norm(f['properties']['r']), []).append((f['properties']['k'], f['properties']['n']))

ISK = js('iskolak.js')
kod = {}   # SIIIR-kód -> (község, település, iskola index)
for f in ISK['egysegek']['features']:
    p = f['properties']
    if p.get('c'):
        kod[str(p['c'])] = (p['k'], p['t'], p['i'])

# --- SIIIR: egység × szint × tannyelv ---
koz = {}    # község -> év -> szint -> [magyar, román, más]
tel = {}    # (község, település) -> szint -> [h, r, o]  (csak a legutóbbi tanév)
egys = {}   # iskola index -> [h, r, o] (legutóbbi tanév)
nem_talalt = {}
sorok = list(csv.DictReader(open(SIIIR, encoding='utf-8-sig')))
EVEK = sorted({int(r['ev_tanev_kezdete']) for r in sorok} - {2020})
UTOLSO = EVEK[-1]
def nyelv(l):
    l = l.lower()
    return 0 if 'maghiar' in l else 1 if 'român' in l else 2
for r in sorok:
    ev = int(r['ev_tanev_kezdete']); sz = SZINT.get(r['nivel']); n = int(float(r['elevi'] or 0))
    if ev == 2020 or not sz or not n:
        continue
    hol = kod.get(r['cod_unitate'])
    if not hol:
        jel = tel_nev.get(norm(r['localitate']), [])
        if len(jel) == 1:
            hol = jel[0] + (None,)
    if not hol:
        nem_talalt[(r['localitate'], r['denumire_unitate'])] = nem_talalt.get((r['localitate'], r['denumire_unitate']), 0) + n
        continue
    k, t, i = hol; ny = nyelv(r['limba_predare'])
    koz.setdefault(k, {}).setdefault(ev, {}).setdefault(sz, [0, 0, 0])[ny] += n
    if ev == UTOLSO:
        tel.setdefault((k, t), {}).setdefault(sz, [0, 0, 0])[ny] += n
        if i is not None:
            egys.setdefault(i, [0, 0, 0])[ny] += n
if nem_talalt:
    print('Nem talált egységek (diák):', sorted(nem_talalt.items(), key=lambda x: -x[1])[:15])

# --- népszámlálás 2021: nemzetiség, anyanyelv ---
def kozseg_sor(fajl):
    ki = {}
    for r in csv.reader(open(N21 / fajl, encoding='utf-8-sig')):
        if r and norm(r[0]) in KOZ_RO and KOZ_RO[norm(r[0])] not in ki:
            ki[KOZ_RO[norm(r[0])]] = r
    hiany = set(KOZ_RO.values()) - set(ki)
    if hiany: print(fajl, 'hiányzó községek:', sorted(hiany))
    return ki
NEMZ = kozseg_sor('tabel-2-02-1-si-tabel-2-02-2__tab-2-2-2.csv')
ANY = kozseg_sor('tabel-2-03-1-si-tabel-2-03-2__tab-2-3-2.csv')
def nep(r):
    # [összes, román, magyar, roma, nincs adat]; a többi nemzetiség/nyelv: össz − (ezek)
    return [szam(r[1]), szam(r[2]), szam(r[3]), szam(r[4]), szam(r[24])]

ki = {'keszult': __import__('datetime').date.today().isoformat(), 'evek': EVEK, 'szintek': SZ_SOR, 'kozseg': {}, 'telep': {}, 'egys': {}}
for k in sorted(KOZ_RO.values()):
    d = koz.get(k, {})
    ki['kozseg'][k] = {
        'd': {str(ev): [d.get(ev, {}).get(sz, [0, 0, 0]) for sz in SZ_SOR] for ev in EVEK if ev in d},
        'nemz': nep(NEMZ[k]) if k in NEMZ else None,
        'any': nep(ANY[k]) if k in ANY else None}
for (k, t), d in tel.items():
    ki['telep'][k + '|' + t] = [d.get(sz, [0, 0, 0]) for sz in SZ_SOR]
ki['egys'] = {str(i): v for i, v in egys.items()}
KI.write_text('window.HARGITA_TNY=' + json.dumps(ki, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')

# összefoglaló
def ossz(ev, sz=None):
    s = [0, 0, 0]
    for k, d in koz.items():
        for z, v in d.get(ev, {}).items():
            if sz in (None, z):
                s = [a + b for a, b in zip(s, v)]
    return s
for ev in (EVEK[0], UTOLSO):
    print(ev, 'mind', ossz(ev), {sz: ossz(ev, sz) for sz in SZ_SOR})
print('települések iskolával:', len(tel), '; egységek:', len(egys), ';', KI, KI.stat().st_size // 1024, 'KB')
