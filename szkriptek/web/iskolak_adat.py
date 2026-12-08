#!/usr/bin/env python3
"""Iskolahálózat téma adatai: web/adat/iskolak.js

Használat:  python3 szkriptek/web/iskolak_adat.py <muhely-mappa>

Bemenet (a műhely adatok/iskolak/hargita/ mappájából, GitHub Actions tölti le):
  cjsu/anexa-hotararea-19-2021-...  a megye mind a 423 oktatási egysége (SIIIR-kód, település,
                                    hivatalos név, PJ = önálló jogi személy / AR = hozzá tartozó egység)
  osm/hargita_oktatasi_intezmenyek.geojson   OpenStreetMap-pontok (pontos hely, magyar név)
  bacplus/                           BacPlus-oldalak: érettségi, felvételi, képességvizsga évenként
  tempo/                             INS TEMPO SCL*: létszámok településenként, évenként
A bölcsődék és a felsőoktatás kézi listából (lent), mert a CJSU-lista nem tartalmazza őket.
"""
import csv
import glob
import html
import json
import math
import os
import re
import sys
import unicodedata

from rapidfuzz import fuzz
from shapely.geometry import Point, shape

GYOKER = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
MUHELY = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(GYOKER), "muhely")
BE = os.path.join(MUHELY, "adatok", "iskolak", "hargita")
KI = os.path.join(GYOKER, "web", "adat", "iskolak.js")


def ekezetlen(s):
    s = (s or "").replace("ş", "ș").replace("ţ", "ț").replace("Ş", "Ș").replace("Ţ", "Ț")
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")


def norm(s):
    return " ".join(re.sub(r"[^a-z0-9 ]", " ", ekezetlen(s).lower()).split())


# ---------------------------------------------------------------- települések
FALVAK = list(csv.DictReader(open(os.path.join(GYOKER, "adatok", "kesz", "telepulesek", "hargita_falvak.csv"), encoding="utf-8")))
TELEP = {}
for f in FALVAK:
    TELEP[norm(f["nev_ro"])] = f
TELEP_ALIAS = {"misentea leliceni": "misentea"}


def telepules(ro):
    n = norm(ro)
    n = TELEP_ALIAS.get(n, n)
    if n in TELEP:
        return TELEP[n]
    for k, f in TELEP.items():  # pl. "SÂNCRĂIENI" ↔ "Sâncrăieni"
        if k.replace(" ", "") == n.replace(" ", ""):
            return f
    best = max(TELEP, key=lambda k: fuzz.ratio(k, n))
    if fuzz.ratio(best, n) >= 85:
        return TELEP[best]
    return None


# ---------------------------------------------------------------- CJSU-lista
def cjsu_lista():
    fn = glob.glob(os.path.join(BE, "cjsu", "*19-2021*_tabla.csv"))[0]
    rows = list(csv.reader(open(fn, encoding="utf-8-sig")))
    units, cur = [], None
    for r in rows:
        r = (r + [""] * 7)[:7]
        if re.match(r"^\d+\.$", r[0].strip()):
            if cur:
                units.append(cur)
            cur = {"mediu": r[1], "loc": [r[2]], "cod": [r[3]], "nev": [r[4]], "statut": [r[5]]}
        elif cur:
            for k, i in (("loc", 2), ("cod", 3), ("nev", 4), ("statut", 5)):
                if r[i].strip():
                    cur[k].append(r[i])
    units.append(cur)
    out, pj = [], None
    for u in units:
        d = {"mediu": u["mediu"], "loc": " ".join(x for x in u["loc"] if x).strip(),
             "cod": "".join(u["cod"]).strip(), "ro": re.sub(r"\s+", " ", " ".join(x for x in u["nev"] if x)).strip(),
             "statut": "".join(u["statut"]).strip()}
        d["ro"] = d["ro"].replace('""', '"')
        if d["statut"] == "PJ":
            pj = d["cod"]
            d["pj"] = None
        else:
            d["pj"] = pj
        out.append(d)
    return out


# szint: kulcs, minta a hivatalos (román) névben, magyar típusnév
SZINTEK = [
    ("spec", r"SPECIAL|EDUCA[TȚŢ]IE INCLUZIV", "Speciális nevelési központ"),
    ("post", r"POSTLICEAL", "Posztliceális iskola"),
    ("lic", r"LICEU|COLEGIU|SEMINAR", None),
    ("szak", r"PROFESIONAL", "Szakiskola"),
    ("bol", r"CRE[SȘŞ]", "Bölcsőde"),
    ("ovo", r"GR[ĂA]DINI", "Óvoda"),
    ("alt", r"GIMNAZIAL", "Általános Iskola"),
    ("ele", r"PRIMAR", "Elemi Iskola"),
]
LIC_TIPUS = [(r"COLEGIUL NA[TȚŢ]IONAL", "Nemzeti Kollégium"), (r"COLEGIUL TEHNIC", "Műszaki Kollégium"),
             (r"COLEGIUL REFORMAT", "Református Kollégium"), (r"LICEUL TEORETIC", "Elméleti Líceum"),
             (r"LICEUL TEHNOLOGIC", "Szakközépiskola (technológiai líceum)"), (r"LICEUL PEDAGOGIC", "Pedagógiai Líceum"),
             (r"LICEUL DE ART", "Művészeti Líceum"), (r"TEOLOGIC ROMANO", "Római Katolikus Teológiai Líceum"),
             (r"TEOLOGIC UNITARIAN", "Unitárius Teológiai Líceum"), (r"TEOLOGIC REFORMAT", "Református Teológiai Líceum"),
             (r"SEMINAR", "Teológiai szeminárium"), (r"SPORTIV", "Sportlíceum"), (r"LICEUL", "Líceum")]


def szint(ro):
    u = ekezetlen(ro).upper()
    for k, p, _ in SZINTEK:
        if re.search(ekezetlen(p), u):
            return k
    return "egyeb"


def tipus_hu(ro, sz):
    if sz == "lic":
        u = ekezetlen(ro).upper()
        for p, t in LIC_TIPUS:
            if re.search(ekezetlen(p), u):
                return t
    for k, _, t in SZINTEK:
        if k == sz and t:
            return t
    return "Oktatási egység"


def sajatnev(ro):
    m = re.search(r'["„“”]([^"„“”]+)["”“]', ro)
    if not m:
        return ""
    s = m.group(1).strip()
    # nagybetűs → szavanként nagy kezdőbetű (Jósika Miklós)
    kis = {"DE", "DIN", "SI", "ȘI", "ŞI", "LA", "CU"}
    ki = []
    for i, w in enumerate(s.split()):
        if w.upper() in kis and i:
            ki.append(w.lower())
        elif w.isupper():
            ki.append(".".join(x[:1] + x[1:].lower() for x in w.split(".")))
        else:
            ki.append(w)
    return " ".join(ki)


