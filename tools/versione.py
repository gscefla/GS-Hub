#!/usr/bin/env python3
"""Imposta la versione di GS Hub e aggiorna il cache-busting.

Uso:  python3 tools/versione.py 1.1.6

- scrive la versione in js/version.js (mostrata in fondo alla pagina);
- in index.html aggiunge ?v=<versione> al CSS e rigenera l'import map che aggiunge ?v=<versione> a ogni
  file JS, così browser e web app su iPhone scaricano subito i file nuovi.
"""
import json, pathlib, re, sys

root = pathlib.Path(__file__).resolve().parent.parent
v = sys.argv[1] if len(sys.argv) > 1 else None
if not v or not re.fullmatch(r"\d+\.\d+\.\d+", v):
    sys.exit("Uso: python3 tools/versione.py X.Y.Z")

vf = root / "js/version.js"
vf.write_text(re.sub(r'VERSIONE = "[^"]*"', f'VERSIONE = "{v}"', vf.read_text()))

# js/vendor/ escluso: le librerie esterne hanno la versione nel nome del file
files = sorted(p.relative_to(root).as_posix() for p in (root / "js").rglob("*.js") if "vendor" not in p.parts)
mappa = {f"./{f}": f"./{f}?v={v}" for f in files}
blocco = ('  <script type="importmap">\n'
          + "  " + json.dumps({"imports": mappa}, indent=2).replace("\n", "\n  ")
          + '\n  </script>\n'
          + f'  <script type="module" src="js/app.js?v={v}"></script>\n')

html = (root / "index.html").read_text()
html = re.sub(r'  <script type="importmap">.*?</script>\n', "", html, flags=re.S)
html = re.sub(r'  <script type="module" src="js/app\.js[^"]*"></script>\n', blocco, html)
html = re.sub(r'href="css/app\.css[^"]*"', f'href="css/app.css?v={v}"', html)
html = re.sub(r'href="css/tema-grafite\.css[^"]*"', f'href="css/tema-grafite.css?v={v}"', html)
(root / "index.html").write_text(html)

# Service worker (modalità offline): due elenchi di file da salvare sul dispositivo
# - APP: pagina, CSS e JS dell'app, cambiano a ogni versione (cache nuova a ogni versione);
# - STATICI: librerie, PDF modello, caratteri e icone, con nomi fissi: la loro cache ha un'impronta del
#   contenuto, così si riscaricano solo quando uno di loro cambia davvero.
import hashlib
app = ["./", f"css/app.css?v={v}", f"css/tema-grafite.css?v={v}", f"js/app.js?v={v}", "manifest.webmanifest"]
app += [f"{f}?v={v}" for f in files]
statici = []
for cartella in ("js/vendor", "assets"):   # niente licenze
    statici += sorted(p.relative_to(root).as_posix() for p in (root / cartella).rglob("*")
                      if p.is_file() and p.suffix not in (".md", ".txt"))
icone = ["icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png"]
statici += [f"{i}?v=3" for i in icone]   # le icone si chiedono con ?v=3 (pagina e manifest)
impronta = hashlib.sha256()
for f in statici:
    impronta.update(f.encode()); impronta.update((root / f.split("?")[0]).read_bytes())
sw = root / "sw.js"
testo = sw.read_text()
testo = re.sub(r'const VERSIONE = "[^"]*";', f'const VERSIONE = "{v}";', testo)
testo = re.sub(r'const STATICI_VERSIONE = "[^"]*";', f'const STATICI_VERSIONE = "{impronta.hexdigest()[:10]}";', testo)
for nome, elenco in (("APP", app), ("STATICI", statici)):
    righe = "".join(f'  "{f}",\n' for f in dict.fromkeys(elenco))
    testo = re.sub(r'(  // ELENCO-' + nome + r'[^\n]*\n).*?(\];)', lambda m: m.group(1) + righe + m.group(2), testo, flags=re.S)
sw.write_text(testo)
print(f"Versione {v}: {len(files)} file JS con ?v={v}")
