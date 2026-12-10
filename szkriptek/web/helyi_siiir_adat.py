"""Helyi SIIIR-adatok (az iskola saját tanulólistájából) a térképre – ott, ahol hozzáférünk (most: Bögöz község).

Bemenet: a műhelyben lévő, név nélküli összesítő (eszkozok/iskolak/ovodasok_siiir.py kimenete):
  muhely/adatok/iskolak/hargita/siiir_ovodasok/bogoz-2026-2027/ovodasok_reszletes.csv
Kimenet: web/adat/helyi_siiir.js (window.HARGITA_HELYI). A weboldalra csak település × csoport és
település × korcsoport összeg kerül, nemek szerinti bontás nem.

Futtatás: python3 szkriptek/web/helyi_siiir_adat.py [a reszletes.csv útvonala]
"""
import collections
import csv
import json
import os
import sys

ITT = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(ITT, "..", "..", "web")
CSV = sys.argv[1] if len(sys.argv) > 1 else "/home/claude/muhely/adatok/iskolak/hargita/siiir_ovodasok/bogoz-2026-2027/ovodasok_reszletes.csv"
KOZSEG, TANEV, KESZULT = "Bögöz", "2026/27", "2026-12-07"
KOROK = ["2 év alatti", "2 éves", "3 éves", "4 éves", "5 éves", "6 éves"]
CSOP = ["kiscsoport", "középső csoport", "nagycsoport", "vegyes csoport"]


def main():
    isk = open(os.path.join(WEB, "adat", "iskolak.js"), encoding="utf-8").read()
    isk = json.loads(isk[isk.index("=") + 1:].rstrip().rstrip(";"))
    egys = {str(f["properties"].get("c")): f["properties"] for f in isk["egysegek"]["features"]}
    tel = collections.OrderedDict()
    for r in csv.DictReader(open(CSV, encoding="utf-8-sig"), delimiter=";"):
        p = egys.get(r["SIIIR-kód"].strip())
        if not p:
            sys.exit("ismeretlen SIIIR-kód: " + r["SIIIR-kód"])
        x = tel.setdefault(p["t"], {"t": p["t"], "kod": r["SIIIR-kód"].strip(), "n": p["n"], "ossz": 0,
                                    "tavaly": (p.get("n25") or {}).get("ovo"), "csop": collections.Counter(), "kor": collections.Counter()})
        v = int(r["Létszám"])
        x["ossz"] += v
        x["csop"][r["Csoport"]] += v
        x["kor"][r["Korcsoport"]] += v
    T = []
    for x in sorted(tel.values(), key=lambda y: -y["ossz"]):
        T.append({"t": x["t"], "kod": x["kod"], "n": x["n"], "ossz": x["ossz"], "tavaly": x["tavaly"],
                  "csop": [x["csop"].get(c, 0) for c in CSOP], "kor": [x["kor"].get(k, 0) for k in KOROK]})
    ki = {"kozseg": {KOZSEG: {"tanev": TANEV, "datum": KESZULT, "korok": KOROK, "csoportok": CSOP, "kornap": "2026-09-01",
                              "forras": "az iskola SIIIR-tanulólistája (" + KESZULT + "), név nélkül összesítve", "telep": T}}}
    open(os.path.join(WEB, "adat", "helyi_siiir.js"), "w", encoding="utf-8").write(
        "window.HARGITA_HELYI=" + json.dumps(ki, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print(json.dumps(ki, ensure_ascii=False)[:600])


if __name__ == "__main__":
    main()
