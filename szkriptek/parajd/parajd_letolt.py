"""Parajd-esettanulmány: adatok letöltése (GitHub Actionben fut, mert innen a szerverek elérhetők).

1. Sentinel-2 L2A kivágatok Parajd körül (AWS Earth Search, nyílt, fiók nélkül):
   minden felhőmentes felvétel 2023 tavasza óta, valódi színes JPEG, Web Mercatorban.
   Kimenet: web/kepek/parajd/s2/AAAA-HH-NN.jpg + web/kepek/parajd/s2/lista.json
2. OpenStreetMap (Overpass): a Korond-patak, a Kis-Küküllő Balázsfalváig, a Só-szoros környéke.
   Kimenet: adatok/kesz/parajd/osm_*.geojson
3. Próbák (nem kötelező, ha nem sikerül, megy tovább): INS TEMPO turizmus-táblák metaadata, EGMS-végpont.
   Kimenet: adatok/kesz/parajd/proba_*.json|txt
"""
import datetime as dt
import json
import os
import sys
import time

import numpy as np
import requests

GYOKER = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
KEP = os.path.join(GYOKER, "web", "kepek", "parajd", "s2")
KESZ = os.path.join(GYOKER, "adatok", "kesz", "parajd")
os.makedirs(KEP, exist_ok=True)
os.makedirs(KESZ, exist_ok=True)

# Kivágat: Parajd, a Sóhegy, a Só-szoros és a Korond-patak alsó szakasza (kb. 7,5 × 5,5 km)
BBOX = (25.075, 46.528, 25.170, 46.578)  # nyugat, dél, kelet, észak (WGS84)
# Szűkebb kör a felhőszámításhoz: a sóbánya és a szoros
MAG = (25.108, 46.542, 25.135, 46.560)
NYUJTAS = [3.9, 1.35]  # reflektancia-szorzó és gamma (minden képre ugyanaz, hogy összevethetők legyenek)
UA = {"User-Agent": "hargita-terkep (oktatasi projekt; github.com/szaszfzsolt/hargita-terkep)"}


def naplo(*a):
    print(*a, flush=True)