def magyar_nev(ro, sz, telep_hu):
    sn = sajatnev(ro)
    t = tipus_hu(ro, sz)
    return (f"{sn} {t}" if sn else t[:1].upper() + t[1:]) + (f", {telep_hu}" if telep_hu else "")


# ---------------------------------------------------------------- OSM
def osm_pontok():
    megye = shape(json.load(open(os.path.join(GYOKER, "adatok", "kesz", "hatarok", "hargita_megye.geojson")))["features"][0]["geometry"])
    g = json.load(open(os.path.join(BE, "osm", "hargita_oktatasi_intezmenyek.geojson"), encoding="utf-8"))
    out = []
    for f in g["features"]:
        p = f["properties"]
        lon, lat = f["geometry"]["coordinates"]
        if not megye.buffer(0.002).contains(Point(lon, lat)):
            continue
        nevek = [p.get(k, "") for k in ("name", "name:hu", "name:ro", "official_name", "alt_name", "old_name") if p.get(k)]
        a = p.get("amenity") or ""
        b = p.get("building") or ""
        tip = "ovo" if ("kindergarten" in (a, b) or a == "childcare") else "egy" if (a in ("university", "college") or b in ("university", "college")) else "isk"
        if a == "childcare" or re.search(r"b[öo]lcs|cre[sș]", norm(" ".join(nevek))):
            tip = "bol" if re.search(r"bolcs|cres", norm(" ".join(nevek))) else tip
        out.append({"lon": lon, "lat": lat, "nevek": nevek, "nn": [norm(x) for x in nevek], "tip": tip,
                    "hu": p.get("name:hu") or (p.get("name") if re.search(r"[őűáé]|iskola|óvoda|líceum|gimnázium", p.get("name", ""), re.I) else ""),
                    "id": p["osm_id"], "addr": p.get("addr:city", ""), "foglalt": False, "amenity": a})
    return out


def tav_km(a, b, c, d):
    return math.hypot((a - c) * 111.3 * math.cos(math.radians(46.5)), (b - d) * 111.3)


def illeszt(egys, osm):
    """Minden egységhez a legjobb OSM-pont: azonos jelleg (óvoda/iskola), 4 km-en belül a falutól,
    névegyezés a saját névre vagy a típusra."""
    stat = {"nev": 0, "egyetlen": 0, "falu": 0}
    for e in egys:
        f = e["_falu"]
        if not f:
            e["h"] = 0
            continue
        flon, flat = float(f["lon"]), float(f["lat"])
        kell = "ovo" if e["sz"] in ("ovo", "bol") else "isk"
        jel = [o for o in osm if not o["foglalt"] and tav_km(o["lon"], o["lat"], flon, flat) < (6 if f["rang"] == "városközpont" else 3)]
        sn = norm(sajatnev(e["ro"]))
        best, bp = None, 0
        for o in jel:
            pont = 0
            if sn and len(sn) > 3:
                pont = max(fuzz.partial_ratio(sn, n) for n in o["nn"]) if o["nn"] else 0
            elif o["nn"]:
                pont = max(fuzz.token_set_ratio(norm(e["ro"]), n) for n in o["nn"])
            if o["tip"] != kell and not (kell == "isk" and o["tip"] == "egy"):
                pont -= 40
            if pont > bp:
                best, bp = o, pont
        if best and bp >= 85:
            stat["nev"] += 1
        else:
            best = None
            # névtelen falusi egység: ha a faluban egyetlen azonos jellegű, még szabad pont van
            if not sn or f["rang"] != "városközpont":
                azon = [o for o in jel if o["tip"] == kell and tav_km(o["lon"], o["lat"], flon, flat) < 1.5]
                testver = [x for x in egys if x["_falu"] is f and (("ovo" if x["sz"] in ("ovo", "bol") else "isk") == kell)]
                if len(azon) == 1 and len(testver) == 1:
                    best = azon[0]
                    stat["egyetlen"] += 1
        if best:
            best["foglalt"] = True
            e["lon"], e["lat"], e["h"] = round(best["lon"], 5), round(best["lat"], 5), 1
            e["osm"] = best["id"]
            if best["hu"]:
                e["osm_hu"] = best["hu"]
        else:
            # közelítő hely: a falu pontja körül, jelleg szerint kicsit eltolva, hogy ne fedjék egymást
            stat["falu"] += 1
            e["h"] = 0
    # 2. kör: falun belül a legközelebbi szabad, azonos jellegű OSM-pont (névtelen párosítás, h=2)
    for e in egys:
        f = e["_falu"]
        if e.get("h") != 0 or not f:
            continue
        flon, flat = float(f["lon"]), float(f["lat"])
        kell = "ovo" if e["sz"] in ("ovo", "bol") else "isk"
        hat = 1.2 if f["rang"] != "városközpont" else 0
        jel = sorted((tav_km(o["lon"], o["lat"], flon, flat), i) for i, o in enumerate(osm)
                     if not o["foglalt"] and o["tip"] == kell and tav_km(o["lon"], o["lat"], flon, flat) < hat)
        if jel:
            o = osm[jel[0][1]]
            o["foglalt"] = True
            e["lon"], e["lat"], e["h"] = round(o["lon"], 5), round(o["lat"], 5), 2
            e["osm"] = o["id"]
            stat["falu"] -= 1
            stat["kozeli"] = stat.get("kozeli", 0) + 1
    # a közelítő pontok szétrakása a falu körül
    csop = {}
    for e in egys:
        if e.get("h") == 0 and e["_falu"]:
            csop.setdefault(e["_falu"]["nev_ro"], []).append(e)
    for falu, ee in csop.items():
        f = ee[0]["_falu"]
        for i, e in enumerate(ee):
            sz = 2 * math.pi * i / max(1, len(ee)) + 0.6
            r = 0.0025 if len(ee) > 1 else 0.0012
            e["lon"] = round(float(f["lon"]) + r * math.cos(sz) / math.cos(math.radians(46.5)), 5)
            e["lat"] = round(float(f["lat"]) + r * math.sin(sz), 5)
    return stat



# ---------------------------------------------------------------- BacPlus
def bp_szam(x):
    x = (x or "").replace("\xa0", " ").replace("%", "").replace(".", "").replace(",", ".").strip()
    try:
        return float(x)
    except ValueError:
        return None


