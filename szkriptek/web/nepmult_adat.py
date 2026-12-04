"""A nyomtatható községlap népesség-idősora és 1910-es felekezeti adatai -> web/adat/nepmult.js

Forrás: Varga E. Árpád, Erdély etnikai és felekezeti statisztikája 1850–2002 (a műhelyben:
adatok/demografia/hargita/varga_1850_2002/hretn02.pdf és hrfel02.pdf).
A mai községeket a mai falvaik összegéből számolja (a falvak listája: web/adat/nepesseg.js),
így a 2002 után kivált községek is helyes idősort kapnak.

Futtatás:  python3 szkriptek/web/nepmult_adat.py <muhely-mappa>
"""
import csv, json, os, re, subprocess, sys, tempfile, unicodedata
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from varga_parse import beolvas, norm

ALAP = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
muhely = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/muhely'
vdir = os.path.join(muhely, 'adatok/demografia/hargita/varga_1850_2002')
tmp = tempfile.mkdtemp()
def szoveg(nev):
    ki = os.path.join(tmp, nev + '.txt')
    subprocess.run(['pdftotext', '-layout', os.path.join(vdir, nev + '.pdf'), ki], check=True)
    return ki
ETN = beolvas(szoveg('hretn02'))
FEL = beolvas(szoveg('hrfel02'))

s = open(os.path.join(ALAP, 'web/adat/nepesseg.js'), encoding='utf-8').read()
NEP = json.loads(s[s.index('{'):s.rindex('}') + 1])
falvak = {}
for f in NEP['falvak']['features']:
    falvak.setdefault(f['properties']['k'], []).append(f['properties'])

def parja(E, f, szigoru=True):
    jel = [(e, t) for e in E for t in e['telep'] if norm(t['ro']) == norm(f['r']) or norm(t['hu']) == norm(f['n'])]
    ketto = [x for x in jel if norm(x[1]['ro']) == norm(f['r']) and norm(x[1]['hu']) == norm(f['n'])] or jel
    if len(ketto) > 1:  # azonos nevű falvak (Bucsin): a község neve dönt
        k = [x for x in ketto if norm(x[0]['hu']) == norm(f['k'])]
        ketto = k or ketto
    if len(ketto) != 1:
        if not szigoru: return None
        raise SystemExit(f"Nincs egyértelmű párja: {f['k']} / {f['n']} ({len(ketto)})")
    return ketto[0][1]

FOEVEK = [1850, 1880, 1890, 1900, 1910, 1920, 1930, 1941, 1956, 1966, 1977, 1992, 2002]
FEL_OSZL = ['össz', 'ortodox', 'görögkatolikus', 'római katolikus', 'református', 'evangélikus', 'unitárius', 'izraelita']
# --- nemzetiségi és felekezeti idősor (Varga 1850–2002 + népszámlálás 2011, 2021) ---
def ertek(t):
    """Egy Varga-cella számként; None = nincs adat. 943+4847* (magyar + székely) összeadva."""
    t = t.strip()
    if t in ('.', ''): return None
    if t in ('-', '[.]'): return 0          # [.] = 2002-ben adatvédelmi okból nem közölt kis szám (legfeljebb 4–5 fő)
    t = re.sub(r'\([a-z]\)$', '', t)
    if t.startswith('('): return None          # zárójeles: csak tájékoztató, nem a mai községhez számolt
    t = t.replace('*', '').replace('[', '').replace(']', '')
    try: return sum(int(x) for x in t.split('+') if x)
    except ValueError: return None

ETN_ELONY = ['n', 'b', 'a', '']   # nemzetiség, ha van; különben a kiigazított, végül az eredeti anyanyelvi adat
def etn_sor(r):
    sor = next(r['v'][s] for s in ETN_ELONY if s in r['v'])
    c = [ertek(x) for x in sor[1:11]] + [None] * 10
    ossz, rom, mag, nem, egy, cig = c[0], c[1], c[2], c[3], c[4], c[6]
    if None in (ossz, rom, mag, nem, egy): return None
    if len(sor) > 7 and sor[7].startswith('[') and sor[7] != '[.]': cig = 0   # 1890: [ ] = az 1893-as cigányösszeírás, nem része az összegnek
    cig = cig or 0
    return [mag, rom, nem, cig, egy - cig, 0]            # magyar, román, német, cigány, egyéb, nincs adat
