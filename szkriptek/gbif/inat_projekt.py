"""Egy iNaturalist-projekt (alapból: „Bögöz község élővilága”) összes megfigyelésének letöltése.

Miért külön a GBIF mellett: a GBIF-be csak a kutatási szintű (research grade), szabad licencű
iNaturalist-megfigyelések jutnak el, és ott a projekt nem látszik. Itt minden megfigyelés megvan,
a minőségi fokozattal együtt.

Fut: GitHub Actions (.github/workflows/gbif.yml). Helyben:  python3 szkriptek/gbif/inat_projekt.py [projekt-slug vagy id]
Ha nincs megadva, „Bögöz” névre keres a projektek között.

Kimenet: adatok/kesz/elovilag/inat_<slug>.json
"""
import json, os, sys, time
import requests

API = 'https://api.inaturalist.org/v1'
GYOKER = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
KI = os.path.join(GYOKER, 'adatok', 'kesz', 'elovilag')
s = requests.Session()
s.headers['User-Agent'] = 'hargita-terkep (https://github.com/szaszfzsolt/hargita-terkep)'


def get(ut, params):
    for proba in range(6):
        try:
            r = s.get(API + ut, params=params, timeout=60)
            if r.status_code == 200:
                time.sleep(1.0)   # az iNaturalist kéri: legfeljebb ~1 kérés/másodperc
                return r.json()
            print('  HTTP', r.status_code, r.text[:200], file=sys.stderr)
        except requests.RequestException as e:
            print('  hiba:', e, file=sys.stderr)
        time.sleep(5 * (proba + 1))
    raise SystemExit('Az iNaturalist API nem válaszol: ' + ut)


def projekt_keres(arg):
    if arg:
        d = get('/projects/' + arg, {})
        return d['results'][0]
    talalat = get('/projects', {'q': 'Bögöz', 'per_page': 30})['results']
    talalat += get('/projects', {'q': 'Bogoz', 'per_page': 30})['results']
    print('Talált projektek:', [(p['id'], p['slug'], p['title']) for p in talalat])
    jo = [p for p in talalat if 'élővilág' in p['title'].lower() or 'elovilag' in p['slug']]
    if not jo:
        jo = talalat
    if not jo:
        raise SystemExit('Nem találtam „Bögöz” projektet; add meg a slugot argumentumként.')
    return jo[0]


def main():
    os.makedirs(KI, exist_ok=True)
    p = projekt_keres(sys.argv[1] if len(sys.argv) > 1 else os.environ.get('INAT_PROJEKT', ''))
    print('Projekt:', p['id'], p['slug'], p['title'])
    megf, id_felett = [], 0
    while True:
        d = get('/observations', {'project_id': p['id'], 'per_page': 200, 'order_by': 'id',
                                  'order': 'asc', 'id_above': id_felett, 'locale': 'hu'})
        if not d['results']:
            break
        for o in d['results']:
            t = o.get('taxon') or {}
            loc = (o.get('location') or ',').split(',')
            fotok = [{'url': (f.get('url') or '').replace('/square.', '/medium.'),
                      'licenc': f.get('license_code') or '', 'szerzo': f.get('attribution') or ''}
                     for f in (o.get('photos') or [])[:3]]
            megf.append({
                'id': o['id'],
                'datum': o.get('observed_on'),
                'lat': float(loc[0]) if loc[0] else None, 'lon': float(loc[1]) if loc[1] else None,
                'pontossag_m': o.get('positional_accuracy'),
                'elrejtett_hely': bool(o.get('obscured')),    # veszélyeztetett fajnál az iNat elmossa a helyet
                'minoseg': o.get('quality_grade'),              # research / needs_id / casual
                'licenc': o.get('license_code') or '',
                'taxon_id': t.get('id'), 'tud_nev': t.get('name'), 'rang': t.get('rank'),
                'hu_nev': t.get('preferred_common_name') or '',
                'csoport': t.get('iconic_taxon_name') or '',
                'fotok': fotok,
                'link': o.get('uri'),
            })
            id_felett = o['id']
        print(f'  {len(megf)} / {d["total_results"]}', flush=True)
    ki = {'projekt': {'id': p['id'], 'slug': p['slug'], 'cim': p['title'],
                      'link': 'https://www.inaturalist.org/projects/' + p['slug'],
                      'leiras': (p.get('description') or '')[:2000]},
          'letoltve': time.strftime('%Y-%m-%d'),
          'megfigyelesek': megf}
    ut = os.path.join(KI, f'inat_{p["slug"]}.json')
    json.dump(ki, open(ut, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    fajok = {m['taxon_id'] for m in megf if m['rang'] in ('species', 'subspecies', 'variety')}
    print(f'Kész: {len(megf)} megfigyelés, {len(fajok)} faj → {ut}')


if __name__ == '__main__':
    main()
