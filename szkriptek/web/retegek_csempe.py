"""A W01 GeoTIFF-ekből (Earth Engine → Drive) webes csempék a terkep.html-hez.

Bemenet (a Drive „hargita_web” mappájából letöltve): W01_vagasok_20m.tif, W01_landsat_hokepek_60m.tif,
W01_modis_ejszakak_1km.tif – az első paraméterként megadott mappában.
Kimenet: web/retegek/<réteg>/{z}/{x}/{y}.png és web/retegek/retegek.js (a rétegek leírása).

- Vágások (kategóriák): színes RGBA-csempék, minden évnek saját, pontosan egyező színe van, így a böngésző
  a csempe képpontjának színéből visszakapja az évet (kattintás). Kisebb nagyításon a „legújabb vágás” (max)
  marad meg, hogy a vékony foltok ne tűnjenek el. Az üres csempék nem készülnek el.
- Hőmérsékletek: „terrarium” kódolású csempék (R·256 + G + B/256 − 32768 = °C), mint a domborzati csempék.
  A térkép a MapLibre color-relief rétegével színezi őket (a skála a böngészőben állítható), és ugyanezekből
  olvassa ki a kattintott pont és a metszet hőmérsékletét. Nincs adat (felhő, megyén kívül): −9999.
  A Landsat-export a maszkolt képpontokat 0-ként írta ki, ezért a pontosan 0,0 °C is „nincs adat”.

Futtatás a repó gyökeréből:  python3 szkriptek/web/retegek_csempe.py /mnt/user-data/uploads/Downloads
"""
import sys, json, math, pathlib, shutil
import numpy as np, rasterio
from rasterio.warp import reproject, Resampling
from rasterio.transform import from_bounds
from rasterio.features import geometry_mask
from PIL import Image

BE = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.')
KI = pathlib.Path('web/retegek')
MEGYE = json.load(open('adatok/kesz/hatarok/hargita_kozsegek.geojson', encoding='utf-8'))
MERC = 'EPSG:3857'
R = 6378137.0

def tile_bounds(z, x, y):
    n = 2 ** z; s = 2 * math.pi * R / n
    minx = -math.pi * R + x * s; maxy = math.pi * R - y * s
    return minx, maxy - s, minx + s, maxy

def tiles_for(bounds, z):
    w, s, e, n = bounds
    def tx(lon): return int((lon + 180) / 360 * 2 ** z)
    def ty(lat):
        la = math.radians(lat); return int((1 - math.log(math.tan(la) + 1 / math.cos(la)) / math.pi) / 2 * 2 ** z)
    for x in range(tx(w), tx(e) + 1):
        for y in range(ty(n), ty(s) + 1):
            yield x, y

def megye_maszk(src):
    geoms = [f['geometry'] for f in MEGYE['features']]
    return geometry_mask(geoms, out_shape=(src.height, src.width), transform=src.transform, invert=True)

def warp(arr, src, z, x, y, resampling, nodata):
    out = np.full((256, 256), nodata, dtype=np.float32)
    reproject(arr.astype(np.float32), out, src_transform=src.transform, src_crs=src.crs, src_nodata=nodata,
              dst_transform=from_bounds(*tile_bounds(z, x, y), 256, 256), dst_crs=MERC, dst_nodata=nodata,
              resampling=resampling)
    return out

def mentes(img, nev, z, x, y):
    p = KI / nev / str(z) / str(x); p.mkdir(parents=True, exist_ok=True)
    img.save(p / f'{y}.png', optimize=True)

def hex2rgb(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))

leiras = {}

# ---------------- vágások ----------------
S2_SZIN = {19: '#00e5ff', 20: '#2979ff', 21: '#651fff', 22: '#d500f9', 23: '#ff1744', 24: '#ff9100', 25: '#ffea00'}
def hansen_szin(ev):   # 2001–2024: sárgától a sötétbíborig, 24 egyedi szín
    stops = [(1, (255, 255, 102)), (6, (255, 204, 51)), (10, (255, 153, 51)), (14, (255, 102, 51)),
             (18, (230, 25, 75)), (21, (179, 0, 60)), (24, (128, 0, 128))]
    for (a, ca), (b, cb) in zip(stops, stops[1:]):
        if a <= ev <= b:
            t = (ev - a) / (b - a); return tuple(round(ca[i] + (cb[i] - ca[i]) * t) for i in range(3))