# ---------------------------------------------------------------- Sentinel-2
def s2():
    import rasterio
    from rasterio.enums import Resampling
    from rasterio.vrt import WarpedVRT
    from rasterio.warp import transform_bounds
    from PIL import Image
    from pystac_client import Client

    kat = Client.open("https://earth-search.aws.element84.com/v1")
    keres = kat.search(collections=["sentinel-2-l2a"], bbox=BBOX,
                       datetime="2023-03-01/" + dt.date.today().isoformat(),
                       query={"eo:cloud_cover": {"lt": 60}}, max_items=2000)
    elemek = list(keres.items())
    naplo("S2-találat:", len(elemek))

    # Web Mercator rács, 10 m-es képpont
    xmin, ymin, xmax, ymax = transform_bounds("EPSG:4326", "EPSG:3857", *BBOX)
    res = 10.0
    W, H = int(round((xmax - xmin) / res)), int(round((ymax - ymin) / res))
    from affine import Affine
    tr = Affine(res, 0, xmin, 0, -res, ymax)
    mx0, my0, mx1, my1 = transform_bounds("EPSG:4326", "EPSG:3857", *MAG)
    c0, c1 = int((mx0 - xmin) / res), int((mx1 - xmin) / res)
    r0, r1 = int((ymax - my1) / res), int((ymax - my0) / res)

    regi = {}
    lp = os.path.join(KEP, "lista.json")
    if os.path.exists(lp):
        r = json.load(open(lp, encoding="utf-8"))
        if r.get("nyujtas") == NYUJTAS:  # ha a színezés változott, mindent újra
            for e in r["kepek"]:
                regi[e["datum"]] = e

    def olvas(href, resamp=Resampling.bilinear):
        with rasterio.open(href) as src:
            with WarpedVRT(src, crs="EPSG:3857", transform=tr, width=W, height=H, resampling=resamp) as v:
                return v.read(1)

    napok = {}
    for it in sorted(elemek, key=lambda i: i.datetime):
        nap = it.datetime.date().isoformat()
        napok.setdefault(nap, []).append(it)

    kesz = dict(regi)
    for nap, its in napok.items():
        if nap in kesz:
            continue
        # azonos napon több csempe is lehet: a legkevésbé felhős
        it = sorted(its, key=lambda i: i.properties.get("eo:cloud_cover", 100))[0]
        try:
            scl = olvas(it.assets["scl"].href, Resampling.nearest)
        except Exception as e:  # noqa
            naplo(nap, "SCL hiba:", e)
            continue
        ervenyes = scl > 0
        if ervenyes.mean() < 0.95:
            naplo(nap, "nincs teljes lefedés", round(float(ervenyes.mean()), 2))
            continue
        rossz = np.isin(scl, [3, 8, 9, 10, 11])  # árnyék, felhő, cirrus, hó
        felho = float(rossz.mean())
        felho_mag = float(rossz[r0:r1, c0:c1].mean())
        if felho > 0.05 or felho_mag > 0.01:
            naplo(nap, "felhős", round(felho, 3), round(felho_mag, 3))
            continue
        try:
            sav = [olvas(it.assets[k].href).astype("float32") for k in ("red", "green", "blue")]
        except Exception as e:  # noqa
            naplo(nap, "sávhiba:", e)
            continue
        pb = float(it.properties.get("s2:processing_baseline", "0") or 0)
        eltol = 1000.0 if (pb >= 4.0 and not it.properties.get("earthsearch:boa_offset_applied", False)) else 0.0
        rgb = np.dstack([np.clip((b - eltol) / 10000.0, 0, 1) for b in sav])
        # egységes nyújtás minden képre (összevethetők), enyhe gamma
        rgb = np.clip(rgb * NYUJTAS[0], 0, 1) ** (1 / NYUJTAS[1])
        img = Image.fromarray((rgb * 255).astype("uint8"))
        fn = nap + ".jpg"
        img.save(os.path.join(KEP, fn), quality=84, optimize=True, progressive=True)
        kesz[nap] = {"datum": nap, "fajl": fn, "felho": round(felho, 4), "id": it.id,
                     "muhold": it.properties.get("platform", "")}
        naplo(nap, "kész", it.id)

    lon0, lat0, lon1, lat1 = BBOX
    from rasterio.warp import transform as wtr
    xs, ys = wtr("EPSG:3857", "EPSG:4326", [xmin, xmax], [ymax, ymin])
    ki = {"bbox_wgs84": [xs[0], ys[1], xs[1], ys[0]],
          "sarkok": [[xs[0], ys[0]], [xs[1], ys[0]], [xs[1], ys[1]], [xs[0], ys[1]]],
          "meret": [W, H], "felbontas_m": res, "nyujtas": NYUJTAS,
          "forras": "Copernicus Sentinel-2 L2A (ESA), AWS Earth Search (Element 84)",
          "kepek": sorted(kesz.values(), key=lambda e: e["datum"])}
    json.dump(ki, open(lp, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    naplo("S2 kész:", len(ki["kepek"]), "felhőmentes kép")


# ---------------------------------------------------------------- OSM
OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]


def overpass(q):
    for url in OVERPASS:
        for _ in range(3):
            try:
                r = requests.post(url, data={"data": q}, headers=UA, timeout=180)
                if r.status_code == 200:
                    return r.json()
                naplo("overpass", url, r.status_code)
            except Exception as e:  # noqa
                naplo("overpass hiba", e)
            time.sleep(10)
    raise RuntimeError("Overpass nem válaszolt")


def geojson(d, nev):
    fs = []
    for el in d["elements"]:
        if el["type"] == "way" and "geometry" in el:
            co = [[round(p["lon"], 6), round(p["lat"], 6)] for p in el["geometry"]]
            zart = len(co) > 3 and co[0] == co[-1]
            t = el.get("tags", {})
            poli = zart and (t.get("building") or t.get("landuse") or t.get("natural") in ("water",) or t.get("area") == "yes" or t.get("amenity") or t.get("leisure") or t.get("tourism"))
            g = {"type": "Polygon", "coordinates": [co]} if poli else {"type": "LineString", "coordinates": co}
            fs.append({"type": "Feature", "geometry": g, "properties": dict(t, _id="w%d" % el["id"])})
        elif el["type"] == "node" and el.get("tags"):
            fs.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [round(el["lon"], 6), round(el["lat"], 6)]},
                       "properties": dict(el["tags"], _id="n%d" % el["id"])})
    json.dump({"type": "FeatureCollection", "features": fs}, open(os.path.join(KESZ, nev), "w", encoding="utf-8"), ensure_ascii=False)
    naplo(nev, len(fs), "elem")


def osm_egy(q, nev):
    if os.path.exists(os.path.join(KESZ, nev)) and os.environ.get("OSM_UJRA") != "1":
        naplo(nev, "már megvan, kihagyom")
        return
    try:
        geojson(overpass(q), nev)
    except Exception as e:  # noqa
        naplo("HIBA", nev, repr(e))
    time.sleep(5)


