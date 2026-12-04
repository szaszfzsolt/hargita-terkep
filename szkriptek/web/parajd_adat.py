"""A Parajd-esettanulmány adatai a weblaphoz: web/adat/parajd.js (window.PARAJD).

Bemenet (a „Parajd adatok” GitHub Action tölti le, lásd szkriptek/parajd/parajd_letolt.py):
  web/kepek/parajd/s2/lista.json           Sentinel-2 kivágatok listája
  adatok/kesz/parajd/osm_*.geojson         vizek, létesítmények, települések (OSM)
  adatok/kesz/parajd/tempo_*.csv           INS TEMPO turizmus (TUR104E, TUR105H)
  adatok/kesz/parajd/egms_*.geojson        EGMS talajmozgás (ha már megvan)
Futtatás: python3 szkriptek/web/parajd_adat.py
"""
import csv
import glob
import io
import json
import math
import os
import re

GY = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
KESZ = os.path.join(GY, "adatok", "kesz", "parajd")
WEB = os.path.join(GY, "web")


def be(p):
    return json.load(open(p, encoding="utf-8"))


def tav(a, b):
    return math.hypot((b[0] - a[0]) * math.cos(math.radians(a[1])) * 111.32, (b[1] - a[1]) * 110.57)


def egyszerusit(c, tol=0.00012):
    """Douglas–Peucker fokban (kb. 10 m)."""
    if len(c) < 3:
        return c
    a, b = c[0], c[-1]
    dx, dy = b[0] - a[0], b[1] - a[1]
    n = math.hypot(dx, dy) or 1e-12
    dmax, imax = 0, 0
    for i in range(1, len(c) - 1):
        d = abs(dy * (c[i][0] - a[0]) - dx * (c[i][1] - a[1])) / n
        if d > dmax:
            dmax, imax = d, i
    if dmax > tol:
        return egyszerusit(c[: imax + 1], tol)[:-1] + egyszerusit(c[imax:], tol)
    return [a, b]


def lanc(vonalak, kezdo):
    """Vonaldarabok összefűzése egy kezdőpontból, folyásirányban."""
    vonalak = [list(v) for v in vonalak]
    ut = [kezdo]
    while True:
        veg = ut[-1]
        jo = None
        for v in vonalak:
            if tav(v[0], veg) < 0.5:
                jo = v
                break
            if tav(v[-1], veg) < 0.5:
                jo = v[::-1]
                break
        if jo is None:
            break
        vonalak = [v for v in vonalak if v is not jo and v != jo[::-1] and v != jo]
        ut.extend(jo[1:])
    return ut


