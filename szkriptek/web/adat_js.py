"""A webes térkép adatfájljának (web/adat/adat.js) elkészítése a web/adat/*.geojson fájlokból.
A <script src>-rel betöltött adat pendrive-ról (file://) is működik, a fetch nem.
Futtatás a repó gyökeréből: python3 szkriptek/web/adat_js.py"""
import json, pathlib
d = pathlib.Path('web/adat')
adat = {n: json.load(open(d / f'{n}.geojson', encoding='utf-8')) for n in ('megye', 'kozsegek', 'belso_hatarok', 'telepulesek')}
for n in ('megye', 'belso_hatarok'):   # a mapshaper GeometryCollectiont ír, a MapLibre-nek Feature kell
    if adat[n]['type'] == 'GeometryCollection':
        g = adat[n]['geometries']
        adat[n] = {'type': 'Feature', 'properties': {}, 'geometry': g[0] if len(g) == 1 else
                   {'type': 'MultiLineString', 'coordinates': [c for x in g for c in ([x['coordinates']] if x['type'] == 'LineString' else x['coordinates'])]}}
(d / 'adat.js').write_text('window.HARGITA=' + json.dumps(adat, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
print('adat.js', round((d / 'adat.js').stat().st_size / 1024), 'KB')

# Betűk (glyph-ek) beágyazva: a MapLibre fetch-csel kérné őket, ami pendrive-ról (file://) nem megy.
# A terkep.html egy saját „betu://” protokollal innen adja oda. Forrás: protomaps/basemaps-assets (Noto Sans, OFL).
import base64
b = pathlib.Path('szkriptek/web/betuk')   # a .pbf-ek forrása (a webre csak a betuk.js kerül)
betuk = {f'{p.parent.name}/{p.stem}': base64.b64encode(p.read_bytes()).decode() for p in sorted(b.glob('*/*.pbf'))}
(d / 'betuk.js').write_text('window.HARGITA_BETUK=' + json.dumps(betuk) + ';\n', encoding='utf-8')
print('betuk.js', round((d / 'betuk.js').stat().st_size / 1024), 'KB', list(betuk))
