"""A web/retegek/retegek.js kiegészítése a meglévő csempék listájával (rétegenként „z/x/y”).
A térkép ebből tudja, mely csempék üresek, és ezeket nem kéri le (nincs 404-es hiba a konzolban).
Futtatás a repó gyökeréből: python3 szkriptek/web/retegek_index.py"""
import json, pathlib, re
KI = pathlib.Path('web/retegek')
p = KI / 'retegek.js'
d = json.loads(re.sub(r'^window\.HARGITA_RETEGEK=|;\s*$', '', p.read_text(encoding='utf-8')))
for nev, l in d['retegek'].items():
    l['csempek'] = sorted('/'.join(f.with_suffix('').parts[-3:]) for f in (KI / nev).rglob('*.png'))
p.write_text('window.HARGITA_RETEGEK=' + json.dumps(d, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
print('retegek.js', round(p.stat().st_size / 1024), 'KB')
