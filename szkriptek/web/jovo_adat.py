"""„Ki jár majd iskolába?” – előrejelzés községenként és településenként, 2026/27–2031/32.

Bemenet (a térkép meglévő adataiból, új letöltés nélkül):
  - web/adat/iskolak.js: SIIIR 2025/26, beíratottak évfolyamonként (előkészítő–VIII.) iskolánként („evf”),
    INS TEMPO SCL103D, elemi és felső tagozatos létszám községenként 1992–2025 (az ellenőrzéshez);
  - web/adat/nepesseg.js: INS TEMPO POP201D, élveszületések az anya lakhelye szerint, községenként 2005–2025 („szh”).

Módszer (évjárat-továbbvezetés):
  - A 2025/26-os g. évfolyamos (előkészítő = 0) gyerekek 2025-6-g-ben születtek.
  - Ami már iskolában van, az évről évre egy évfolyammal feljebb lép, ugyanabban az iskolában (elemi tagozaton belül,
    felső tagozaton belül).
  - Az új előkészítősök: a 6 évvel korábbi születések × a község „elemi aránya” (2025/26-ban hány elemis jut egy
    helyben született gyerekre). Az új ötödikesek: a 11 évvel korábbi születések × a község „felső tagozatos aránya”.
    Ezek az arányok magukban hordozzák a bejárást (városba, központi faluba) és az elvándorlást.
  - Településre (iskolára): a község új előkészítőseit és ötödikeseit a település mai részesedése szerint osztjuk el.
  - 2031/32-ig minden évjárat megszületett (a 2025-ös születések adják a 2031-es előkészítősöket).

Ellenőrzés: ugyanez az arányos módszer a TEMPO-idősoron visszafelé (pl. 2019-es arány → 2025-ös létszám).

Futtatás: python3 szkriptek/web/jovo_adat.py   → web/adat/jovo.js (window.HARGITA_JOVO)
"""
import json
import os

ITT = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(ITT, "..", "..", "web")
EL, FE = "Elemi (I–IV.)", "Általános (V–VIII.)"
H = 6  # előrejelzési évek


def js(fn):
    s = open(os.path.join(WEB, "adat", fn), encoding="utf-8").read()
    return json.loads(s[s.index("=") + 1:].rstrip().rstrip(";"))


