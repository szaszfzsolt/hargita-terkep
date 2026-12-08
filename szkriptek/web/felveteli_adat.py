"""Líceumi felvételi (repartizare computerizată) a webes térképhez: honnan hova mennek a nyolcadikosok.

Bemenet: a műhely adatok/iskolak/hargita/admitere/admitere_hargita_*.json fájlja (static.admitere.edu.ro,
az 1. etap számítógépes elosztása, jelöltenként, név nélkül; Zsolt Chrome-jából letöltve):
  - a hargitai líceumokba elosztott összes jelölt (a más megyékből jöttek is),
  - a más megyék líceumaiba elosztott hargitai jelöltek.
Kimenet: web/adat/felveteli.js (window.HARGITA_FELV), az iskolák indexével (web/adat/iskolak.js, „c” = SIIIR-kód).

Futtatás (előbb az iskolak_adat.py):
    python3 szkriptek/web/felveteli_adat.py <muhely>
"""
import glob
import json
import os
import sys

ITT = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(ITT, "..", "..", "web")
PROFIL = {"Real": 0, "Umanist": 1, "Tehnic": 2, "Servicii": 3, "Resurse naturale și protecția mediului": 4}
JUDET_KOD = {"ALBA": "AB", "ARAD": "AR", "ARGES": "AG", "BACAU": "BC", "BIHOR": "BH", "BISTRITA-NASAUD": "BN", "BOTOSANI": "BT",
             "BRASOV": "BV", "BRAILA": "BR", "BUCURESTI": "B", "BUZAU": "BZ", "CARAS-SEVERIN": "CS", "CALARASI": "CL", "CLUJ": "CJ",
             "CONSTANTA": "CT", "COVASNA": "CV", "DAMBOVITA": "DB", "DOLJ": "DJ", "GALATI": "GL", "GIURGIU": "GR", "GORJ": "GJ",
             "HUNEDOARA": "HD", "IALOMITA": "IL", "IASI": "IS", "ILFOV": "IF", "MARAMURES": "MM", "MEHEDINTI": "MH", "MURES": "MS",
             "NEAMT": "NT", "OLT": "OT", "PRAHOVA": "PH", "SATU MARE": "SM", "SALAJ": "SJ", "SIBIU": "SB", "SUCEAVA": "SV",
             "TELEORMAN": "TR", "TIMIS": "TM", "TULCEA": "TL", "VASLUI": "VS", "VALCEA": "VL", "VRANCEA": "VN"}


def main(muhely):
    s = open(os.path.join(WEB, "adat", "iskolak.js"), encoding="utf-8").read()
    isk = json.loads(s[s.index("=") + 1:].rstrip().rstrip(";"))
    kod = {f["properties"]["c"]: f["properties"]["i"] for f in isk["egysegek"]["features"] if f["properties"].get("c")}
    sorok, evek, hiany = [], set(), 0
    for fn in sorted(glob.glob(os.path.join(muhely, "adatok", "iskolak", "hargita", "admitere", "admitere_hargita_*.json"))):
        d = json.load(open(fn, encoding="utf-8"))
        licee = {x["l"]: x["lc"] for y in d.get("licee", {}) for x in d["licee"][y]}
        for ev, ja, jp, sc, _s, madm, _mev, _mabs, _nro, _nmate, _lm, _nlm, liceu, spec in d["sorok"]:
            evek.add(ev)
            hazai = jp == "HARGHITA"
            oi = kod.get(sc, -1) if hazai else -1
            if hazai and oi < 0:
                hiany += 1
            lnev = liceu.split(" | ")[0]
            if not lnev:
                di = -2  # nem kapott helyet az 1. etapban
            elif ja == "HR":
                di = kod.get(licee.get(lnev), -1)
                if di < 0:
                    hiany += 1
            else:
                di = -1
            pr = PROFIL.get(liceu.split(" | ")[1].split("/")[0], 9) if " | " in liceu else 9
            ny = "h" if "maghiar" in spec else "r" if "român" in spec else ""
            x = ja if di == -1 else (JUDET_KOD.get(jp.replace("Ş", "S").replace("Ș", "S").replace("Ţ", "T").replace("Ț", "T").replace("Ă", "A").replace("Â", "A").replace("Î", "I"), jp) if not hazai else 0)
            try:
                m = round(float(madm) * 100)
            except ValueError:
                m = None
            sorok.append([ev, oi, di, m, pr, ny, x])
    ki = {"keszult": "2026-12-08", "evek": sorted(evek),
          "forras": "Oktatási Minisztérium, admitere.edu.ro: líceumi felvételi, számítógépes elosztás (1. etap), jelöltenként, név nélkül",
          "profil": ["reál", "humán", "műszaki", "szolgáltatás", "természeti erőforrások, környezetvédelem"],
          "mezok": ["év", "honnan (iskola indexe, −1: más megye)", "hova (líceum indexe, −1: más megye, −2: nem kapott helyet)", "felvételi átlag ×100", "profil", "tannyelv", "megye kódja"],
          "s": sorok}
    open(os.path.join(WEB, "adat", "felveteli.js"), "w", encoding="utf-8").write("window.HARGITA_FELV=" + json.dumps(ki, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print("kész: web/adat/felveteli.js,", len(sorok), "jelölt,", sorted(evek), "; párosítatlan iskola:", hiany)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else os.path.join(ITT, "..", "..", "..", "muhely"))
