"""EGMS-letöltés (CSV vagy ZIP) → adatok/kesz/parajd/egms_parajd.geojson

Az EGMS Explorerből (egms.land.copernicus.eu, EU Login kell) letöltött csempét dolgozza fel:
  - Ortho (L3, 100 m-es rács, függőleges komponens, 2020–2024): oszlopok easting, northing (EPSG:3035), mean_velocity
  - Calibrated (L2b, pontok): oszlopok latitude, longitude, mean_velocity (látószög irányú!)
Csak a Parajd körüli kivágat marad meg. Utána: python3 szkriptek/web/parajd_adat.py

Használat: python3 szkriptek/parajd/egms_feldolgoz.py LETOLTOTT.zip|.csv [...]
"""
import csv
import io
import json
import math
import os
import sys
import zipfile

KI = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "adatok", "kesz", "parajd", "egms_parajd.geojson")
BBOX = (25.075, 46.528, 25.170, 46.578)


def laea_inv(x, y):
    """EPSG:3035 (ETRS89-LAEA) → lon, lat (gömbi közelítés helyett ellipszoidos, Snyder szerint)."""
    a, e = 6378137.0, 0.0818191910428158
    lat0, lon0, x0, y0 = math.radians(52), math.radians(10), 4321000.0, 3210000.0
    e2 = e * e
    def q(p):
        s = math.sin(p)
        return (1 - e2) * (s / (1 - e2 * s * s) - 1 / (2 * e) * math.log((1 - e * s) / (1 + e * s)))
    qp, q0 = q(math.pi / 2), q(lat0)
    beta1 = math.asin(q0 / qp)
    Rq = a * math.sqrt(qp / 2)
    m1 = math.cos(lat0) / math.sqrt(1 - e2 * math.sin(lat0) ** 2)
    D = a * m1 / (Rq * math.cos(beta1))
    X, Y = x - x0, y - y0
    rho = math.hypot(X / D, D * Y)
    ce = 2 * math.asin(rho / (2 * Rq))
    qq = qp * (math.cos(ce) * math.sin(beta1) + D * Y * math.sin(ce) * math.cos(beta1) / rho)
    lon = lon0 + math.atan2(X * math.sin(ce), D * rho * math.cos(beta1) * math.cos(ce) - D * D * Y * math.sin(beta1) * math.sin(ce))
    beta = math.asin(qq / qp)
    lat = beta + (e2 / 3 + 31 * e2 ** 2 / 180 + 517 * e2 ** 3 / 5040) * math.sin(2 * beta) \
        + (23 * e2 ** 2 / 360 + 251 * e2 ** 3 / 3780) * math.sin(4 * beta) + (761 * e2 ** 3 / 45360) * math.sin(6 * beta)
    return math.degrees(lon), math.degrees(lat)


def sorok(path):
    if path.lower().endswith(".zip"):
        with zipfile.ZipFile(path) as z:
            for n in z.namelist():
                if n.lower().endswith(".csv"):
                    yield from csv.DictReader(io.TextIOWrapper(z.open(n), encoding="utf-8"))
    else:
        yield from csv.DictReader(open(path, encoding="utf-8"))


def main(fajlok):
    fs = []
    for p in fajlok:
        for r in sorok(p):
            if "easting" in r:
                lon, lat = laea_inv(float(r["easting"]), float(r["northing"]))
            else:
                lon, lat = float(r["longitude"]), float(r["latitude"])
            if not (BBOX[0] <= lon <= BBOX[2] and BBOX[1] <= lat <= BBOX[3]):
                continue
            v = float(r.get("mean_velocity") or r.get("velocity") or 0)
            fs.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [round(lon, 6), round(lat, 6)]},
                       "properties": {"v": round(v, 2)}})
    json.dump({"type": "FeatureCollection", "features": fs}, open(KI, "w", encoding="utf-8"), ensure_ascii=False)
    print(len(fs), "pont →", KI)


if __name__ == "__main__":
    main(sys.argv[1:])
