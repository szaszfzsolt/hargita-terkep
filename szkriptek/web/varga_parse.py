"""Varga E. Árpád Hargita megyei tábláinak (hretn02.pdf, hrfel02.pdf) feldolgozása.
pdftotext -layout kimenetéből: egységek (község/város összesen) és települések évenkénti sorai."""
import re, sys, json, unicodedata

def norm(s):
    s = s.replace('ş','ș').replace('Ş','Ș').replace('ţ','ț').replace('Ţ','Ț')
    s = unicodedata.normalize('NFD', s)
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return re.sub(r'[^a-z]', '', s.lower())

EGYSEG = re.compile(r'^\s*(Comuna|Oraşul|Orașul|Municipiul)\s+(.+?)\s*-\s+(.+?)\s+(község|város|municípium)\s*$')
TELEP = re.compile(r'^\s*(\d+)\.\s+(.+?)\s+-\s+(.+?)\s*$')
SOR = re.compile(r'^\s*(\d{4})([a-z]?)\s+(\(?)(\d+)\)?')

def beolvas(fn, oszlopok=None):
    egysegek = []; akt = None; telep = None; mod = None
    for sor in open(fn, encoding='utf-8'):
        sor = sor.rstrip('\n')
        m = EGYSEG.match(sor)
        if m:
            akt = {'ro': m.group(2), 'hu': m.group(3), 'tipus': m.group(4), 'ossz': {}, 'telep': []}
            egysegek.append(akt); telep = None; mod = None; continue
        if akt is None: continue
        if sor.strip() == 'Összesen':
            mod = 'ossz'; telep = None; continue
        m = TELEP.match(sor)
        if m and not SOR.match(sor):
            telep = {'ro': m.group(2), 'hu': re.sub(r'\s*\(.*$|\^?\([a-z]\)$', '', m.group(3)).strip(), 'adat': {}}
            telep['hu'] = re.sub(r'[\s*]+$', '', telep['hu'])
            akt['telep'].append(telep); mod = 'telep'; continue
        m = SOR.match(sor)
        if m:
            ev = int(m.group(1)); szamok = sor.split()
            cel = akt['ossz'] if mod == 'ossz' else (telep['adat'] if telep else akt['ossz'])
            if ev not in cel: cel[ev] = {'n': int(m.group(4)), 'zar': m.group(3) == '(', 'sor': szamok, 'v': {}}
            cel[ev]['v'].setdefault(m.group(2), szamok)   # minden változat: '' / a (anyanyelv) / b (kiigazított) / n (nemzetiség)
    return egysegek

if __name__ == '__main__':
    e = beolvas(sys.argv[1])
    print(len(e), 'egység,', sum(len(x['telep']) for x in e), 'település')
    for x in e[:3]: print(x['hu'], sorted(x['ossz']), [(t['hu'], len(t['adat'])) for t in x['telep']][:4])