def main():
    isk, nep = js("iskolak.js"), js("nepesseg.js")
    units = [f["properties"] for f in isk["egysegek"]["features"]]
    B = max(p["l"][-1][0] for p in units if p.get("l"))  # 2025 = a 2025/26-os tanév

    def szul(k, ev):
        s = nep["kozseg"][k]["szh"]
        i = ev - s.get("ev0", 2005)
        return s["sz"][i] if 0 <= i < len(s["sz"]) else None

    # évfolyamok községenként és településenként (az iskolák összege)
    koz, tel = {}, {}
    for p in units:
        if not p.get("evf"):
            continue
        for d, kulcs in ((koz, p["k"]), (tel, (p["k"], p["t"]))):
            x = d.setdefault(kulcs, [0] * 9)
            for g, v in enumerate(p["evf"]):
                x[g] += v
    evek = list(range(B + 1, B + H + 1))

    def arany(k, E):
        bp = sum(szul(k, B - 6 - g) or 0 for g in range(5))
        bv = sum(szul(k, B - 6 - g) or 0 for g in range(5, 9))
        return (sum(E[:5]) / bp if bp else 0.0), (sum(E[5:]) / bv if bv else 0.0)

    def kozseg_jovo(k, E):
        fP, fV = arany(k, E)
        out = {}
        for t in evek:
            d, v = t - B, []
            for g in range(9):
                g0, c = g - d, t - 6 - g
                if g0 >= 0 and (g0 < 5) == (g < 5):
                    v.append(E[g0])
                else:
                    v.append((szul(k, c) or 0) * (fP if g < 5 else fV))
            out[t] = v
        return out, fP, fV

    K, T = {}, []
    for k, E in sorted(koz.items()):
        if k not in nep["kozseg"]:
            print("nincs születési adat:", k)
            continue
        P, fP, fV = kozseg_jovo(k, E)
        K[k] = {"e": E, "p": {t: [round(x, 1) for x in P[t]] for t in evek}, "fP": round(fP, 3), "fV": round(fV, 3),
                "sz": [szul(k, y) for y in range(B - 14, B + 1)]}
        sE, sV = sum(E[:5]), sum(E[5:])
        for (kk, t_), X in tel.items():
            if kk != k:
                continue
            shP = sum(X[:5]) / sE if sE else 0
            shV = sum(X[5:]) / sV if sV else 0
            pp = {}
            for t in evek:
                d, v = t - B, []
                for g in range(9):
                    g0 = g - d
                    v.append(X[g0] if g0 >= 0 and (g0 < 5) == (g < 5) else P[t][g] * (shP if g < 5 else shV))
                pp[t] = [round(x, 1) for x in v]
            T.append({"k": k, "t": t_, "e": X, "p": pp})
    M = {"e": [sum(x["e"][g] for x in K.values()) for g in range(9)],
         "p": {t: [round(sum(x["p"][t][g] for x in K.values()), 1) for g in range(9)] for t in evek}}

    # ellenőrzés a TEMPO-idősoron: a T0. évi arány × születések → a 2025-ös tényleges létszám
    def tempo(k, sz, ev):
        Kx = isk["kozseg"].get(k)
        if not Kx or sz not in Kx["szint"] or ev not in Kx["evek"]:
            return None
        return Kx["szint"][sz][Kx["evek"].index(ev)]

    def bsum(k, a, b):
        v = [szul(k, y) for y in range(a, b + 1)]
        return None if None in v else sum(v)

    def becs(k, sz, T0, t):
        rng = (lambda u: (u - 10, u - 6)) if sz == EL else (lambda u: (u - 14, u - 11))
        b0, b1, a0 = bsum(k, *rng(T0)), bsum(k, *rng(t)), tempo(k, sz, T0)
        return a0 / b0 * b1 if b0 and b1 and a0 is not None else None

    pont = []
    for sz, nev in ((EL, "elemi"), (FE, "felső")):
        for T0 in (2019, 2020, 2021, 2022):
            if sz == FE and T0 < 2019:
                continue
            hib, naiv, n = [], [], 0
            for k in K:
                a = tempo(k, sz, B)
                p = becs(k, sz, T0, B)
                if a is None or a < 20 or p is None:
                    continue
                hib.append(abs(p - a) / a)
                naiv.append(abs((tempo(k, sz, T0) or 0) - a) / a)
            hib.sort()
            pont.append({"szint": nev, "t0": T0, "ev": B, "n": len(hib), "kozep": round(sum(hib) / len(hib) * 100, 1),
                         "med": round(hib[len(hib) // 2] * 100, 1), "naiv": round(sum(naiv) / len(naiv) * 100, 1),
                         "p80": round(hib[int(len(hib) * 0.8)] * 100, 1)})
            print("ellenőrzés", nev, T0, "→", B, pont[-1])
    me = sum(M["e"][:5]), sum(M["e"][5:])
    mp = sum(M["p"][B + H][:5]), sum(M["p"][B + H][5:])
    print("megye", B, "elemi", me[0], "felső", me[1], "|", B + H, "elemi", round(mp[0]), "felső", round(mp[1]),
          "| előkészítő", M["e"][0], "→", round(M["p"][B + H][0]), "| ötödik", M["e"][5], "→", round(M["p"][B + H][5]))
    ki = {"keszult": "2026-12-10", "alap": B, "evek": evek, "szul0": B - 14, "kozseg": K, "telep": T, "megye": M, "pontossag": pont}
    with open(os.path.join(WEB, "adat", "jovo.js"), "w", encoding="utf-8") as f:
        f.write("window.HARGITA_JOVO=" + json.dumps(ki, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print("kész: web/adat/jovo.js,", len(K), "község,", len(T), "település")


if __name__ == "__main__":
    main()