def main():
    vizek = be(os.path.join(KESZ, "osm_vizek.geojson"))["features"]
    helyi = be(os.path.join(KESZ, "osm_helyi.geojson"))["features"]

    # Kis-Küküllő Parajdtól a Nagy-Küküllőig (Balázsfalva)
    tm = [f["geometry"]["coordinates"] for f in vizek if f["properties"].get("name") == "Târnava Mică"]
    parajd_pont = min((c[0] for c in tm), key=lambda p: -p[0])  # a legkeletibb kezdőpont
    kuk = lanc(tm, parajd_pont)
    kuk = egyszerusit([[round(x, 5), round(y, 5)] for x, y in kuk], 0.0004)
    print("Kis-Küküllő:", len(kuk), "pont,", round(sum(tav(a, b) for a, b in zip(kuk, kuk[1:])), 1), "km")

    # Korond-patak Korondtól Parajdig
    ko = [f["geometry"]["coordinates"] for f in vizek if f["properties"].get("name") == "Corund"]
    kor = lanc(ko, min([p for c in ko for p in (c[0], c[-1])], key=lambda p: p[1]))
    kor = egyszerusit([[round(x, 6), round(y, 6)] for x, y in kor], 0.00004)
    print("Korond-patak:", len(kor), "pont,", round(sum(tav(a, b) for a, b in zip(kor, kor[1:])), 1), "km")

    # Fontos pontok (OSM + kézi) – 'l': melyik lépésnél látszanak
    def osm_pont(feltetel):
        for f in helyi:
            if feltetel(f["properties"]):
                g = f["geometry"]
                if g["type"] == "Point":
                    return g["coordinates"]
                c = g["coordinates"][0] if g["type"] == "Polygon" else g["coordinates"]
                return [round(sum(p[0] for p in c) / len(c), 6), round(sum(p[1] for p in c) / len(c), 6)]
    bejarat = osm_pont(lambda p: p.get("name") == "Salina Praid" and p.get("tourism") == "attraction" and "landuse" not in p)
    sohegy = osm_pont(lambda p: p.get("name") == "Dealul Sării")
    strand = osm_pont(lambda p: p.get("name") == "Ștrand Praid")
    wellness = osm_pont(lambda p: p.get("name") == "Wellness Center Praid")
    # A Só-szoros: a patak azon pontja, amely a Sóhegy csupasz sófelszínéhez (OSM: Salina Praid kőfejtő) a legközelebb van
    so_felszin = osm_pont(lambda p: p.get("name") == "Salina Praid" and p.get("landuse") == "quarry")
    szoros = min(kor, key=lambda p: tav(p, so_felszin))
    print("bejárat", bejarat, "Sóhegy", sohegy, "Só-szoros", szoros, "sófelszín", so_felszin)
    pontok = [
        ("Sóbánya (bejárat)", bejarat, "so majus osszevet radar jovo turizmus"),
        ("Sóhegy", sohegy, "so radar jovo"),
        ("Só-szoros", szoros, "so patak majus osszevet radar jovo"),
        ("Strand", strand, "turizmus"),
        ("Fürdő (wellness)", wellness, "turizmus"),
    ]
    pontok_fc = {"type": "FeatureCollection", "features": [
        {"type": "Feature", "geometry": {"type": "Point", "coordinates": c}, "properties": {"n": n, "l": l}} for n, c, l in pontok if c]}

    # Települések magyar névvel
    MAGYAR = {"Praid": ("Parajd", "hol patak sos turizmus vege"), "Corund": ("Korond", "patak vege"),
              "Sovata": ("Szováta", "vege"), "Sărățeni": ("Sóvárad", "sos"),
              "Sângeorgiu de Pădure": ("Erdőszentgyörgy", "sos"), "Ghindari": ("Makfalva", "sos"),
              "Târnăveni": ("Dicsőszentmárton", "sos"), "Blaj": ("Balázsfalva", "sos")}
    tp = os.path.join(KESZ, "osm_telepulesek.geojson")
    tel = []
    if os.path.exists(tp):
        for f in be(tp)["features"]:
            n = f["properties"].get("name")
            if n in MAGYAR and f["geometry"]["type"] == "Point":
                hu, l = MAGYAR[n]
                if any(t["properties"]["n"] == hu for t in tel):
                    continue
                tel.append({"type": "Feature", "geometry": f["geometry"], "properties": {"n": hu, "ro": n, "l": l}})
    print("települések:", [t["properties"]["n"] for t in tel])

    # Szállások és vendéglátás Parajdon (OSM)
    TIP = {"guest_house": "panzió, vendégház", "hotel": "szálloda", "chalet": "kulcsosház, faház", "motel": "motel",
           "hostel": "hostel", "apartment": "apartman", "camp_site": "kemping", "spa_resort": "fürdő"}
    szall = []
    for f in helyi:
        p = f["properties"]
        if p.get("tourism") in TIP:
            g = f["geometry"]
            c = g["coordinates"] if g["type"] == "Point" else (g["coordinates"][0][0] if g["type"] == "Polygon" else g["coordinates"][0])
            if 25.085 <= c[0] <= 25.16 and 46.53 <= c[1] <= 46.575:
                szall.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": c},
                              "properties": {"n": p.get("name", ""), "t": TIP[p["tourism"]]}})
    print("szállás Parajdon:", len(szall))

    # Sentinel-2
    s2 = be(os.path.join(WEB, "kepek", "parajd", "s2", "lista.json"))
    kepek = s2["kepek"]

    def kozel(d):
        from datetime import date
        t = date.fromisoformat(d)
        return min(range(len(kepek)), key=lambda i: abs((date.fromisoformat(kepek[i]["datum"]) - t).days))
    tiszta = [i for i, k in enumerate(kepek) if k["felho"] < 0.005 and k["datum"][5:7] in ("05", "06", "07", "08", "09", "10")]
    kep_idx = {"elotte": kozel("2024-07-16"), "utana": kozel("2025-07-26"), "utolso": tiszta[-1]}

    # Nézetek
    def keret(c, pad=0.02):
        xs = [p[0] for p in c]; ys = [p[1] for p in c]
        return [[min(xs) - pad, min(ys) - pad], [max(xs) + pad, max(ys) + pad]]
    megye = be(os.path.join(WEB, "adat", "megye.geojson"))
    geoms = megye.get("geometries") or [f["geometry"] for f in megye.get("features", [])] or [megye.get("geometry")]
    mc = [p for g in geoms for poly in (g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]) for p in poly[0]]
    nezet = {
        "hol": {"bounds": keret(mc, 0.05)},
        "so": {"center": [szoros[0] + 0.002, szoros[1] + 0.001], "zoom": 14.4, "pitch": 62, "bearing": -35},
        "patak": {"bounds": keret(kor, 0.012)},
        "majus": {"center": [szoros[0] + 0.001, szoros[1] + 0.002], "zoom": 14.9},
        "osszevet": {"center": [szoros[0] + 0.001, szoros[1] + 0.002], "zoom": 14.9},
        "sos": {"bounds": keret(kuk, 0.04)},
        "radar": {"center": [szoros[0] + 0.002, szoros[1] + 0.001], "zoom": 14.6, "pitch": 58, "bearing": 25},
        "turizmus": {"center": [bejarat[0] - 0.004, bejarat[1] + 0.002], "zoom": 13.9},
        "jovo": {"center": [szoros[0] + 0.001, szoros[1] + 0.001], "zoom": 14.7, "pitch": 50, "bearing": -70},
        "vege": {"center": [25.12, 46.535], "zoom": 10.3},
    }

    # Turizmus: INS TEMPO
    tur = None
    tp = os.path.join(KESZ, "tempo_TUR104E.csv")
    if os.path.exists(tp):
        sor = list(csv.reader(io.StringIO(open(tp, encoding="utf-8").read())))
        evek = {}
        for r in sor[1:]:
            t = ",".join(r)
            if "PRAID" not in t.upper():
                continue
            m = re.search(r"Anul (\d{4})", t)
            v = r[-1].strip()
            if m and re.match(r"^\d+$", v):
                evek[int(m.group(1))] = int(v)
        if evek:
            tur = {"cim": "Szálláshelyekre érkezett turisták Parajd községben, évente", "forras": "INS TEMPO, TUR104E",
                   "evek": [[e, evek[e]] for e in sorted(evek) if e >= 2012]}
            print("turizmus:", tur["evek"])
    tp = os.path.join(KESZ, "tempo_TUR105H.csv")
    HO = ["ianuarie", "februarie", "martie", "aprilie", "mai", "iunie", "iulie", "august", "septembrie", "octombrie", "noiembrie", "decembrie"]
    if tur and os.path.exists(tp):
        hav = {}
        for r in csv.reader(io.StringIO(open(tp, encoding="utf-8").read())):
            t = ",".join(r)
            m = re.search(r"Luna (\w+) (\d{4})", t)
            v = r[-1].strip()
            if "PRAID" in t.upper() and m and re.match(r"^\d+$", v):
                hav["%s-%02d" % (m.group(2), HO.index(m.group(1)) + 1)] = int(v)
        tur["honapok"] = [[k, hav[k]] for k in sorted(hav) if k >= "2019-01"]
        tur["honap_forras"] = "INS TEMPO, TUR105H"
        ev = {}
        for k, v in hav.items():
            ev.setdefault(k[:4], 0)
            ev[k[:4]] += v
        print("vendégéjszakák évente:", ev)

    # EGMS (ha már megvan)
    egms = None
    for p in sorted(glob.glob(os.path.join(KESZ, "egms_*.geojson"))):
        egms = be(p)

    ki = {"s2": {"sarkok": s2["sarkok"], "bbox_wgs84": s2["bbox_wgs84"], "meret": s2["meret"],
                 "kepek": [{"datum": k["datum"], "fajl": k["fajl"]} for k in kepek]},
          "kepek": kep_idx, "nezet": nezet, "kozep": [round((szoros[0] + bejarat[0]) / 2, 5), round((szoros[1] + bejarat[1]) / 2, 5)],
          "vizek": {"type": "FeatureCollection", "features": [{"type": "Feature", "geometry": {"type": "LineString", "coordinates": kuk}, "properties": {"k": "tm", "n": "Kis-Küküllő"}}]},
          "korond": {"type": "FeatureCollection", "features": [{"type": "Feature", "geometry": {"type": "LineString", "coordinates": kor}, "properties": {"n": "Korond-patak"}}]},
          "pontok": pontok_fc, "telepulesek": {"type": "FeatureCollection", "features": tel},
          "szallasok": {"type": "FeatureCollection", "features": szall}, "turizmus": tur, "egms": egms}
    s = "window.PARAJD=" + json.dumps(ki, ensure_ascii=False, separators=(",", ":")) + ";\n"
    open(os.path.join(WEB, "adat", "parajd.js"), "w", encoding="utf-8").write(s)
    print("kész: web/adat/parajd.js,", round(len(s) / 1024), "KB")


if __name__ == "__main__":
    main()
