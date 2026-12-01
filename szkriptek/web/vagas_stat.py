"""Községenkénti vágásterület (ha) évenként a W01_vagasok_20m.tif-ből → web/retegek/vagas_stat.js
Futtatás a repó gyökeréből: python3 szkriptek/web/vagas_stat.py /mnt/user-data/uploads/Downloads"""
import sys, json, math, pathlib
import numpy as np, rasterio
from rasterio.features import rasterize
BE = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.')
k = json.load(open('web/adat/kozsegek.geojson', encoding='utf-8'))['features']
k_eredeti = json.load(open('adatok/kesz/hatarok/hargita_kozsegek.geojson', encoding='utf-8'))['features']
with rasterio.open(BE / 'W01_vagasok_20m.tif') as src:
    s2, ha = src.read(1), src.read(2)
    ids = rasterize([(f['geometry'], i + 1) for i, f in enumerate(k_eredeti)], out_shape=s2.shape, transform=src.transform, dtype='int16')
    t = src.transform
    lat = t.f + (np.arange(src.height) + 0.5) * t.e
    px_ha = (abs(t.a) * 111320 * np.cos(np.radians(lat)) * abs(t.e) * 110574) / 1e4   # soronként
    terulet = px_ha[:, None] * np.ones((1, src.width))
ki = {}
for i, f in enumerate(k_eredeti):
    m = ids == i + 1
    def evek(a, eltol):
        v = a[m]; w = terulet[m]; o = {}
        for e in np.unique(v[v > 0]): o[str(2000 + int(e))] = round(float(w[v == e].sum()), 1)
        return o
    ki[f['properties']['nev_hu']] = {'s2': evek(s2, 0), 'hansen': evek(ha, 0)}
osszes = {kk: {} for kk in ('s2', 'hansen')}
for v in ki.values():
    for kk in osszes:
        for e, x in v[kk].items(): osszes[kk][e] = round(osszes[kk].get(e, 0) + x, 1)
pathlib.Path('web/retegek/vagas_stat.js').write_text('window.HARGITA_VAGAS=' + json.dumps({'kozseg': ki, 'megye': osszes}, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
print('megye S2:', osszes['s2'], '\nmegye Hansen:', osszes['hansen'])
top = sorted(ki.items(), key=lambda x: -sum(x[1]['s2'].values()))[:5]
print([(n, round(sum(v['s2'].values()))) for n, v in top])
