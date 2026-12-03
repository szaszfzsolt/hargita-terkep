"""A nyomtatható községlap népesség-idősora és 1910-es felekezeti adatai -> web/adat/nepmult.js

Forrás: Varga E. Árpád, Erdély etnikai és felekezeti statisztikája 1850–2002 (a műhelyben:
adatok/demografia/hargita/varga_1850_2002/hretn02.pdf és hrfel02.pdf).
A mai községeket a mai falvaik összegéből számolja (a falvak listája: web/adat/nepesseg.js),
így a 2002 után kivált községek is helyes idősort kapnak.

Futtatás:  python3 szkriptek/web/nepmult_adat.py <muhely-mappa>
"""
import json, os, subprocess, sys, tempfile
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
        lefed = sum(t['adat'].get(2002, {}).get('n', 0) for t in van) / ref
        if van and lefed >= 0.97:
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
    ki[kozseg] = {'n': sor, 'hiany': hiany, 'fel1910': f10,
                  'forras': 'Varga E. Árpád: Erdély etnikai és felekezeti statisztikája (1850–2002), INS (2011, 2021).'}

cel = os.path.join(ALAP, 'web/adat/nepmult.js')
open(cel, 'w', encoding='utf-8').write('window.HARGITA_NEPMULT=' + json.dumps({'kozseg': ki}, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(cel, len(ki), 'község')
print('Falvak összegéből számolt (2002 után kivált) községek:', [k for k,v in modszer.items() if v=='falvak'])
for k, v in ki.items():
    if v['hiany']: print('hiányzó év:', k, v['hiany'])
