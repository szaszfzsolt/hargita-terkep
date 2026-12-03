"""Magyar és román köznapi fajnevek a GBIF-megfigyelésekhez (a gbif_letolt.py után fut).

Fajonként egy kérés (/species/{key}/vernacularNames), ezért lassú: időkorláttal fut, a gyakoribb
fajokkal kezdi, és menet közben ment; újraindítva a már meglévő neveket nem kéri le újra.
Fut: GitHub Actions (.github/workflows/gbif.yml, 2. lépés). Helyben:  python3 -u szkriptek/gbif/gbif_nevek.py [perc]
Kimenet: adatok/kesz/elovilag/gbif_fajnevek_hu.csv  (speciesKey, species, hu, ro)
"""
import csv, gzip, os, sys, time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
import requests

API = 'https://api.gbif.org/v1'
GYOKER = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
E = os.path.join(GYOKER, 'adatok', 'kesz', 'elovilag')
KI = os.path.join(E, 'gbif_fajnevek_hu.csv')
IDOKORLAT = float(sys.argv[1]) * 60 if len(sys.argv) > 1 else 40 * 60
SZALAK = 2   # a GBIF több párhuzamos kérésre 429-cel válaszol
s = requests.Session()
s.headers['User-Agent'] = 'hargita-terkep (https://github.com/szaszfzsolt/hargita-terkep)'


def nevek(k):
    for proba in range(3):
        try:
            r = s.get(f'{API}/species/{k}/vernacularNames', params={'limit': 200}, timeout=20)
            if r.status_code == 429:
                print('  HTTP 429, várok 60 s', file=sys.stderr, flush=True)
                time.sleep(60)
                continue
            if r.status_code == 200:
                time.sleep(0.3)
                v = r.json().get('results', [])
                hu = [x['vernacularName'] for x in v if x.get('language') == 'hun']
                ro = [x['vernacularName'] for x in v if x.get('language') == 'ron']
                return hu[0] if hu else '', ro[0] if ro else '', True
            print('  HTTP', r.status_code, k, file=sys.stderr, flush=True)
        except requests.RequestException as e:
            print('  hiba:', k, e, file=sys.stderr, flush=True)
        time.sleep(3 * (proba + 1))
    return '', '', False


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
            w.writerow(['speciesKey', 'species', 'hu', 'ro'])
            for k in sorted(megvan, key=lambda k: -db.get(k, 0)):
                r = megvan[k]
                w.writerow([k, r['species'], r['hu'], r['ro']])

    kesz = 0
    with ThreadPoolExecutor(SZALAK) as ex:
        for i in range(0, len(hatra), 400):
            if time.time() - T0 > IDOKORLAT:
                print('Időkorlát: a többi faj neve a következő futáskor jön.', flush=True)
                break
            darab = hatra[i:i + 400]
            for k, (hu, ro, ok) in zip(darab, ex.map(nevek, darab)):
                if ok:
                    megvan[k] = {'species': nev[k], 'hu': hu, 'ro': ro}
                    kesz += 1
            ment()
            print(f'  {i + len(darab)}/{len(hatra)} ({time.time() - T0:.0f} s), magyar névvel eddig: '
                  f'{sum(1 for r in megvan.values() if r["hu"])}', flush=True)
    ment()
    print(f'Kész: {kesz} új, összesen {len(megvan)}/{len(db)} faj, ebből magyar névvel {sum(1 for r in megvan.values() if r["hu"])}.')


if __name__ == '__main__':
    main()
