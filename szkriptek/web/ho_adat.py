"""A Fogyó hó réteg adatai a webes térképhez (web/adat/ho.js) a kész T04-oldalból (web/hargita-fogyo-ho.html).
- községi számok (havas napok 2002–2011 és 2016–2025 átlaga, trend, 24 tél sora) magyar község-névvel;
- a három képpontos térkép (változás, 2002–2011, 2016–2025) Web Mercatorra átvetítve, base64 PNG-ként.
A T04 oldal lon/lat-ban lineáris (6 állomásból ellenőrizve, eltérés < 0,0001), ezt soronként Mercatorra húzzuk.
Futtatás a repó gyökeréből: python3 szkriptek/web/ho_adat.py"""
import json, re, base64, io, math, pathlib, unicodedata
from PIL import Image
s = open('web/hargita-fogyo-ho.html', encoding='utf-8').read()
i = s.index('G = {', s.rfind('<script')) + 4
G, _ = json.JSONDecoder().raw_decode(s[i:])
k = json.load(open('web/adat/kozsegek.geojson', encoding='utf-8'))
ascii_ = lambda t: unicodedata.normalize('NFD', t).encode('ascii', 'ignore').decode().lower().replace(' ', '')
ro2hu = {ascii_(f['properties']['nev_ro']): f['properties']['nev_hu'] for f in k['features']}
kozseg = {}
for ro, v in G['kt'].items():
    if ro == 'HARGITA MEGYE':
        continue
    hu = ro2hu[ascii_(ro)]
    kozseg[hu] = {x: v[x] for x in ('a', 'b', 'tr', 'p', 'sor', 'm') if x in v}
assert len(kozseg) == 67, len(kozseg)
# georeferencia a hat állomásból (x = ax*lon + bx, y = ay*lat + by)
A = G['allomas']
def fit(u, w):
    n = len(u); mu, mw = sum(u) / n, sum(w) / n
    a = sum((p - mu) * (q - mw) for p, q in zip(u, w)) / sum((p - mu) ** 2 for p in u)
    return a, mw - a * mu
ax, bx = fit([a['lon'] for a in A], [a['xy'][0] for a in A])
ay, by = fit([a['lat'] for a in A], [a['xy'][1] for a in A])
W, N, E, S = (0 - bx) / ax, (0 - by) / ay, (1 - bx) / ax, (1 - by) / ay
merc = lambda lat: math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))
kepek = {}
for nev, b64 in re.findall(r"(\w+):'data:image/png;base64,([^']+)'", s):
    im = Image.open(io.BytesIO(base64.b64decode(b64))).convert('RGBA')
    w, h = im.size
    out = Image.new('RGBA', (w, h))
    for r in range(h):   # Mercator-sor r → szélesség → forrássor
        lat = math.degrees(math.atan(math.sinh(merc(N) - (r + 0.5) / h * (merc(N) - merc(S)))))
        sr = min(h - 1, max(0, int((N - lat) / (N - S) * h)))
        out.paste(im.crop((0, sr, w, sr + 1)), (0, r))
    b = io.BytesIO(); out.save(b, 'PNG', optimize=True)
    kepek[nev] = 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()
adat = {'kozseg': kozseg, 'megye': {x: G['kt']['HARGITA MEGYE'][x] for x in ('a', 'b', 'tr', 'p', 'sor')},
        'sarkok': [[W, N], [E, N], [E, S], [W, S]], 'kep': kepek}
p = pathlib.Path('web/adat/ho.js')
p.write_text('window.HARGITA_HO=' + json.dumps(adat, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
print('ho.js', round(p.stat().st_size / 1024), 'KB; sarkok', [[round(x, 4) for x in c] for c in adat['sarkok']])
