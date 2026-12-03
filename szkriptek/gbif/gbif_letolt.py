"""GBIF-fajmegfigyelések letöltése Hargita megyére (a GBIF keresési API-jával).

Fut: GitHub Actions (.github/workflows/gbif.yml), mert a Claude-munkakörnyezetből a GBIF API nem érhető el.
Helyben is futtatható:  python3 szkriptek/gbif/gbif_letolt.py

Kimenet (adatok/kesz/elovilag/):
  gbif_hargita.csv.gz   – a megyehatáron belüli megfigyelések (egy sor = egy rekord)
  gbif_adatkeszletek.csv – a rekordokat közlő adatkészletek (címmel, licenccel), a forrásmegjelöléshez
  gbif_fajnevek_hu.csv  – magyar (és román) köznapi nevek fajonként, a GBIF fajlistáiból
  gbif_meta.json        – lekérdezés, dátum, darabszámok

A keresési API legfeljebb 100 000 rekordot lapoz végig egy lekérdezésben, ezért a
lekérdezést években (szükség esetén hónapokban) daraboljuk.
"""
import csv, gzip, json, os, sys, time
from concurrent.futures import ThreadPoolExecutor
from datetime import date
import requests
from shapely.geometry import shape, Point
from shapely.prepared import prep

API = 'https://api.gbif.org/v1'
GYOKER = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
KI = os.path.join(GYOKER, 'adatok', 'kesz', 'elovilag')
MEGYE = os.path.join(GYOKER, 'adatok', 'kesz', 'hatarok', 'hargita_megye.geojson')

# A megye befoglaló téglalapja (kis ráhagyással); a pontos szűrés a megyehatárral történik.
ALAP = {
    'decimalLatitude': '46.09,47.20',
    'decimalLongitude': '24.84,26.31',
    'hasCoordinate': 'true',
    'hasGeospatialIssue': 'false',
    'occurrenceStatus': 'PRESENT',
}
MAX_LAP = 20000   # ennyi alatt egy darabban lapozunk (a mély lapozás a GBIF-nél lassú)
SZALAK = 6        # párhuzamos lekérdezések
NEV_IDOKORLAT = 75 * 60  # s; a fajnevek lekérése legfeljebb ennyi ideig tart
LAP = 300

MEZOK = ['key', 'datasetKey', 'basisOfRecord', 'kingdom', 'phylum', 'class', 'order', 'family',
         'genus', 'species', 'speciesKey', 'taxonKey', 'scientificName', 'acceptedScientificName',
         'taxonRank', 'iucnRedListCategory', 'decimalLatitude', 'decimalLongitude',
         'coordinateUncertaintyInMeters', 'year', 'month', 'day', 'eventDate', 'license',
         'stateProvince', 'locality']
# A megfigyelők nevét (recordedBy, identifiedBy) szándékosan nem töltjük le.
KEP_MEZOK = ['kep_url', 'kep_licenc', 'kep_szerzo']

s = requests.Session()
s.headers['User-Agent'] = 'hargita-terkep (https://github.com/szaszfzsolt/hargita-terkep)'


def get(url, params):
    for proba in range(6):
        try:
            r = s.get(url, params=params, timeout=60)
            if r.status_code == 200:
                return r.json()
            print('  HTTP', r.status_code, r.text[:200], file=sys.stderr)
        except requests.RequestException as e:
            print('  hiba:', e, file=sys.stderr)
        time.sleep(5 * (proba + 1))
    raise SystemExit('A GBIF API nem válaszol: ' + url)


def darab(params):
    return get(API + '/occurrence/search', dict(ALAP, **params, limit=0))['count']


def szeletek():
    """Év (vagy hónap) szerinti szeletek, mindegyik MAX_LAP alatt."""
    fac = get(API + '/occurrence/search', dict(ALAP, limit=0, facet='year', facetLimit=400))
    evek = {int(c['name']): c['count'] for c in fac['facets'][0]['counts']} if fac['facets'] else {}
    osszes = fac['count']
    ev_nelkul = osszes - sum(evek.values())
    print(f'Összesen a téglalapban: {osszes}, évszám nélkül: {ev_nelkul}')
    out, akt, n = [], [], 0
    for ev in sorted(evek):
        c = evek[ev]
        if c > MAX_LAP:   # egyetlen év túl sok: hónaponként
            if akt:
                out.append({'year': f'{akt[0]},{akt[-1]}'}); akt, n = [], 0
            out += [{'year': str(ev), 'month': str(ho)} for ho in range(1, 13)]
            continue
        if n + c > MAX_LAP and akt:
            out.append({'year': f'{akt[0]},{akt[-1]}'}); akt, n = [], 0
        akt.append(ev); n += c
    if akt:
        out.append({'year': f'{akt[0]},{akt[-1]}'})
    return out, ev_nelkul


def lapoz(params):
    off = 0
    while True:
        d = get(API + '/occurrence/search', dict(ALAP, **params, limit=LAP, offset=off))
        for r in d['results']:
            yield r
        off += LAP
        if d.get('endOfRecords') or off >= 100000:
            break