def fel_sor(r):
    c = [ertek(x) for x in r['sor'][1:10]] + [None] * 10
    ossz, ort, gk, rk, ref, ev, unit, izr, egy = c[:9]
    if None in (ossz, rk, ref, unit, ort): return None
    return [rk, ref, unit, ort, gk or 0, (ev or 0) + (izr or 0) + (egy or 0), 0, 0]  # +nincs vallása, nem válaszolt

EVEK = {etn_sor: {1850, 1880, 1890, 1900, 1910, 1920, 1930, 1941, 1956, 1966, 1977, 1992, 2002},
        fel_sor: {1850, 1857, 1869, 1880, 1890, 1900, 1910, 1930, 1941, 1992, 2002}}   # a lábjegyzetek évszámai (1948, 1980) nem népszámlálások
def letezik(t, ev):
    """Önálló település volt-e már ebben az évben? Az utóbb kivált falvak (pl. Kecsed, Szencsed, Csaracsó) korábbi lakói
    abban a faluban vannak, amelyből kiváltak, ezért a lefedettségbe csak az első önálló (nem zárójeles) évüktől számítanak."""
    evek = [e for e, r in t['adat'].items() if not r['zar']]
    return bool(evek) and min(evek) <= ev
def lefedettseg(tl, van, ev):
    ref = sum(t['adat'].get(2002, {}).get('n', 0) for t in tl if letezik(t, ev)) or 1
    return sum(t['adat'].get(2002, {}).get('n', 0) for t in van) / ref
def idosor(E, tl, egyseg, fv):
    """Évenkénti vektor: a Varga-egység „Összesen” sorából, ha a mai község azonos vele; különben a falvak összegéből (≥97%-os lefedettség)."""
    ki = []
    if egyseg:
        e = egyseg[0]
        for ev in sorted(set(e['ossz']) & EVEK[fv]):
            r = e['ossz'][ev]
            if r['zar']: continue
            v = fv(r)
            if v and sum(v): ki.append([ev] + v)
        return ki
    tl = [t for t in tl if t]
    evek = sorted({ev for t in tl for ev in t['adat']} & EVEK[fv])
    for ev in evek:
        van, osszeg = [], None
        for t in tl:
            r = t['adat'].get(ev)
            if not r or r['zar']: continue
            v = fv(r)
            if v is None: continue
            van.append(t)
            osszeg = v if osszeg is None else [a + b for a, b in zip(osszeg, v)]
        if osszeg and lefedettseg(tl, van, ev) >= 0.97: ki.append([ev] + osszeg)
    return ki

def ro_norm(s):
    s = ''.join(c for c in unicodedata.normalize('NFD', s.upper()) if not unicodedata.combining(c))
    s = re.sub(r'^(JUDETUL\s+)?(MUNICIPIUL|ORAS|COMUNA)\s+', '', s.strip())
    return re.sub(r'[\s\-]+', ' ', s).strip()
KOZ_RO = {ro_norm(f['properties']['nev_ro']): f['properties']['nev_hu']
          for f in json.load(open(os.path.join(ALAP, 'web/adat/kozsegek.geojson'), encoding='utf-8'))['features']}
def cenzus(fajl):
    ki = {}
    for r in csv.reader(open(os.path.join(muhely, 'adatok/demografia/hargita', fajl), encoding='utf-8-sig')):
        k = KOZ_RO.get(ro_norm(r[0])) if r else None
        if k and k not in ki:
            c = []
            for x in r[1:]:
                x = x.strip()
                if x in ('-', '*', ''): c.append(0); continue
                try: c.append(int(float(x)))
                except ValueError: break            # a sor végén ismét a név áll
            ki[k] = (c + [0] * 24)[:24]
    assert len(ki) == 67, (fajl, len(ki))
    return ki
def c_etn(c):   # c[0] = összes, c[1] = román, c[2] = magyar, c[3] = roma, c[5] = német, c[23] = nincs adat
    return [c[2], c[1], c[5], c[3], c[0] - c[1] - c[2] - c[3] - c[5] - c[23], c[23]]
def c_fel(c, uj):  # c[1] ortodox, c[2] r. kat., c[3] ref., c[5] g. kat., c[9] unit.; 2011: 20 vallástalan, 21 ateista, 22 nincs adat; 2021: +22 agnosztikus, 23 nincs adat
    nincs = c[20] + c[21] + (c[22] if uj else 0); nv = c[23] if uj else c[22]
    ismert = c[1] + c[2] + c[3] + c[5] + c[9]
    return [c[2], c[3], c[9], c[1], c[5], c[0] - ismert - nincs - nv, nincs, nv]