def osm():
    s, w, n, e = 46.50, 25.03, 46.62, 25.25
    q_helyi = f"""[out:json][timeout:120];
(
  way["waterway"]({s},{w},{n},{e});
  way["natural"="water"]({s},{w},{n},{e});
  way["man_made"~"pipeline|dyke|embankment|weir|dam"]({s},{w},{n},{e});
  way["waterway"~"dam|weir|canal|ditch|culvert"]({s},{w},{n},{e});
  way["landuse"~"industrial|quarry"]({s},{w},{n},{e});
  nwr["tourism"]({s},{w},{n},{e});
  nwr["leisure"~"water_park|sports_centre"]({s},{w},{n},{e});
  nwr["industrial"="mine"]({s},{w},{n},{e});
  nwr["man_made"~"mineshaft|adit"]({s},{w},{n},{e});
  nwr["historic"="mine"]({s},{w},{n},{e});
  nwr["natural"~"sinkhole|cliff|peak|bare_rock"]({s},{w},{n},{e});
  way["highway"~"primary|secondary|tertiary"]({s},{w},{n},{e});
  way["railway"]({s},{w},{n},{e});
);
out tags geom;"""
    osm_egy(q_helyi, "osm_helyi.geojson")
    # A Korond-patak teljes hossza és a Kis-Küküllő Parajdtól a torkolatig (Balázsfalva)
    q_vizek = """[out:json][timeout:180];
(
  way["waterway"="river"]["name"~"Târnava Mică|Tarnava Mica|Kis-Küküllő"](46.0,23.8,46.75,25.4);
  way["waterway"]["name"~"Corund|Korond"](46.35,25.0,46.65,25.35);
  way["waterway"="river"]["name"~"Târnava$|^Târnava Mare|Mureș"](45.95,23.5,46.3,24.0);
);
out tags geom;"""
    osm_egy(q_vizek, "osm_vizek.geojson")
    q_tel = """[out:json][timeout:120];
node["place"~"city|town|village"](46.05,23.85,46.62,25.30);
out body;"""
    osm_egy(q_tel, "osm_telepulesek.geojson")


# ---------------------------------------------------------------- INS TEMPO
TEMPO = "http://statistici.insse.ro:8077/tempo-ins/"
TELEP = {"PRAID": "Parajd", "CORUND": "Korond", "SOVATA": "Szováta"}


def tempo_tabla(kod):
    meta = requests.get(TEMPO + "matrix/" + kod, headers=UA, timeout=90).json()
    dims = meta["dimensionsMap"]
    valaszt = []
    for d in dims:
        o = d["options"]
        lab = d["label"].lower()
        if "structuri" in lab:
            o = [x for x in o if x["label"].strip().lower() == "total"]
        elif lab.startswith("judete"):
            o = [x for x in o if x["label"].strip() in ("Harghita", "Mures")]
        elif lab.startswith("localitati"):
            o = [x for x in o if any(x["label"].upper().endswith(" " + t) for t in TELEP)]
        valaszt.append(o)
    det = meta["details"]
    body = {"language": "ro", "encQuery": ":".join(", ".join(str(x["nomItemId"]) for x in o) for o in valaszt),
            "matCode": kod, "matMaxDim": det["matMaxDim"], "matUMSpec": det["matUMSpec"], "matRegJ": det.get("matRegJ", 0)}
    r = requests.post(TEMPO + "pivot", json=body, headers=UA, timeout=300)
    naplo(kod, "pivot", r.status_code, len(r.text))
    open(os.path.join(KESZ, "tempo_%s.csv" % kod), "w", encoding="utf-8").write(r.text)


def tempo():
    for kod in ("TUR104E", "TUR105H"):
        try:
            tempo_tabla(kod)
        except Exception as e:  # noqa
            naplo("TEMPO hiba", kod, repr(e))
        time.sleep(3)


# ---------------------------------------------------------------- próbák
def probak():
    ki = {}
    for kod in ("TUR104E", "TUR105H", "TUR104C", "TUR105F"):
        url = "http://statistici.insse.ro:8077/tempo-ins/matrix/" + kod
        try:
            r = requests.get(url, headers=UA, timeout=60)
            ki[kod] = {"status": r.status_code}
            if r.status_code == 200:
                json.dump(r.json(), open(os.path.join(KESZ, "proba_tempo_%s.json" % kod), "w", encoding="utf-8"), ensure_ascii=False)
        except Exception as e:  # noqa
            ki[kod] = {"hiba": str(e)[:200]}
    for url in ("https://egms.land.copernicus.eu/", "https://egms.land.copernicus.eu/api/", "https://egms.land.copernicus.eu/insar-api/"):
        try:
            r = requests.get(url, headers=UA, timeout=60)
            ki[url] = {"status": r.status_code, "eleje": r.text[:400]}
        except Exception as e:  # noqa
            ki[url] = {"hiba": str(e)[:200]}
    json.dump(ki, open(os.path.join(KESZ, "proba_eredmeny.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    naplo(json.dumps(ki, ensure_ascii=False)[:3000])


if __name__ == "__main__":
    lepesek = sys.argv[1:] or ["s2", "osm", "tempo"]
    for l in lepesek:
        try:
            {"s2": s2, "osm": osm, "tempo": tempo, "probak": probak}[l]()
        except Exception as e:  # noqa
            naplo("HIBA a(z)", l, "lépésben:", repr(e))
            if l == "s2":
                raise
