"""IUCN vöröslistás kategória a GBIF-megfigyelések fajaihoz (a gbif_letolt.py után fut).

A GBIF Simple CSV-je az iucnRedListCategory mezőt üresen adja, ezért fajonként lekérjük:
/species/{key}/iucnRedListCategory  →  {"category": "VULNERABLE", "code": "VU"}.
Ez a globális (világszintű) IUCN-besorolás, nem a romániai vörös lista.
Lassú (fajonként egy kérés): időkorláttal fut, a gyakoribb fajokkal kezd, menet közben ment;
újraindítva a már lekérdezett fajokat kihagyja.
Fut: GitHub Actions (.github/workflows/gbif_iucn.yml). Helyben:  python3 -u szkriptek/gbif/gbif_iucn.py [perc]
Kimenet: adatok/kesz/elovilag/gbif_iucn.csv  (speciesKey, species, iucn)  – üres iucn: nincs értékelve
"""
import csv, gzip, os, sys, time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
import requests

API = 'https://api.gbif.org/v1'
GYOKER = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
E = os.path.join(GYOKER, 'adatok', 'kesz', 'elovilag')
KI = os.path.join(E, 'gbif_iucn.csv')
IDOKORLAT = float(sys.argv[1]) * 60 if len(sys.argv) > 1 else 40 * 60
SZALAK = 2   # a GBIF több párhuzamos kérésre 429-cel válaszol
s = requests.Session()
s.headers['User-Agent'] = 'hargita-terkep (https://github.com/szaszfzsolt/hargita-terkep)'


def kategoria(k):
    for proba in range(3):
        try:
            r = s.get(f'{API}/species/{k}/iucnRedListCategory', timeout=20)
            if r.status_code == 429:
                print('  HTTP 429, várok 60 s', file=sys.stderr, flush=True)
                time.sleep(60)
                continue
            time.sleep(0.3)
            if r.status_code == 204 or (r.status_code == 200 and not r.text.strip()):
                return '', True          # nincs értékelve
            if r.status_code == 404:
                return '', True
            if r.status_code == 200:
                return (r.json() or {}).get('code') or '', True
            print('  HTTP', r.status_code, k, file=sys.stderr, flush=True)
        except (requests.RequestException, ValueError) as e:
            print('  hiba:', k, e, file=sys.stderr, flush=True)
        time.sleep(3 * (proba + 1))
    return '', False


def main():
    T0 = time.time()
    db, nev = Counter(), {}
    for r in csv.DictReader(gzip.open(os.path.join(E, 'gbif_hargita.csv.gz'), 'rt', encoding='utf-8')):
        if r['speciesKey']:
            db[r['speciesKey']] += 1
            nev[r['speciesKey']] = r['species']
    megvan = {}
    if os.path.exists(KI):
        for r in csv.DictReader(open(KI, encoding='utf-8')):
            megvan[r['speciesKey']] = r
    hatra = [k for k, _ in db.most_common() if k not in megvan]
    print(f'{len(db)} faj, ebből már megvan {len(megvan)}, hátra {len(hatra)}; időkorlát {IDOKORLAT/60:.0f} perc', flush=True)

    def ment():
        with open(KI, 'w', encoding='utf-8', newline='') as f:
            w = csv.writer(f)
            w.writerow(['speciesKey', 'species', 'iucn'])
            for k in sorted(megvan, key=lambda k: -db.get(k, 0)):
                w.writerow([k, megvan[k]['species'], megvan[k]['iucn']])

    with ThreadPoolExecutor(SZALAK) as ex:
        for i in range(0, len(hatra), 400):
            if time.time() - T0 > IDOKORLAT:
                print('Időkorlát: a többi faj a következő futáskor jön.', flush=True)
                break
            darab = hatra[i:i + 400]
            for k, (kod, ok) in zip(darab, ex.map(kategoria, darab)):
                if ok:
                    megvan[k] = {'species': nev[k], 'iucn': kod}
            ment()
            print(f'  {i + len(darab)}/{len(hatra)} ({time.time() - T0:.0f} s)', flush=True)
    ment()
    st = Counter(r['iucn'] or '–' for r in megvan.values())
    print(f'Kész: {len(megvan)}/{len(db)} faj. Kategóriák: {dict(st.most_common())}')


if __name__ == '__main__':
    main()