def bp_tablak(h):
    out = []
    for t in re.findall(r"<table.*?</table>", h, re.S):
        ths = [re.sub("<[^>]+>", "", x).strip() for x in re.findall(r"<th[^>]*>(.*?)</th>", t, re.S)]
        rows = []
        for r in re.findall(r"<tr[^>]*>(.*?)</tr>", t, re.S)[1:]:
            rows.append([html.unescape(re.sub("<[^>]+>", " ", x)).replace("\xa0", " ").strip()
                         for x in re.findall(r"<td[^>]*>(.*?)</td>", r, re.S)])
        out.append((ths, rows))
    return out


def bacplus():
    """slug -> {nev, cim, lat, lon, bac: {év: [bac, felvételi, országos hely, jelöltek, átmenési %]}, en: {év: [...]}, spec}"""
    d = os.path.join(BE, "bacplus", "iskolak")
    isk = {}
    if not os.path.isdir(d):
        return isk
    for fn in sorted(os.listdir(d)):
        h = open(os.path.join(d, fn), encoding="utf-8").read()
        gimn = fn.endswith("-gimnaziu.html")
        slug = fn[2:-5].replace("-gimnaziu", "") if fn.startswith("i-") else fn[:-5]
        e = isk.setdefault(slug, {"slug": slug})
        m = re.search(r"<h1[^>]*>(.*?)</h1>", h, re.S)
        if m:
            e["nev"] = html.unescape(re.sub("<[^>]+>", "", m.group(1))).replace("\xa0", " ").strip()
        m = re.search(r"harta\?lat=([\d.]+)&amp;long=([\d.]+)", h)
        if m:
            e["lat"], e["lon"] = float(m.group(1)), float(m.group(2))
        m = re.search(r"(Str\.|Strada|Piața|Piata|Calea|Bulevardul|B-dul|Aleea|Sat |Nr\.)[^<]{3,90}", h)
        if m and "cim" not in e:
            e["cim"] = html.unescape(m.group(0)).strip()
        for ths, rows in bp_tablak(h):
            if "Medie Bac" in ths and "Rată de promovare" in ths:
                ix = {k: (ths.index(k) if k in ths else None) for k in ("Medie Bac", "Medie Admitere", "Poziție Națională Bac", "Elevi Bac", "Rată de promovare")}
                g = lambda r, k: bp_szam(r[ix[k]]) if ix[k] is not None and ix[k] < len(r) else None
                e["bac"] = {int(r[0]): [g(r, "Medie Bac"), g(r, "Medie Admitere"), g(r, "Poziție Națională Bac"),
                                        g(r, "Elevi Bac"), g(r, "Rată de promovare")] for r in rows if r and r[0].isdigit()}
            elif "Medie Evaluare" in ths:
                # év, EN-átlag, országos hely, román, matek, anyanyelv, általános iskolai átlag, végzősök
                # oszlopok: EN-átlag, országos hely, román, matek, [anyanyelv], általános iskolai átlag, végzősök
                mi = [j for j, t in enumerate(ths) if t == "Medie Matematică"]
                kol = [ths.index("Medie Evaluare"), ths.index("Poziție națională") if "Poziție națională" in ths else None,
                       ths.index("Medie Română") if "Medie Română" in ths else None, mi[0] if mi else None,
                       mi[1] if len(mi) > 1 else None, ths.index("Medie Absolvire") if "Medie Absolvire" in ths else None,
                       ths.index("Absolvenți") if "Absolvenți" in ths else None]
                e["en"] = {int(r[0]): [bp_szam(r[j]) if j is not None and j < len(r) else None for j in kol]
                           for r in rows if r and r[0].isdigit()}
            elif ths[:2] == ["Specializare", "Ultima medie"] and not gimn:
                e["spec"] = [[r[0], bp_szam(r[1]), bp_szam(r[2])] for r in rows if len(r) >= 3]
    return isk


def bp_illeszt(egys, bp):
    """BacPlus-iskola ↔ CJSU-egység: a BacPlus-pont 5 km-en belül van az egység falujától, és a név hasonló.
    Globális párosítás: a legjobb párok előbb."""
    parok = []
    for slug, b in bp.items():
        if "nev" not in b or "lat" not in b:
            continue
        nb = norm(b["nev"].split(",")[0])
        sajat = norm(re.search(r"„([^”]+)”", b["nev"]).group(1)) if "„" in b["nev"] else ""
        for i, e in enumerate(egys):
            if e["sz"] not in ("lic", "alt", "ele", "spec", "post", "szak") or not e["_falu"]:
                continue
            d = tav_km(b["lon"], b["lat"], float(e["_falu"]["lon"]), float(e["_falu"]["lat"]))
            if d > 10:
                continue
            p = fuzz.token_set_ratio(nb, norm(e["ro"])) - d * 1.5
            se = norm(sajatnev(e["ro"]))
            if sajat and se and fuzz.ratio(sajat, se) < 70:
                continue
            if not sajat and se and norm(e["_falu"]["nev_ro"]) not in nb:
                continue
            if sajat and sajat in norm(e["ro"]):
                p += 15
            if e["statut"] == "PJ":
                p += 3
            parok.append((p, slug, i))
    parok.sort(reverse=True)
    kesz_b, kesz_e, db = set(), set(), 0
    for p, slug, i in parok:
        if p < 72 or slug in kesz_b or i in kesz_e:
            continue
        egys[i]["bp"] = slug
        kesz_b.add(slug)
        kesz_e.add(i)
        db += 1
    for slug, b in bp.items():
        if slug not in kesz_b:
            b["uj"] = True
    return db


# ---------------------------------------------------------------- kézi lista: felsőoktatás
FELSO = [
    {"n": "Sapientia Erdélyi Magyar Tudományegyetem, Csíkszeredai Kar", "r": "Universitatea Sapientia, Facultatea de Științe Economice, Socio-Umane și Inginerie, Miercurea Ciuc",
     "t": "Csíkszereda", "cim": "Szabadság tér 1. (Piața Libertății nr. 1)", "osm": "sapientia", "lat": 46.36183, "lon": 25.80140,
     "hallg": [[2025, 676]], "megj": "14 alapképzési (BSc) és 5 mesterképzési szak; 2025/26-ban 676 hallgató, ebből 189 mesterképzésen.",
     "forras": "https://csik.sapientia.ro/en/facult/about-us/the-university-in-numbers"},
    {"n": "Babeș–Bolyai Tudományegyetem, Gyergyószentmiklósi Kihelyezett Tagozat", "r": "Universitatea Babeș-Bolyai, Extensia Gheorgheni",
     "t": "Gyergyószentmiklós", "cim": "Csiky-kert (Grădina Csiky)", "osm": "babes", "lat": 46.72480, "lon": 25.59720,
     "megj": "Földrajz Kar: turizmusföldrajz (magyar és román nyelven, 3 év), ökoturizmus és fenntartható fejlesztés mesterképzés.",
     "forras": "https://www.ubbcluj.ro/en/structura/unitati/extensii"},
    {"n": "Babeș–Bolyai Tudományegyetem, Székelyudvarhelyi Kihelyezett Tagozat", "r": "Universitatea Babeș-Bolyai, Extensia Odorheiu Secuiesc",
     "t": "Székelyudvarhely", "cim": "Budvár utca 2. (Str. Budvár nr. 2)", "osm": None, "lat": 46.30420, "lon": 25.29230,
     "megj": "Pszichológia és Neveléstudományok Kar: óvodai és elemi oktatás pedagógiája (magyarul, nappali és távoktatás).",
     "forras": "https://www.ubbcluj.ro/en/structura/unitati/extensii"},
]


