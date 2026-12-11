#!/usr/bin/env python3
"""Rigenera js/core/ute-modello.js dal modello aziendale del report UTE (.xls, BIFF8).

    pip install olefile
    python3 tools/ute-modello.py "2026_10 Siviero UTE.xls"

Il modello NON sta nel repository (contiene ore e nome). Da qui si prendono solo i record
"di formato" (font, colori, stili XF, larghezze delle colonne, impostazioni di stampa):
celle, testi (SST), nome utente (WRITEACCESS), stampante (PLS) e formattazioni condizionali
rimaste rotte nel modello vengono tolti. js/core/ute.js ci rimette dentro righe e testi nuovi.
"""
import base64, struct, sys
import olefile

SALTA_GLOBALI = {0xFC, 0xFF}                      # SST, EXTSST: rigenerati in JS
CELLE = {0x208, 0xFD, 0x203, 0x27E, 0xBD, 0xBE, 0x201, 0x06, 0x207, 0x204, 0x205, 0x4BC, 0xD7}
SALTA_FOGLIO = CELLE | {0x20B, 0x4D, 0x3C, 0x200, 0x1B0, 0x1B1, 0x87B, 0x1D, 0x7D}
# INDEX, PLS + CONTINUE, DIMENSIONS (rigenerato), CONDFMT/CF/CFEX, SELECTION (rigenerata),
# COLINFO (rigenerate in JS: colonne più strette e senza formato di colonna, così il colore non scende sotto il report)


def record(w):
    p = 0
    while p < len(w):
        t, l = struct.unpack_from("<HH", w, p)
        yield t, w[p + 4:p + 4 + l]
        p += 4 + l


def rec(t, d):
    return struct.pack("<HH", t, len(d)) + d


def main(percorso):
    w = olefile.OleFileIO(percorso).openstream("Workbook").read()
    globali, foglio = [], []
    dentro = globali
    for t, d in record(w):
        if dentro is globali:
            if t == 0x5C:  # WRITEACCESS: niente nome utente
                nome = "GS Hub".encode("utf-16-le")
                d = struct.pack("<HB", 6, 1) + nome
                d = d + b" " * (112 - len(d))
            globali.append((t, d))
            if t == 0x0A:
                dentro = foglio
        else:
            foglio.append((t, d))

    # Globali: prima e dopo l'SST; posizione del BOUNDSHEET (offset del foglio da correggere)
    i_sst = next(i for i, (t, _) in enumerate(globali) if t == 0xFC)
    prima = b"".join(rec(t, d) for t, d in globali[:i_sst] if t not in SALTA_GLOBALI)
    dopo = b"".join(rec(t, d) for t, d in globali[i_sst:] if t not in SALTA_GLOBALI)
    pos_bs, p = None, 0
    for t, d in record(prima):
        if t == 0x85:
            pos_bs = p + 4
        p += 4 + len(d)

    # Foglio: fino a DEFCOLWIDTH, poi (in JS) COLINFO, DIMENSIONS e celle, poi WINDOW2 e il resto
    i_win = next(i for i, (t, _) in enumerate(foglio) if t == 0x23E)
    f_prima, f_dopo = b"", b""
    for t, d in foglio[:i_win]:
        if t in SALTA_FOGLIO:
            continue
        if t == 0xA1:  # SETUP: fNoPls, la stampante del modello non c'è più
            g = struct.unpack_from("<H", d, 10)[0] | 0x0004
            d = d[:10] + struct.pack("<H", g) + d[12:]
        f_prima += rec(t, d)
    for t, d in foglio[i_win:]:
        if t in SALTA_FOGLIO:
            continue
        f_dopo += rec(t, d)
    # SELECTION A1 dopo PLV (0x88B) se c'è, altrimenti dopo WINDOW2
    sel = rec(0x1D, struct.pack("<BHHHH", 3, 0, 0, 0, 1) + struct.pack("<HHBB", 0, 0, 0, 0))
    parti, p, messo = [], 0, False
    for t, d in record(f_dopo):
        parti.append(rec(t, d))
        if t == 0x88B and not messo:
            parti.append(sel); messo = True
    if not messo:
        parti.insert(1, sel)
    f_dopo = b"".join(parti)

    b64 = lambda b: base64.b64encode(b).decode()
    out = f"""// GENERATO da tools/ute-modello.py dal modello aziendale del report UTE: non modificare a mano.
// Record BIFF8 di formato del modello (font, colori, stili, colonne, stampa), senza celle né testi.
export const GLOBALI_PRIMA = "{b64(prima)}";
export const POS_BOUNDSHEET = {pos_bs};
export const GLOBALI_DOPO = "{b64(dopo)}";
export const FOGLIO_PRIMA = "{b64(f_prima)}";
export const FOGLIO_DOPO = "{b64(f_dopo)}";
"""
    open("js/core/ute-modello.js", "w").write(out)
    print("ok", len(prima), len(dopo), len(f_prima), len(f_dopo), "BOUNDSHEET@", pos_bs)


if __name__ == "__main__":
    main(sys.argv[1])
