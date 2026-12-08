"""A térképlapok közös forrásból.

A térkép kódja és stílusa közös: web/lib/terkep.js és web/lib/terkep.css.
A lapok HTML-váza (panel, források, gombok) a web/terkep.html-ben van; ebből a szkript
elkészíti a web/nepesseg.html-t és a web/oktatas.html-t, és mindkét lapon beállítja a címet és a témagombokat.

Ha a terkep.html vázán változtatsz (új panel, új gomb, forrás), utána futtasd:
    python3 szkriptek/web/lapok.py
"""
import os
import re

WEB = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "web")

GOMB = {
    "": "Nincs",
    "ho": "❄ Fogyó hó",
    "vag": "🌲 Erdőkivágás",
    "inv": "🌡 Hőkép, inverzió",
    "ut": "🚦 Közlekedés",
    "nep": "👥 Népesség",
    "isk": "🏫 Iskolahálózat",
    "ved": "🌿 Védett területek",
    "elo": "🦋 Élővilág",
}

LAPOK = {
    "terkep.html": {
        "cim": "Hargita megye térképe",
        "title": "Hargita megye – interaktív térkép",
        "alcim": 'Műholdkép, domborzat, községek · <a href="index.html">← a többi térkép</a>',
        "temak": ["", "ho", "vag", "inv", "ut", "ved", "elo"],
        "tema": None,
        "masik": '<p class="lapvalto">👥 Népesség, felekezetek, iskolák, óvodák: <a href="nepesseg.html" data-hash>a népességföldrajzi térképen →</a><br>🎓 Falvak iskolái, vizsgák, tanügyi községlap: <a href="oktatas.html" data-hash>az oktatási térképen →</a></p>',
    },
    "nepesseg.html": {
        "cim": "Hargita megye népességföldrajza",
        "title": "Hargita megye – népességföldrajzi térkép",
        "alcim": 'Népesség, felekezetek, iskolák, óvodák · <a href="index.html">← a többi térkép</a>',
        "temak": ["", "nep", "isk"],
        "tema": "nep",
        "masik": '<p class="lapvalto">⛰ Hó, erdő, hőkép, közlekedés, élővilág: <a href="terkep.html" data-hash>a természetföldrajzi térképen →</a><br>🎓 Falvak iskolái, óvodák, vizsgák, kétoldalas tanügyi községlap: <a href="oktatas.html" data-hash>az oktatási térképen →</a></p>',
    },
    "oktatas.html": {
        "cim": "Hargita megye oktatási térképe",
        "title": "Hargita megye – oktatási térkép",
        "alcim": 'Óvodák, iskolák, diákok, érettségi, képességvizsga · <a href="index.html">← a többi térkép</a>',
        "temak": ["", "isk", "nep"],
        "tema": "isk",
        "masik": '<p class="lapvalto">👥 Népesség, felekezetek, korfa: <a href="nepesseg.html" data-hash>a népességföldrajzi térképen →</a><br>⛰ Hó, erdő, hőkép, közlekedés: <a href="terkep.html" data-hash>a természetföldrajzi térképen →</a></p>',
    },
}


def gombok(temak, alap):
    sorok = ['        <button data-tema="%s" aria-pressed="%s">%s</button>' % (t, "true" if t == alap else "false", GOMB[t]) for t in temak]
    return "\n".join(sorok)


def lap(vaz, nev, L):
    s = vaz
    s = re.sub(r"<title>.*?</title>", "<title>%s</title>" % L["title"], s, count=1)
    s = re.sub(r"<h1>.*?</h1>", "<h1>%s</h1>" % L["cim"], s, count=1)
    s = re.sub(r'(<header class="cim">\s*<div style="flex:1">\s*<h1>.*?</h1>\s*<p>).*?(</p>)', lambda m: m.group(1) + L["alcim"] + m.group(2), s, count=1, flags=re.S)
    s = re.sub(r'(<div id="temak" role="group" aria-label="Téma">\n).*?(\n      </div>)', lambda m: m.group(1) + gombok(L["temak"], L["tema"] or "") + m.group(2), s, count=1, flags=re.S)
    s = re.sub(r'\n      <p class="lapvalto">.*?</p>', "", s)
    s = s.replace('\n      <div id="hoPanel"', "\n      " + L["masik"] + '\n      <div id="hoPanel"', 1)
    cfg = '<script>window.TERKEP_LAP={lap:%r,cim:%r%s};</script>' % (nev, L["cim"], (",tema:%r" % L["tema"]) if L["tema"] else "")
    s = re.sub(r"<script>window\.TERKEP_LAP=.*?</script>\n?", "", s)
    s = s.replace('<link rel="stylesheet" href="lib/terkep.css">', cfg + '\n<link rel="stylesheet" href="lib/terkep.css">', 1)
    return s


def main():
    vaz = open(os.path.join(WEB, "terkep.html"), encoding="utf-8").read()
    for nev, L in LAPOK.items():
        ki = lap(vaz, nev, L)
        open(os.path.join(WEB, nev), "w", encoding="utf-8").write(ki)
        print("kész:", nev, "témák:", ", ".join(GOMB[t] for t in L["temak"]))


if __name__ == "__main__":
    main()