# a falulista néhány községnevét a térkép községhatár-fájlja másképp írja (lásd Webes terkep.md)
KOZSEG_JAV = {"Oklánd": "Homoródoklánd", "Tusnád": "Csíktusnád", "Karcfalva": "Csíkkarcfalva",
              "Galambfalva / Nagygalambfalva": "Galambfalva"}
for _f in FALVAK:
    _f["kozseg_hu"] = KOZSEG_JAV.get(_f["kozseg_hu"], _f["kozseg_hu"])


# ---------------------------------------------------------------- kézi lista: bölcsődék (2026. december)
# all: 1 = működik, 2 = átadva, de még nem fogad gyereket, 3 = épül
# gy: beíratott gyerekek az INS TEMPO SCL103D szerint (a községben, évenként) – a builder tölti ki
BOLCSODE = [
    {"t": "Csíkszereda", "n": "Csíkszeredai Városi Bölcsőde", "r": "Creșe Miercurea-Ciuc", "all": 1,
     "cim": "Vár tér 1. / Mihail Sadoveanu u. 1.", "megj": "Önálló, az önkormányzathoz tartozó intézmény (a Micimackó Napközi Otthonhoz csatolását a minisztérium nem hagyta jóvá); 2026-ban május végén volt a beiratkozás.",
     "forras": "https://hargitanepe.ro/cimke/bolcsode"},
    {"t": "Gyergyószentmiklós", "n": "Gyergyószentmiklósi bölcsőde", "r": "Creșa Gheorgheni", "all": 1,
     "megj": "Működő bölcsőde a városban (INS TEMPO szerint 2014 óta folyamatosan 40–53 gyerek).", "forras": ""},
    {"t": "Székelyudvarhely", "n": "Székelyudvarhelyi bölcsőde", "r": "Creșa Odorheiu Secuiesc", "all": 1,
     "megj": "Működő bölcsőde a városban (INS TEMPO szerint 58–81 gyerek évente). A városnak a „Sfânta Ana” programban egy új bölcsődét is jóváhagytak.",
     "forras": "https://economedia.ro/?p=130628"},
    {"t": "Székelykeresztúr", "n": "Székelykeresztúri bölcsőde", "r": "Creșa Cristuru Secuiesc", "all": 1,
     "megj": "Működő bölcsőde (INS TEMPO szerint 56–85 gyerek évente). Mellette épül egy új, 40 férőhelyes bölcsőde is.", "forras": ""},
    {"t": "Székelykeresztúr", "n": "Székelykeresztúr, új bölcsőde (épül)", "r": "Creșă nouă Cristuru Secuiesc", "all": 3, "fh": 40,
     "megj": "2026 őszén a belső munkák kezdődtek; a polgármester szerint 2027 elején adhatják át.", "forras": "https://hargitanepe.ro/cimke/bolcsode"},
    {"t": "Gyergyóremete", "n": "Gyergyóremetei bölcsőde", "r": "Creșa Remetea", "all": 1,
     "megj": "2022 óta működik (20–27 gyerek).", "forras": ""},
    {"t": "Madéfalva", "n": "Madéfalvi bölcsőde", "r": "Creșa Siculeni", "all": 1,
     "megj": "2022 óta működik (kb. 20 gyerek).", "forras": ""},
    {"t": "Balánbánya", "n": "Balánbányai magyar óvoda és bölcsőde", "r": "", "all": 1,
     "megj": "2019-ben adták át, magyar állami támogatással; a bölcsőde és a kétcsoportos óvoda együtt 36 gyereket lát el.",
     "forras": "https://www.origo.hu/nagyvilag/2019/11/magyar-allami-tamogatassal-epult-ovodakat-adtak-at-vasarnap-szekelyfoldon"},
    {"t": "Korond", "n": "Korondi bölcsőde (új)", "r": "Creșa Corund", "all": 2, "fh": 40,
     "megj": "Új bölcsőde az országos bölcsődeépítési programból, 2026 márciusában adták át.", "forras": "https://hargitanepe.ro/cimke/bolcsode"},
    {"t": "Csíkbánkfalva", "n": "Csíkbánkfalvi bölcsőde (új)", "r": "Creșa Bancu, comuna Ciucsângeorgiu", "all": 1, "fh": 40,
     "megj": "PNRR-ből épült, 2026. július 23-án adták át; a tanfelügyelőség tartalék állásaival elindult.", "forras": "https://hargitanepe.ro/hirek/hargita-megye/bolcsodeket-avattak-csikbankfalvan-es-simenfalvan-2026-07-24"},
    {"t": "Siménfalva", "n": "Siménfalvi bölcsőde (új)", "r": "Creșa Șimonești", "all": 2, "fh": 40,
     "megj": "2026. július 23-án adták át, de 2026 szeptemberében üres volt: a kormány nem hagyta jóvá a működéshez szükséges állásokat.", "forras": "https://hargitanepe.ro/cimke/bolcsode"},
    {"t": "Parajd", "n": "Parajdi bölcsőde (új)", "r": "Creșa Praid", "all": 2, "fh": 40,
     "megj": "2026. július végén adták át a Bányakertben (konyhával, mosodával, 18 munkahellyel), de 2026 szeptemberében még nem indult: hiányoztak a jóváhagyott állások.", "forras": "https://www.hargitanepe.ro/hirek/kiemelt/beerett-hat-ev-munkaja"},
    {"t": "Szentlélek", "n": "Székelyszentléleki bölcsőde (új)", "r": "Creșa Bisericani, comuna Lupeni", "all": 2, "fh": 70,
     "megj": "Hétcsoportos, 70 férőhelyes; 2025 novemberében avatták, Hargita megyében az első a CNI-programból. 2026 szeptemberében indulásra készen állt.", "forras": "https://szekelyhon.ro/aktualis/hetcsoportos-bolcsodet-avattak-szekelyszentleleken"},
    {"t": "Csíkszentsimon", "n": "Csíkszentsimoni bölcsőde (épül)", "r": "Creșa Sânsimion", "all": 3,
     "megj": "2026 augusztusában 95%-ban kész volt; az önkormányzat 120 napot kapott a befejezésre.", "forras": "https://hargitanepe.ro/cimke/bolcsode"},
    {"t": "Kápolnásfalu", "n": "Kápolnásfalusi bölcsőde (épül)", "r": "Creșa Căpâlnița", "all": 3,
     "megj": "2026 novemberében került tető alá.", "forras": "https://hargitanepe.ro/cimke/bolcsode"},
]
BOL_ALL = {1: "működik", 2: "átadva, de még nem fogad gyereket", 3: "épül"}