H_SZIN = {ev: '#%02x%02x%02x' % hansen_szin(ev) for ev in range(1, 25)}
assert len(set(H_SZIN.values())) == 24 and len(set(S2_SZIN.values())) == 7

with rasterio.open(BE / 'W01_vagasok_20m.tif') as src:
    bounds = src.bounds
    bent = megye_maszk(src)
    for sav, nev, szin, zmax in ((1, 'vagas_s2', S2_SZIN, 13), (2, 'vagas_hansen', H_SZIN, 13)):
        shutil.rmtree(KI / nev, ignore_errors=True)
        a = src.read(sav).astype(np.float32); a[~bent] = 0
        lut = np.zeros((256, 4), np.uint8)
        for ev, h in szin.items(): lut[ev] = (*hex2rgb(h), 255)
        db = 0
        for z in range(8, zmax + 1):
            for x, y in tiles_for(bounds, z):
                t = warp(a, src, z, x, y, Resampling.max if z < zmax else Resampling.nearest, 0)
                t = np.nan_to_num(t).round().astype(np.uint8)
                if not t.any(): continue
                mentes(Image.fromarray(lut[t], 'RGBA'), nev, z, x, y); db += 1
        leiras[nev] = {'minzoom': 8, 'maxzoom': zmax, 'szinek': {str((2000 + e) if nev == 'vagas_s2' else 2000 + e): h for e, h in szin.items()}}
        print(nev, db, 'csempe')

# ---------------- hőmérsékletek (terrarium) ----------------
def terrarium(t):
    v = np.where(np.isfinite(t), t, -9999) + 32768.0
    r = np.floor(v / 256); g = np.floor(v - r * 256); b = np.floor((v - r * 256 - g) * 256)
    return Image.fromarray(np.dstack([r, g, b]).clip(0, 255).astype(np.uint8), 'RGB')

def homersekletek(fajl, savok, zmin, zmax):
    with rasterio.open(BE / fajl) as src:
        bent = megye_maszk(src)
        for sav, nev in savok:
            shutil.rmtree(KI / nev, ignore_errors=True)
            a = src.read(sav).astype(np.float32)
            nincs = (a == -32768) | (a == 0) | ~bent
            a = a / 10.0; a[nincs] = -9999
            ervenyes = a[~nincs]
            db = 0
            for z in range(zmin, zmax + 1):
                for x, y in tiles_for(src.bounds, z):
                    t = warp(a, src, z, x, y, Resampling.average if z < zmax else Resampling.bilinear, -9999)
                    t[(t < -100)] = -9999
                    if (t > -100).sum() == 0: continue
                    mentes(terrarium(t), nev, z, x, y); db += 1
            leiras[nev] = {'minzoom': zmin, 'maxzoom': zmax, 'min': round(float(np.percentile(ervenyes, 1)), 1),
                           'max': round(float(np.percentile(ervenyes, 99)), 1)}
            print(nev, db, 'csempe', leiras[nev])

NAPOK = ['20170119', '20260120', '20150215', '20131226', '20221219', '20250704', '20260731']
homersekletek('W01_landsat_hokepek_60m.tif', [(i + 1, 'st_' + n) for i, n in enumerate(NAPOK)], 7, 11)
homersekletek('W01_modis_ejszakak_1km.tif', [(1, 'modis_tel'), (2, 'modis_nyar')], 6, 9)

b = [round(v, 4) for v in bounds]
(KI / 'retegek.js').write_text('window.HARGITA_RETEGEK=' + json.dumps({'bounds': b, 'retegek': leiras}, ensure_ascii=False) + ';\n', encoding='utf-8')
INDEX_KOD = True   # a csempelistát a retegek_index.py teszi hozzá (üres csempét nem kér a böngésző)
import subprocess; subprocess.run([sys.executable, str(pathlib.Path(__file__).with_name('retegek_index.py'))], check=True)
osszes = sum(f.stat().st_size for f in KI.rglob('*.png'))
print('kész:', len(list(KI.rglob('*.png'))), 'csempe,', round(osszes / 1e6, 1), 'MB')
