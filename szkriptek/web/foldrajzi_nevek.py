"""Földrajzi nevek a webes térképhez: csúcsok, folyók, tavak (OSM) és válogatott természeti látnivalók.
Bemenet: a műhely közös térképkészlete (szaszfzsolt/muhely: adatok/gis/helynevek, adatok/gis/vizrajz), ODbL.
Kimenet: web/adat/foldrajz.js  (window.HARGITA_FOLDRAJZ = {csucsok, folyok, tavak, helyek})
Futtatás a repó gyökeréből:  python3 szkriptek/web/foldrajzi_nevek.py /home/claude/muhely/adatok/gis
"""
import sys, json, pathlib
from shapely.geometry import shape, Point, mapping, LineString, MultiLineString
from shapely.ops import linemerge, unary_union

GIS = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '../muhely/adatok/gis')
m = json.load(open('web/adat/megye.geojson', encoding='utf-8'))
megye = shape(m['geometries'][0] if 'geometries' in m else m['geometry'])
szel = megye.buffer(0.015)            # a határon álló csúcsok is (pl. Kelemen-havasok)

def kerek(geom, n=4):
    def r(c): return [round(c[0], n), round(c[1], n)]
    g = mapping(geom)
    if g['type'] == 'LineString': g['coordinates'] = [r(c) for c in g['coordinates']]
    elif g['type'] == 'MultiLineString': g['coordinates'] = [[r(c) for c in l] for l in g['coordinates']]
    return g

# OSM-ben hiányzó vagy nem tankönyvi magyar nevek
NEVJAVITAS = {'Piatra Singuratică': 'Egyes-kő', 'Ciomadul': 'Csomád', 'Nagy Csomád': 'Nagy-Csomád', 'Kis Csomád': 'Kis-Csomád'}

# ---------------- csúcsok ----------------
cs = json.load(open(GIS / 'helynevek/osm_csucsok_romania.json', encoding='utf-8'))['csucsok']
csucsok = []
for x in cs:
    if x.get('natural') not in ('peak', 'volcano'): continue
    if not szel.contains(Point(x['lon'], x['lat'])): continue
    nev = NEVJAVITAS.get(x['name']) or NEVJAVITAS.get(x.get('hu') or '') or x.get('hu') or x['name']
    try: ele = round(float(str(x.get('ele')).replace(',', '.').split()[0]))
    except Exception: ele = None
    if ele is None and x.get('natural') != 'volcano': continue
    csucsok.append({'type': 'Feature', 'geometry': {'type': 'Point', 'coordinates': [round(x['lon'], 5), round(x['lat'], 5)]},
                    'properties': {'n': nev, 'ro': x['name'], 'e': ele or 0, 'v': 1 if x.get('natural') == 'volcano' else 0}})
csucsok.sort(key=lambda f: -f['properties']['e'])

# ---------------- folyók ----------------
fo = json.load(open(GIS / 'vizrajz/osm_folyok_romania.geojson', encoding='utf-8'))['features']
fo += json.load(open(GIS / 'vizrajz/osm_folyo_kapcsolatok_romania.geojson', encoding='utf-8'))['features']
ro2hu = {}
for f in fo:   # román név → magyar név, ahol valamelyik szakaszon mindkettő meg van adva
    p = f['properties']
    if p.get('hu'):
        for k in (p.get('ro'), p.get('name')):
            if k: ro2hu.setdefault(k, p['hu'])
csop = {}
for f in fo:
    g = shape(f['geometry'])
    if not g.intersects(szel): continue
    p = f['properties']; ro = p.get('ro') or p.get('name')
    kulcs = p.get('hu') or ro2hu.get(ro) or ro2hu.get(p.get('name')) or p.get('name')
    kulcs = {'Trotuș': 'Tatros', 'Ciobănuș': 'Csobános-patak'}.get(kulcs, kulcs)
    csop.setdefault(kulcs, {'ro': ro, 'vonalak': []})['vonalak'].append(g)
folyok = []
for nev, c in csop.items():
    u = unary_union(c['vonalak'])
    g = (linemerge(u) if u.geom_type == 'MultiLineString' else u).intersection(megye.buffer(0.005))
    if g.is_empty: continue
    hossz_km = g.length * 111 * 0.75
    if hossz_km < 10: continue                    # csak a nagyobb vízfolyások
    g = g.simplify(0.0008)
    folyok.append({'type': 'Feature', 'geometry': kerek(g), 'properties': {'n': nev, 'ro': c['ro'], 'km': round(hossz_km)}})
folyok.sort(key=lambda f: -f['properties']['km'])