def legkozelebbi_falu(lon, lat):
    return min(FALVAK, key=lambda f: tav_km(lon, lat, float(f["lon"]), float(f["lat"])))


def kerekit(x, n=2):
    return None if x is None else (int(x) if float(x).is_integer() else round(x, n))


def main():
    egys = cjsu_lista()
    for e in egys:
        e["sz"] = szint(e["ro"])
        e["_falu"] = telepules(e["loc"])
    hiany = sorted({e["loc"] for e in egys if not e["_falu"]})
    if hiany:
        print("nem talált település:", hiany)
    osm = osm_pontok()
    print("OSM-pont a megyében:", len(osm))
    print("OSM-illesztés:", illeszt(egys, osm))
    bp = bacplus()
    print("BacPlus-iskola:", len(bp), "párosítva:", bp_illeszt(egys, bp))
    return egys, osm, bp


def siiir_letszam():
    """data.gov.ro „Elevi înmatriculați” (SIIIR), Hargita, 2015–2025: egység -> {év: tanulók}, PJ -> {év: tanulók}.
    A 2020-as év csak PJ-szinten van meg."""
    fn = os.path.join(BE, "datagov", "hargita_elevi_inmatriculati_2015-2025.csv")
    if not os.path.exists(fn):
        return {}, {}
    egyseg, pj = {}, {}
    for r in csv.DictReader(open(fn, encoding="utf-8-sig")):
        if "club" in norm(r["nivel"]) or "palat" in norm(r["nivel"]):
            continue
        ev, n = int(r["ev_tanev_kezdete"]), int(float(r["elevi"] or 0))
        pj.setdefault(r["cod_pj"], {}).setdefault(ev, 0)
        pj[r["cod_pj"]][ev] += n
        if ev != 2020:
            e = egyseg.setdefault(r["cod_unitate"], {}).setdefault(ev, {})
            e[r["nivel"]] = e.get(r["nivel"], 0) + n
            if n:
                NYELV.setdefault(r["cod_unitate"], {}).setdefault(ev, set()).add(r["limba_predare"])
            SIIIR_NEV.setdefault(nev_kulcs(r["denumire_unitate"]), set()).add(r["cod_unitate"])
    return egyseg, pj


NYELV = {}  # egység -> {év: tannyelvek} (SIIIR)
SIIIR_NEV = {}  # normalizált hivatalos név -> SIIIR-kódok
ALIAS = {}  # régi SIIIR-kód -> új kód
EVF = ["Clasa pregătitoare", "Clasa I", "Clasa a II-a", "Clasa a III-a", "Clasa a IV-a", "Clasa a V-a", "Clasa a VI-a", "Clasa a VII-a", "Clasa a VIII-a"]


def evfolyamok():
    """SIIIR 2025/26, osztályonként (data.gov.ro elevi-inmatriculati-2025, a hargitai sorok; Zsolt Chrome-jából):
    egység -> {"e": [előkészítő, I, …, VIII. osztály tanulói], "s": [összevont (simultán) osztályban tanuló évfolyamok]}.
    Csak a tömegoktatás (Masă), a speciális osztályok nélkül."""
    fn = os.path.join(BE, "datagov", "elevi_hargita_osztalyonkent_2025.json")
    if not os.path.exists(fn):
        return {}
    ki = {}
    for r in json.load(open(fn, encoding="utf-8"))["sorok"]:
        if r[7] not in EVF or r[8] != "Masă":
            continue
        x = ki.setdefault(r[2], {"e": [0] * 9, "s": set()})
        i = EVF.index(r[7])
        x["e"][i] += int(r[14] or 0)
        if r[11] == "Simultan" or r[12]:
            x["s"].add(i)
    return ki


def nev_kulcs(s):
    return " ".join(re.sub(r"[^a-z0-9 ]", " ", norm(s)).split())
# a SIIIR szintjei a térkép rövid kódjaival (a legutóbbi tanév tényleges szintjeihez)
SZINT25 = {"Antepreşcolar": "bol", "Antepreșcolar": "bol", "Preșcolar": "ovo", "Preşcolar": "ovo", "Primar": "ele", "Gimnazial": "alt",
           "Liceal": "lic", "Profesional": "pro", "Postliceal": "post"}


# 2017–2019 között a Tamási Áron Gimnázium általános iskolai tagozata külön SIIIR-kódot kapott
VIZSGA_ALIAS = {"1962105998": "1961100021"}


def hivatalos_vizsgak():
    """Oktatási Minisztérium, data.gov.ro jelöltszintű adataiból összesítve (muhely: vizsga_osszesit.py).
    kód -> {"bac": {év: [jelölt, vizsgázó, átment, átmenési %, átlag]},
            "en": {év: [jelölt, vizsgázó, átlag, 5 fölötti %, román, anyanyelv, matek]}}"""
    fn = os.path.join(BE, "datagov", "hargita_vizsgak_iskolankent.csv")
    if not os.path.exists(fn):
        return {}
    gy = {}
    for r in csv.DictReader(open(fn, encoding="utf-8")):
        kod = VIZSGA_ALIAS.get(r["cod_siiir"], r["cod_siiir"])
        d = gy.setdefault(kod, {}).setdefault(r["vizsga"], {}).setdefault(int(r["ev"]), [])
        d.append(r)
    f = lambda x: float(x) if x not in ("", None) else None
    ki = {}
    for kod, vv in gy.items():
        for viz, evek in vv.items():
            for ev, rr in evek.items():
                n = sum(int(r["jelolt"]) for r in rr)
                p = sum(int(r["prezent"]) for r in rr)

                def sulyozott(mezo):
                    s = [(f(r[mezo]), int(r["prezent"])) for r in rr if f(r[mezo]) is not None]
                    w = sum(b for _, b in s)
                    return round(sum(a * b for a, b in s) / w, 2) if w else None
                if viz == "bac":
                    pr = sum(int(r["promovat"] or 0) for r in rr)
                    sor = [n, p, pr, round(100 * pr / p, 1) if p else None, sulyozott("medie")]
                else:
                    p5 = sum(int(r["peste5"] or 0) for r in rr)
                    sor = [n, p, sulyozott("medie"), round(100 * p5 / p, 1) if p else None,
                           sulyozott("medie_romana"), sulyozott("medie_materna"), sulyozott("medie_matematica")]
                ki.setdefault(kod, {}).setdefault(viz, {})[ev] = sor
    return ki