def kep(r):
    for m in r.get('media') or []:
        if m.get('type') == 'StillImage' and m.get('identifier'):
            return [m['identifier'], m.get('license', ''), m.get('rightsHolder') or m.get('creator') or '']
    return ['', '', '']


def main():
    os.makedirs(KI, exist_ok=True)
    g = json.load(open(MEGYE, encoding='utf-8'))
    geom = shape(g['features'][0]['geometry'] if 'features' in g else g['geometry'])
    megye = prep(geom)

    reszek, ev_nelkul = szeletek()
    print('Szeletek:', reszek)
    latott, bent, kint = set(), 0, 0
    fajok, adatk, fajdb = {}, {}, {}
    ut = os.path.join(KI, 'gbif_hargita.csv.gz')
    with gzip.open(ut, 'wt', encoding='utf-8', newline='') as f:
        w = csv.writer(f)
        w.writerow(MEZOK + KEP_MEZOK)
        # Az évszám nélküli rekordokra nincs szűrő: csak akkor kérjük le őket (a teljes téglalapból
        # kiválogatva), ha a teljes szám belefér egy lapozásba; különben kimaradnak (a meta.json jelzi).
        osszes = darab({})
        lekerdezesek = reszek + ([{'year': None}] if ev_nelkul and osszes <= 100000 else [])
        def szelet(p):
            if p.get('year') is None:
                return p, [r for r in lapoz({}) if not r.get('year')]
            return p, list(lapoz(p))
        with ThreadPoolExecutor(SZALAK) as ex:
            for p, rekordok in ex.map(szelet, lekerdezesek):
                n0 = bent
                for r in rekordok:
                    k = r.get('key')
                    if k in latott:
                        continue
                    latott.add(k)
                    if not megye.contains(Point(r['decimalLongitude'], r['decimalLatitude'])):
                        kint += 1
                        continue
                    bent += 1
                    w.writerow([r.get(m, '') for m in MEZOK] + kep(r))
                    if r.get('speciesKey'):
                        fajok[r['speciesKey']] = r.get('species', '')
                        fajdb[r['speciesKey']] = fajdb.get(r['speciesKey'], 0) + 1
                    adatk[r['datasetKey']] = adatk.get(r['datasetKey'], 0) + 1
                print(f'  {p}: +{bent - n0} (összesen {bent}, megyén kívül {kint})', flush=True)

    # Adatkészletek (cím, licenc, kiadó) a forrásmegjelöléshez
    with open(os.path.join(KI, 'gbif_adatkeszletek.csv'), 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f)
        w.writerow(['datasetKey', 'rekord', 'cim', 'licenc', 'doi'])
        for k, n in sorted(adatk.items(), key=lambda x: -x[1]):
            d = get(f'{API}/dataset/{k}', {})
            w.writerow([k, n, d.get('title', ''), d.get('license', ''), d.get('doi', '')])

    # Magyar és román köznapi nevek fajonként
    with open(os.path.join(KI, 'gbif_fajnevek_hu.csv'), 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f)
        w.writerow(['speciesKey', 'species', 'hu', 'ro'])
        kezd = time.time()
        def nev(kv):
            k, n = kv
            if time.time() - kezd > NEV_IDOKORLAT:
                return k, n, '', ''
            d = get(f'{API}/species/{k}/vernacularNames', {'limit': 200})
            hu = [v['vernacularName'] for v in d.get('results', []) if v.get('language') == 'hun']
            ro = [v['vernacularName'] for v in d.get('results', []) if v.get('language') == 'ron']
            return k, n, hu[0] if hu else '', ro[0] if ro else ''
        # a gyakoribb fajok előbb, hogy időkorlát esetén azok neve meglegyen
        sorrend = sorted(fajok.items(), key=lambda kv: -fajdb.get(kv[0], 0))
        with ThreadPoolExecutor(SZALAK) as ex:
            for i, sor in enumerate(ex.map(nev, sorrend)):
                w.writerow(sor)
                if i % 1000 == 0:
                    print(f'  nevek: {i}/{len(fajok)}', flush=True)

    json.dump({'letoltve': date.today().isoformat(), 'lekerdezes': ALAP, 'szeletek': reszek,
               'rekord_megyeben': bent, 'rekord_megyen_kivul': kint, 'fajok': len(fajok),
               'evszam_nelkuli_a_teglalapban': ev_nelkul,
               'evszam_nelkuliek_letoltve': bool(ev_nelkul and osszes <= 100000),
               'adatkeszletek': len(adatk),
               'idezes': f'GBIF.org ({date.today().isoformat()}) GBIF Occurrence Search, '
                         'https://www.gbif.org/occurrence/search (a felhasznált adatkészletek: gbif_adatkeszletek.csv)'},
              open(os.path.join(KI, 'gbif_meta.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f'Kész: {bent} rekord, {len(fajok)} faj, {len(adatk)} adatkészlet.')


if __name__ == '__main__':
    main()
