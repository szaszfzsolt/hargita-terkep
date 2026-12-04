"""GBIF-fajmegfigyelések letöltése Hargita megyére, a GBIF hivatalos letöltő szolgáltatásával.

A keresési API-val (lapozva) nem megy: a GBIF fékez (HTTP 429), és a mély lapozás nagyon lassú
(2026-12-03: óránként kb. 36 000 rekord). A letöltő szolgáltatás egyben adja a teljes adatot, és DOI-t is ad.
Ehhez GBIF-fiók kell (ingyenes): a felhasználónév, a jelszó és az e-mail-cím környezeti változókban
(GitHub-titkok): GBIF_USER, GBIF_PWD, GBIF_EMAIL.

Fut: GitHub Actions (.github/workflows/gbif.yml). Helyben:
  GBIF_USER=... GBIF_PWD=... GBIF_EMAIL=... python3 -u szkriptek/gbif/gbif_letolt.py
Ha van már kész letöltés (kulccsal):  python3 -u szkriptek/gbif/gbif_letolt.py 0001234-261203123456789

Kimenet (adatok/kesz/elovilag/):
  gbif_hargita.csv.gz    – a megyehatáron belüli megfigyelések (egy sor = egy rekord)
  gbif_adatkeszletek.csv – a rekordokat közlő adatkészletek (címmel, licenccel), a forrásmegjelöléshez
  gbif_meta.json         – lekérdezés, dátum, darabszámok, DOI, idézés
A magyar és román fajneveket a gbif_nevek.py tölti le.
"""
import csv, gzip, io, json, os, sys, time, zipfile
from datetime import date
import requests
from shapely.geometry import shape, Point
from shapely.prepared import prep

csv.field_size_limit(10**8)
API = 'https://api.gbif.org/v1'
GYOKER = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
KI = os.path.join(GYOKER, 'adatok', 'kesz', 'elovilag')
MEGYE = os.path.join(GYOKER, 'adatok', 'kesz', 'hatarok', 'hargita_megye.geojson')

# A megye befoglaló téglalapja (kis ráhagyással; WKT, az óramutatóval ellentétes irányban).
TEGLALAP = 'POLYGON((24.84 46.09,26.31 46.09,26.31 47.20,24.84 47.20,24.84 46.09))'
PREDIKATUM = {'type': 'and', 'predicates': [
    {'type': 'within', 'geometry': TEGLALAP},
    {'type': 'equals', 'key': 'HAS_COORDINATE', 'value': 'true'},
    {'type': 'equals', 'key': 'HAS_GEOSPATIAL_ISSUE', 'value': 'false'},
    {'type': 'equals', 'key': 'OCCURRENCE_STATUS', 'value': 'PRESENT'},
]}

# A kimeneti oszlopok (a feldolgozó szkript ezeket várja). A megfigyelők nevét (recordedBy,
# identifiedBy) szándékosan nem vesszük át.
MEZOK = ['key', 'datasetKey', 'basisOfRecord', 'kingdom', 'phylum', 'class', 'order', 'family',
         'genus', 'species', 'speciesKey', 'taxonKey', 'scientificName', 'acceptedScientificName',
         'taxonRank', 'iucnRedListCategory', 'decimalLatitude', 'decimalLongitude',
         'coordinateUncertaintyInMeters', 'year', 'month', 'day', 'eventDate', 'license',
         'stateProvince', 'locality', 'kep_url', 'kep_licenc', 'kep_szerzo']
FORRAS = {'key': 'gbifID'}   # a Simple CSV oszlopnevei, ahol eltérnek

s = requests.Session()
s.headers['User-Agent'] = 'hargita-terkep (https://github.com/szaszfzsolt/hargita-terkep)'


def get(url, **kw):
    for proba in range(8):
        try:
            r = s.get(url, timeout=120, **kw)
            if r.status_code == 200:
                return r
            print('  HTTP', r.status_code, url, r.text[:80], file=sys.stderr, flush=True)
            if r.status_code == 404:
                return None
        except requests.RequestException as e:
            print('  hiba:', e, file=sys.stderr, flush=True)
        time.sleep(min(120, 10 * (proba + 1)))
    raise SystemExit('A GBIF nem válaszol: ' + url)