# Kézzel megadott helyek (Zsolt helyismerete alapján); h = 3: „kézzel megadott hely”.
# Vágás és Dobó iskolája: a vágási Szent Ilona-templommal szemben, a DC19-es út nyugati oldalán,
# egymás alatt (É–D), kb. 22 m-re egymástól, hogy nagyobb nagyításon mindkét kör külön látsszon.
KEZI_HELY = {
    'ȘCOALA GIMNAZIALĂ "MÁRTON ÁRON" TĂIETURA': (25.19774, 46.29192),
    "ȘCOALA PRIMARĂ DOBENI": (25.19774, 46.29172),
}


def epit():
    egys, osm, bp = main()
    sl_egys, sl_pj = siiir_letszam()
    # Ha egy egység SIIIR-kódja közben megváltozott (pl. Vágás 2023 után), a régi és az új kód adatait
    # a hivatalos név egyezése alapján összefűzzük; az új kódot csak egy egységhez kötjük.
    ev_max = max(max(v) for v in sl_egys.values())
    kodok = {e["cod"] for e in egys}
    for e in egys:
        c = e["cod"]
        if c in sl_egys and ev_max in sl_egys[c]:
            continue
        for uj in SIIIR_NEV.get(nev_kulcs(e["ro"]), set()):
            if uj != c and uj not in kodok and uj in sl_egys:
                regi = sl_egys.get(c, {})
                sl_egys[c] = {**regi, **sl_egys[uj]}
                NYELV.setdefault(c, {}).update(NYELV.get(uj, {}))
                print("kódváltás:", e["ro"], c, "->", uj)
                ALIAS[c] = uj
                break
    evf = evfolyamok()
    hv = hivatalos_vizsgak()
    kod2id = {}
    feats = []
    for i, e in enumerate(egys):
        kod2id[e["cod"]] = i
    for i, e in enumerate(egys):
        f = e["_falu"]
        b = bp.get(e.get("bp")) if e.get("bp") else None
        lon, lat, h = e["lon"], e["lat"], e["h"]
        if b and "lat" in b:
            lon, lat, h = round(b["lon"], 5), round(b["lat"], 5), 1
        if e["ro"] in KEZI_HELY:
            lon, lat = KEZI_HELY[e["ro"]]
            h = 3
        nev_hu = e.get("osm_hu") if e.get("osm_hu") and e["h"] == 1 and len(e["osm_hu"]) > 8 else magyar_nev(e["ro"], e["sz"], "")
        # az OSM-név néha egy épületrészé (pl. „... I-VIII. osztályok”): a líceumnál ezt levágjuk
        nev_hu = re.sub(r"\s+I-VIII\.? osztályok$", "", nev_hu) if e["sz"] == "lic" else nev_hu
        p = {"i": i, "n": nev_hu, "r": e["ro"], "sz": e["sz"], "st": e["statut"], "t": f["nev_hu"], "k": f["kozseg_hu"], "h": h, "m": e["mediu"][:1], "c": e["cod"]}
        if e["pj"] is not None and e["pj"] in kod2id:
            p["pj"] = kod2id[e["pj"]]
        if e["cod"] in sl_egys:
            ss = sl_egys[e["cod"]]
            p["l"] = [[ev, sum(ss[ev].values())] for ev in sorted(ss)]
            p["ln"] = p["l"][-1][1] if p["l"][-1][0] == max(sl_egys[e["cod"]]) else 0
            # a legutóbbi tanév (2025/26) tényleges szintjei: hány gyerek, diák szintenként, és a tannyelv
            ev25 = max(max(v) for v in sl_egys.values())
            if ev25 in ss:
                n25 = {}
                for niv, db in ss[ev25].items():
                    k = SZINT25.get(niv)
                    if k and db:
                        n25[k] = n25.get(k, 0) + db
                if n25:
                    p["n25"] = n25
                ny = NYELV.get(e["cod"], {}).get(ev25, set())
                p["ny"] = ("h" if any("maghiar" in x for x in ny) else "") + ("r" if any("român" in x for x in ny) else "") + ("n" if any("german" in x for x in ny) else "")
        if e["statut"] == "PJ" and e["cod"] in sl_pj:
            p["lpj"] = [[ev, v] for ev, v in sorted(sl_pj[e["cod"]].items())]
        ev_ = evf.get(ALIAS.get(e["cod"], e["cod"]))
        if ev_ and any(ev_["e"]):
            p["evf"] = ev_["e"]
            if ev_["s"]:
                p["szim"] = sorted(ev_["s"])
        if str(e["cod"]) in hv:
            h_ = hv[str(e["cod"])]
            if "bac" in h_:
                p["obac"] = [[ev] + v for ev, v in sorted(h_["bac"].items())]
            if "en" in h_:
                p["oen"] = [[ev] + v for ev, v in sorted(h_["en"].items())]
        if b:
            p["bp"] = b["slug"]
            if b.get("cim"):
                p["cim"] = b["cim"]
            if b.get("bac"):
                p["bac"] = [[ev] + [kerekit(x) for x in v] for ev, v in sorted(b["bac"].items())]
            if b.get("en"):
                p["en"] = [[ev] + [kerekit(x) for x in v] for ev, v in sorted(b["en"].items())]
            if b.get("spec"):
                p["spec"] = [[x[0], kerekit(x[1]), kerekit(x[2])] for x in b["spec"]]
        feats.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [lon, lat]}, "properties": p})
    # csak a BacPlusban szereplő (a 2021-es listában még nem volt, vagy nem párosult)
    for slug, b in sorted(bp.items()):
        if not b.get("uj") or "lat" not in b:
            continue
        f = legkozelebbi_falu(b["lon"], b["lat"])
        nev = b["nev"].split(",")[0]
        sz = szint(nev)
        p = {"i": len(feats), "n": magyar_nev(nev, sz, ""), "r": b["nev"], "sz": sz, "st": "", "t": f["nev_hu"], "k": f["kozseg_hu"], "h": 1,
             "bp": slug, "uj": 1}
        if b.get("cim"):
            p["cim"] = b["cim"]
        if b.get("bac"):
            p["bac"] = [[ev] + [kerekit(x) for x in v] for ev, v in sorted(b["bac"].items())]
        if b.get("en"):
            p["en"] = [[ev] + [kerekit(x) for x in v] for ev, v in sorted(b["en"].items())]
        feats.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [round(b["lon"], 5), round(b["lat"], 5)]}, "properties": p})
    # bölcsődék: kézi lista (hírek, önkormányzati oldalak, INS TEMPO) + OSM
    falu_nev = {f["nev_hu"]: f for f in FALVAK}
    tempo_bol = tempo_bolcsode()
    db_falu = {}
    for b in BOLCSODE:
        f = falu_nev[b["t"]]
        j = db_falu.get(b["t"], 0)
        db_falu[b["t"]] = j + 1
        lon = round(float(f["lon"]) - 0.0018 + 0.0012 * j, 5)
        lat = round(float(f["lat"]) - 0.0012 - 0.0008 * j, 5)
        p = {"i": len(feats), "n": b["n"], "r": b["r"], "sz": "bol", "st": "", "t": b["t"], "k": f["kozseg_hu"], "h": 0,
             "all": b["all"], "megj": BOL_ALL[b["all"]][:1].upper() + BOL_ALL[b["all"]][1:] + ". " + b["megj"]}
        if b.get("cim"):
            p["cim"] = b["cim"]
        if b.get("fh"):
            p["fh"] = b["fh"]
        if b.get("forras"):
            p["forras"] = b["forras"]
        if b["all"] == 1 and f["kozseg_hu"] in tempo_bol and "(új)" not in b["n"]:
            p["hallg"] = tempo_bol[f["kozseg_hu"]]
        feats.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [lon, lat]}, "properties": p})
    for o in osm:
        if o["tip"] == "bol":
            f = legkozelebbi_falu(o["lon"], o["lat"])
            feats.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [round(o["lon"], 5), round(o["lat"], 5)]},
                          "properties": {"i": len(feats), "n": o["hu"] or o["nevek"][0], "r": "", "sz": "bol", "st": "", "t": f["nev_hu"],
                                         "k": f["kozseg_hu"], "h": 1, "osm": o["id"]}})
    # felsőoktatás
    for u in FELSO:
        lon, lat = u["lon"], u["lat"]
        if u["osm"]:
            jo = [o for o in osm if o["tip"] == "egy" and any(u["osm"] in n for n in o["nn"])]
            if jo:
                lon, lat = round(jo[0]["lon"], 5), round(jo[0]["lat"], 5)
        f = legkozelebbi_falu(lon, lat)
        p = {"i": len(feats), "n": u["n"], "r": u["r"], "sz": "fel", "st": "", "t": u["t"], "k": f["kozseg_hu"], "h": 1,
             "cim": u["cim"], "megj": u["megj"], "forras": u["forras"]}
        if u.get("hallg"):
            p["hallg"] = u["hallg"]
        feats.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [lon, lat]}, "properties": p})

    # megyei rangsorok évenként, a minisztérium jelöltszintű adataiból (data.gov.ro);
    # ahol ez nincs meg (pl. EN 2014, 2017), ott a BacPlus adataiból
    rang = {"bac": {}, "en": {}}
    for ft in feats:
        p = ft["properties"]
        for ev, n, pr, prom, rata, atl in p.get("obac", []):
            if atl is not None and pr >= 5:
                rang["bac"].setdefault(ev, []).append([p["i"], atl, rata, pr, None])
        for ev, n, pr, atl, p5, *_ in p.get("oen", []):
            if atl is not None and pr >= 3:
                rang["en"].setdefault(ev, []).append([p["i"], atl, pr, p5])
    rang_forras = {k: {ev: "min" for ev in rang[k]} for k in rang}
    hiv = {k: set(rang[k]) for k in rang}
    for ft in feats:
        p = ft["properties"]
        for ev, bacm, adm, poz, elevi, prom in p.get("bac", []):
            if ev not in hiv["bac"] and bacm is not None and elevi and elevi >= 5:
                rang["bac"].setdefault(ev, []).append([p["i"], bacm, prom, elevi, adm])
                rang_forras["bac"][ev] = "bp"
        for r in p.get("en", []):
            ev, enm, poz = r[0], r[1], r[2]
            if ev not in hiv["en"] and enm is not None and r[7]:
                rang["en"].setdefault(ev, []).append([p["i"], enm, r[7], None])
                rang_forras["en"][ev] = "bp"
    for k in rang:
        for ev in rang[k]:
            rang[k][ev].sort(key=lambda x: -x[1])
            for j, x in enumerate(rang[k][ev]):
                ft = feats[x[0]]["properties"]
                ft.setdefault("rang_" + k, {})[ev] = j + 1
    for ft in feats:
        p = ft["properties"]
        if p["sz"] == "lic" and (p.get("en") or p.get("oen")):
            p["sz2"] = "alt"
    import collections
    print("szintek:", collections.Counter(f["properties"]["sz"] for f in feats))
    print("hely:", collections.Counter(f["properties"]["h"] for f in feats))
    print("rangsor évek:", {k: {ev: len(v) for ev, v in sorted(rang[k].items())} for k in rang})
    print("rangsor forrás:", rang_forras)
    ki = {"keszult": "2026-12-03", "egysegek": {"type": "FeatureCollection", "features": feats}, "rang": rang, "rang_forras": rang_forras}
    tempo = tempo_adat()
    if tempo:
        ki["kozseg"], ki["megye"] = tempo
    utan = utanpotlas()
    if utan:
        ki["utan"] = utan
    with open(KI, "w", encoding="utf-8") as f:
        f.write("window.HARGITA_ISK=" + json.dumps(ki, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print("kész:", KI, os.path.getsize(KI) // 1024, "KB")


TEMPO_SZINT = [  # (minta a normalizált címkére, magyar név, elsőbbség: kisebb = jobb)
    (r"^total$", "Összesen", 0),
    (r"crese", "Bölcsőde", 0),
    (r"gradinite", "Óvoda", 0),
    (r"primar inclusiv", "Elemi (I–IV.)", 0), (r"invatamantul primar$", "Elemi (I–IV.)", 1),
    (r"gimnazial inclusiv", "Általános (V–VIII.)", 0), (r"invatamantul gimnazial$", "Általános (V–VIII.)", 1),
    (r"liceal$", "Líceum", 0),
    (r"profesional$", "Szakiskola", 0),
    (r"postliceal", "Posztliceális", 0),
    (r"cursanti inscrisi in invatamantul universitar licenta", "Egyetem", 0),
]
TEMPO_SORREND = ["Összesen", "Bölcsőde", "Óvoda", "Elemi (I–IV.)", "Általános (V–VIII.)", "Líceum", "Szakiskola", "Posztliceális", "Egyetem"]


def tempo_szint(x):
    n = norm(x)
    if "special primar" in n or "special gimnazial" in n or "primar si gimnazial" in n:
        return None, 9
    for m, h, e in TEMPO_SZINT:
        if re.search(m, n):
            return h, e
    return None, 9


def tempo_bolcsode():
    """község -> [[év, beíratott bölcsődések]] (INS TEMPO SCL103D, 'Copii inscrisi in crese')."""
    fn = glob.glob(os.path.join(BE, "tempo", "SCL103D_*.csv"))
    if not fn:
        return {}
    uat = {norm(f["kozseg_ro"]): f["kozseg_hu"] for f in FALVAK}
    ki = {}
    for r in list(csv.reader(open(fn[0], encoding="utf-8-sig")))[1:]:
        if len(r) < 6 or "crese" not in norm(r[0]):
            continue
        loc = re.sub(r"^(municipiul|orasul|oras|comuna) ", "", norm(re.sub(r"^\s*\d+\s*", "", r[2])))
        k = uat.get(loc)
        if k:
            ki.setdefault(k, []).append([int(re.sub(r"\D", "", r[3])), int(float(r[5]))])
    return {k: sorted(v) for k, v in ki.items()}


def tempo_adat():
    """INS TEMPO SCL103D: tanulólétszám szintenként, községenként (UAT), évenként."""
    fn = glob.glob(os.path.join(BE, "tempo", "SCL103D_*.csv"))
    if not fn:
        return None
    rows = list(csv.reader(open(fn[0], encoding="utf-8-sig")))
    if len(rows) < 2:
        return None
    fej = [norm(x) for x in rows[0]]
    iszint = next(i for i, x in enumerate(fej) if x.startswith("niveluri"))
    iloc = next(i for i, x in enumerate(fej) if x.startswith("localitati"))
    iev = next(i for i, x in enumerate(fej) if x.startswith("ani"))
    uat = {}
    for f in FALVAK:
        uat[norm(f["kozseg_ro"])] = f["kozseg_hu"]
    adat, evek = {}, set()
    for r in rows[1:]:
        if len(r) <= max(iszint, iloc, iev):
            continue
        h, elso = tempo_szint(r[iszint])
        if not h:
            continue
        loc = norm(re.sub(r"^\s*\d+\s*", "", r[iloc]))
        loc = re.sub(r"^(municipiul|orasul|oras|comuna) ", "", loc)
        k = uat.get(loc) or next((v for kk, v in uat.items() if kk.replace(" ", "") == loc.replace(" ", "")), None)
        if not k:
            continue
        ev = int(re.sub(r"\D", "", r[iev]))
        try:
            v = int(float(r[-1]))
        except ValueError:
            continue
        evek.add(ev)
        d = adat.setdefault(k, {}).setdefault(h, {})
        if ev not in d or elso < d[ev][1]:
            d[ev] = (v, elso)
    if not adat:
        return None
    evek = sorted(evek)
    sorrend = TEMPO_SORREND
    kozseg, megye = {}, {}
    for k, d in adat.items():
        szint = {h: [d[h][e][0] if e in d[h] else None for e in evek] for h in sorrend if h in d and any(x[0] for x in d[h].values())}
        kozseg[k] = {"evek": evek, "szint": szint}
        for h, l in szint.items():
            m = megye.setdefault(h, [None] * len(evek))
            for j, v in enumerate(l):
                if v is not None:
                    m[j] = (m[j] or 0) + v
    print("TEMPO: ", len(kozseg), "község,", evek[0], "–", evek[-1])
    megye = {h: megye[h] for h in TEMPO_SORREND if h in megye}
    return kozseg, {"evek": evek, "szint": megye}


def tempo_uat(loc, uat):
    """'85127 MUGENI' / '83320 MUNICIPIUL MIERCUREA CIUC' -> magyar községnév (FALVAK kozseg_hu)."""
    loc = norm(re.sub(r"^\s*\d+\s*", "", loc))
    loc = re.sub(r"^(municipiul|orasul|oras|comuna) ", "", loc)
    return uat.get(loc) or next((v for kk, v in uat.items() if kk.replace(" ", "") == loc.replace(" ", "")), None)


def utanpotlas():
    """Óvodai utánpótlás községenként (INS TEMPO):
    POP201D: élveszületések az anya lakhelye szerint, évenként;
    POP107D: a 0–6 évesek száma lakcím szerint, január 1-jén (a legutóbbi év).
    Kimenet: {"szul_evek": [...], "kor_ev": 2026, "kozseg": {név: {"szul": [...], "kor": [0..6 évesek]}}, "megye": {...}}"""
    fb = glob.glob(os.path.join(BE, "tempo", "POP201D_*.csv"))
    fk = glob.glob(os.path.join(BE, "tempo", "POP107D_*.csv"))
    if not fb or not fk:
        return None
    uat = {norm(f["kozseg_ro"]): f["kozseg_hu"] for f in FALVAK}
    szul, evek = {}, set()
    for r in csv.DictReader(open(fb[0], encoding="utf-8-sig")):
        k = tempo_uat(r["Localitati"], uat)
        if not k:
            continue
        ev = int(re.sub(r"\D", "", r["Ani"]))
        evek.add(ev)
        szul.setdefault(k, {})[ev] = int(float(r["Valoare"]))
    kor, kor_ev = {}, None
    for r in csv.DictReader(open(fk[0], encoding="utf-8-sig")):
        k = tempo_uat(r["Localitati"], uat)
        m = re.match(r"\s*(\d+) ani", r["Varste si grupe de varsta"])
        if not k or not m or r["Sexe"].strip() != "Total":
            continue
        kor_ev = int(re.sub(r"\D", "", r["Ani"]))
        kor.setdefault(k, [None] * 7)[int(m.group(1))] = int(float(r["Valoare"]))
    evek = sorted(evek)
    kozseg = {k: {"szul": [szul.get(k, {}).get(e) for e in evek], "kor": kor.get(k, [None] * 7)} for k in sorted(set(szul) | set(kor))}
    megye = {"szul": [sum(v["szul"][j] or 0 for v in kozseg.values()) for j in range(len(evek))],
             "kor": [sum(v["kor"][a] or 0 for v in kozseg.values()) for a in range(7)]}
    print("utánpótlás:", len(kozseg), "község; születések", evek[0], "–", evek[-1], "; életkor", kor_ev, "jan. 1.")
    return {"szul_evek": evek, "kor_ev": kor_ev, "kozseg": kozseg, "megye": megye}


if __name__ == "__main__":
    epit()