# ---------------- tavak ----------------
ta = json.load(open(GIS / 'vizrajz/osm_tavak_romania.geojson', encoding='utf-8'))['features']
tavak = []
for f in ta:
    g = shape(f['geometry']); p = f['properties']
    if not g.intersects(megye) or not p.get('hu') or g.area * 1e4 < 0.015: continue
    c = g.representative_point()
    tavak.append({'type': 'Feature', 'geometry': {'type': 'Point', 'coordinates': [round(c.x, 5), round(c.y, 5)]},
                  'properties': {'n': p['hu'], 'ro': p.get('name'), 'ha': round(g.area * 111 * 111 * 0.69 * 100)}})

# ---------------- válogatott látnivalók (koordináták: Wikipédia, OSM, turisztikai oldalak; leírás: saját) ----------------
HELYEK = [
  ('Szent Anna-tó', 25.8878, 46.1264, 'Közép-Európa egyetlen épen maradt vulkáni krátertava, a Csomád két kráterének egyikében.'),
  ('Mohos-tőzegláp', 25.9033, 46.1317, 'A Csomád másik krátere: a régi tavat tőzegmoha töltötte fel, 10–20 m vastag tőzeg.'),
  ('Csomád vulkán', 25.8870, 46.1260, 'Az ország legfiatalabb vulkánja: utolsó kitörése kb. 30 000 éve volt.'),
  ('Tusnádi-szoros', 25.8650, 46.1650, 'Itt tör át az Olt a Csomád és a Hargita között, ki a Csíki-medencéből.'),
  ('Gyilkos-tó', 25.7881, 46.7887, '1837-ben egy hegyomlás elzárta a Békás-patakot: így született a tó. Fatörzsek állnak ki a vízből.'),
  ('Békási-szoros', 25.8250, 46.8200, 'Mészkőfalak közötti, több száz méter mély szurdok a megye határán (Hagymás-hegység).'),
  ('Egyes-kő', 25.8262, 46.6847, 'Magányos mészkőszikla a Hagymás-hegységben, messziről látszó tájékozódási pont.'),
  ('Nagy-Hagymás', 25.8044, 46.7041, 'A Hagymás-hegység legmagasabb csúcsa (1792 m), mészkőből.'),
  ('Madarasi-Hargita', 25.6036, 46.4525, 'A Hargita vulkáni hegység legmagasabb pontja (1801 m).'),
  ('Lucs-tőzegláp', 25.7250, 46.2720, 'Az ország legnagyobb hegyi tőzeglápja (273 ha), egy régi vulkáni mélyedésben.'),
  ('A Maros forrása', 25.7158, 46.6214, 'Itt ered a Maros, Erdély leghosszabb folyója, és nyugat felé, a Tisza felé indul.'),
  ('Az Olt forrása', 25.7200, 46.7220, 'A Maros forrásától néhány km-re ered az Olt, de délre, a Duna felé folyik.'),
  ('Parajdi sóbánya és Sóhegy', 25.1206, 46.5505, 'Hatalmas sótömzs a felszín közelében: Európa egyik legnagyobb sókészlete.'),
  ('Borszéki travertínó', 25.5850, 46.9750, 'A borvizekből kivált mészkő (travertínó) barlangokkal, a Medve-barlanggal és a Jégbarlanggal.'),
  ('Zeteváraljai-víztározó', 25.3830, 46.3900, 'A Nagy-Küküllő völgyében épült mesterséges tó.'),
]
# a víztározó helyét a tényleges tóalakzatból vesszük
for t in tavak:
    if 'Zetev' in t['properties']['n']:
        HELYEK = [(h[0], *(t['geometry']['coordinates'] if h[0].startswith('Zetev') else h[1:3]), h[3]) for h in HELYEK]
helyek = [{'type': 'Feature', 'geometry': {'type': 'Point', 'coordinates': [lon, lat]}, 'properties': {'n': n, 'sz': sz}} for n, lon, lat, sz in HELYEK]

ki = {'csucsok': {'type': 'FeatureCollection', 'features': csucsok}, 'folyok': {'type': 'FeatureCollection', 'features': folyok},
      'tavak': {'type': 'FeatureCollection', 'features': tavak}, 'helyek': {'type': 'FeatureCollection', 'features': helyek}}
p = pathlib.Path('web/adat/foldrajz.js')
p.write_text('window.HARGITA_FOLDRAJZ=' + json.dumps(ki, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
print('foldrajz.js', round(p.stat().st_size / 1024), 'KB:', len(csucsok), 'csúcs,', len(folyok), 'folyó,', len(tavak), 'tó,', len(helyek), 'látnivaló')
print('folyók:', [(f['properties']['n'], f['properties']['km']) for f in folyok][:30])
print('tavak:', [t['properties']['n'] for t in tavak])