N2011, N2021 = 'nepszamlalas_2011/hargita_csv/', 'nepszamlalas_2021/hargita_csv/'
CENZ = {'etn11': {k: c_etn(v) for k, v in cenzus(N2011 + 'sr-tab-8__sheet1.csv').items()},
        'etn21': {k: c_etn(v) for k, v in cenzus(N2021 + 'tabel-2-02-1-si-tabel-2-02-2__tab-2-2-2.csv').items()},
        'fel11': {k: c_fel(v, False) for k, v in cenzus(N2011 + 'sr-tab-13__sheet1.csv').items()},
        'fel21': {k: c_fel(v, True) for k, v in cenzus(N2021 + 'tabel-2-04-1-si-tabel-2-04-2__tab-2-4-2.csv').items()}}
for nev, osszes in (('etn11', 310867), ('etn21', 291950), ('fel11', 310867), ('fel21', 291950)):
    s_ = sum(sum(v) for v in CENZ[nev].values())
    print(f'  {nev}: {s_} fő (megye: {osszes})')

ki, figy, modszer = {}, [], {}
for kozseg, fl in sorted(falvak.items()):
    tl = [parja(ETN, f) for f in fl]
    ref = sum(t['adat'].get(2002, {}).get('n', 0) for t in tl) or 1
    sor, hiany = [], []
    egyseg = [e for e in ETN if e['ossz'] and {id(t) for t in e['telep']} == {id(t) for t in tl}]
    if egyseg:  # a mai község = Varga egysége: az ő „Összesen” sora a hiteles (benne a máshol számolt tanyák is)
        e = egyseg[0]
        for ev in FOEVEK:
            if ev in e['ossz']: sor.append([ev, e['ossz'][ev]['n']])
            else: hiany.append(ev)
        modszer[kozseg] = 'egység'
    else: modszer[kozseg] = 'falvak'
    for ev in ([] if egyseg else FOEVEK):
        van = [t for t in tl if ev in t['adat'] and not t['adat'][ev]['zar']]
        if van and lefedettseg(tl, van, ev) >= 0.97:
            sor.append([ev, sum(t['adat'][ev]['n'] for t in van)])
        else:
            hiany.append(ev)
    # 1910-es felekezetek a falvak összegéből
    f10 = None
    tf = [t for t in (parja(FEL, f, False) for f in fl) if t]
    lef10 = sum(t['adat'].get(2002, {}).get('n', 0) for t in tf if 1910 in t['adat']) / ref
    if tf and lef10 >= 0.9:
        f10 = {k: 0 for k in FEL_OSZL}
        for t in tf:
            r = t['adat'].get(1910)
            if not r: continue
            for i, k in enumerate(FEL_OSZL):
                v = r['sor'][1 + i].strip('()') if len(r['sor']) > 1 + i else '-'
                f10[k] += int(v) if v.isdigit() else 0
        if not f10['össz']: f10 = None
    hiany = [e for e in hiany if sor and e > sor[0][0]]  # a település létrejötte előtti évek nem „hiányoznak”
    etn = idosor(ETN, tl, egyseg, etn_sor)
    fel = idosor(FEL, [parja(FEL, f, False) for f in fl], [e for e in FEL if e['ossz'] and e['hu'] == egyseg[0]['hu']] if egyseg else [], fel_sor)
    etn += [[2011] + CENZ['etn11'][kozseg], [2021] + CENZ['etn21'][kozseg]]
    fel += [[2011] + CENZ['fel11'][kozseg], [2021] + CENZ['fel21'][kozseg]]
    ki[kozseg] = {'n': sor, 'hiany': hiany, 'fel1910': f10, 'etn': etn, 'fel': fel,
                  'forras': 'Varga E. Árpád: Erdély etnikai és felekezeti statisztikája (1850–2002), INS (2011, 2021).'}

cel = os.path.join(ALAP, 'web/adat/nepmult.js')
open(cel, 'w', encoding='utf-8').write('window.HARGITA_NEPMULT=' + json.dumps({'kozseg': ki,
    'etn_cim': ['magyar', 'román', 'német', 'cigány (roma)', 'más nemzetiség', 'nem nyilatkozott'],
    'fel_cim': ['római katolikus', 'református', 'unitárius', 'ortodox', 'görögkatolikus', 'más felekezet', 'nincs vallása', 'nem válaszolt']}, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(cel, len(ki), 'község')
print('Falvak összegéből számolt (2002 után kivált) községek:', [k for k,v in modszer.items() if v=='falvak'])
for k, v in ki.items():
    if v['hiany']: print('hiányzó év:', k, v['hiany'])