def letoltes_keres():
    user, pwd, email = (os.environ.get(k, '') for k in ('GBIF_USER', 'GBIF_PWD', 'GBIF_EMAIL'))
    if not (user and pwd):
        raise SystemExit('Nincs GBIF-fiók megadva (GBIF_USER, GBIF_PWD, GBIF_EMAIL GitHub-titkok). '
                         'Lásd: jegyzetek/Temak/Webes terkep.md, Élővilág.')
    # A bejelentkezés ellenőrzése; a GBIF a felhasználónevet várja „creator”-nak (az e-mail-cím itt nem jó),
    # ezért a pontos nevet a GBIF-től kérdezzük le.
    r = s.get(API + '/user/login', auth=(user, pwd), timeout=60)
    if r.status_code != 200:
        raise SystemExit(f'A GBIF nem fogadta el a bejelentkezést (HTTP {r.status_code}). Ellenőrizd a GBIF_USER '
                         '(felhasználónév vagy e-mail-cím) és a GBIF_PWD titkot, és hogy a GBIF-fiók e-mailben '
                         'meg van-e erősítve.')
    user = r.json().get('userName') or user
    print('Bejelentkezve a GBIF-be:', user, flush=True)
    kerdes = {'creator': user, 'notificationAddresses': [email] if email else [], 'sendNotification': False,
              'format': 'SIMPLE_CSV', 'predicate': PREDIKATUM}
    r = s.post(API + '/occurrence/download/request', json=kerdes, auth=(os.environ['GBIF_USER'], pwd), timeout=120)
    if r.status_code not in (200, 201):
        raise SystemExit(f'A letöltés kérése nem sikerült: HTTP {r.status_code} {r.text[:300]}')
    kulcs = r.text.strip()
    print('Letöltés kérve, kulcs:', kulcs, flush=True)
    return kulcs


def megvar(kulcs):
    t0 = time.time()
    while True:
        d = get(f'{API}/occurrence/download/{kulcs}').json()
        st = d.get('status')
        print(f'  állapot: {st} ({time.time() - t0:.0f} s)', flush=True)
        if st == 'SUCCEEDED':
            return d
        if st in ('KILLED', 'CANCELLED', 'FAILED', 'FILE_ERASED'):
            raise SystemExit('A GBIF-letöltés nem sikerült: ' + st)
        if time.time() - t0 > 50 * 60:
            raise SystemExit('A GBIF-letöltés 50 perc alatt sem készült el; kulcs: ' + kulcs)
        time.sleep(30)


def main():
    os.makedirs(KI, exist_ok=True)
    kulcs = sys.argv[1] if len(sys.argv) > 1 else letoltes_keres()
    info = megvar(kulcs)
    print(f'Kész a GBIF oldalán: {info.get("totalRecords")} rekord, DOI: {info.get("doi")}', flush=True)
    z = get(info['downloadLink'], stream=False)
    zf = zipfile.ZipFile(io.BytesIO(z.content))
    nev = [n for n in zf.namelist() if n.endswith('.csv')][0]

    g = json.load(open(MEGYE, encoding='utf-8'))
    megye = prep(shape(g['features'][0]['geometry'] if 'features' in g else g['geometry']))
    bent = kint = 0
    fajok, adatk = set(), {}
    with zf.open(nev) as be, gzip.open(os.path.join(KI, 'gbif_hargita.csv.gz'), 'wt', encoding='utf-8', newline='') as ki:
        olv = csv.DictReader(io.TextIOWrapper(be, encoding='utf-8'), delimiter='\t', quoting=csv.QUOTE_NONE)
        w = csv.writer(ki)
        w.writerow(MEZOK)
        for r in olv:
            try:
                lon, lat = float(r['decimalLongitude']), float(r['decimalLatitude'])
            except (TypeError, ValueError):
                continue
            if not megye.contains(Point(lon, lat)):
                kint += 1
                continue
            bent += 1
            w.writerow([r.get(FORRAS.get(m, m), '') or '' for m in MEZOK])
            if r.get('speciesKey'):
                fajok.add(r['speciesKey'])
            adatk[r['datasetKey']] = adatk.get(r['datasetKey'], 0) + 1
    print(f'A megyében: {bent} rekord ({kint} a téglalapban, de a megyén kívül), {len(fajok)} faj, '
          f'{len(adatk)} adatkészlet', flush=True)

    with open(os.path.join(KI, 'gbif_adatkeszletek.csv'), 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f)
        w.writerow(['datasetKey', 'rekord', 'cim', 'licenc', 'doi'])
        for k, n in sorted(adatk.items(), key=lambda x: -x[1]):
            r = get(f'{API}/dataset/{k}')
            d = r.json() if r else {}
            w.writerow([k, n, d.get('title', ''), d.get('license', ''), d.get('doi', '')])
            time.sleep(0.3)

    doi = info.get('doi', '')
    ma = date.today().isoformat()
    json.dump({'letoltve': ma, 'letoltes_kulcs': kulcs, 'doi': doi, 'predikatum': PREDIKATUM,
               'rekord_a_teglalapban': info.get('totalRecords'), 'rekord_megyeben': bent,
               'rekord_megyen_kivul': kint, 'fajok': len(fajok), 'adatkeszletek': len(adatk),
               'idezes': f'GBIF.org ({ma}) GBIF Occurrence Download https://doi.org/{doi}' if doi else
                         f'GBIF.org ({ma}) GBIF Occurrence Download {kulcs}'},
              open(os.path.join(KI, 'gbif_meta.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('Kész.', flush=True)


if __name__ == '__main__':
    main()
