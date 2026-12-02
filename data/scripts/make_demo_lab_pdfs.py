"""Generates the 4 sample lab reports in public/demo-lab/ (one per demo well).

Values are the real Alaşehir measurements (Tonkul vd. 2021, yağışlı dönem) of the wells the
demo wells are adapted from. The lab is fictional and every page carries an "ÖRNEK — DEMO" watermark.
Needs: pip install reportlab (uses Arial from the Windows fonts folder for Turkish characters).
Run from the repo root: python data/scripts/make_demo_lab_pdfs.py
"""
import csv
from pathlib import Path
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "demo-lab"
OUT.mkdir(parents=True, exist_ok=True)
pdfmetrics.registerFont(TTFont("Arial", "C:/Windows/Fonts/arial.ttf"))
pdfmetrics.registerFont(TTFont("Arial-Bold", "C:/Windows/Fonts/arialbd.ttf"))

WELLS = [(1, "SK13"), (2, "SK2"), (3, "SK8"), (4, "SK12")]
REPORT_DATE = "02.12.2026"
rows = {(r["kuyu"], r["donem"]): r for r in csv.DictReader(open(ROOT / "data" / "alasehir_tonkul2021.csv", encoding="utf-8"))}


def tr(v: str, nd: int | None = None) -> str:
    x = float(v)
    s = f"{x:.{nd}f}" if nd is not None else f"{x:g}"
    return s.replace(".", ",")


for demo_id, real in WELLS:
    r = rows[(real, "yagisli")]
    c = canvas.Canvas(str(OUT / f"ornek-rapor-kuyu{demo_id}-{real}.pdf"), pagesize=A4)
    w, h = A4
    # watermark
    c.saveState(); c.setFillGray(0.88); c.setFont("Arial-Bold", 70); c.translate(w / 2, h / 2); c.rotate(35)
    c.drawCentredString(0, 0, "ÖRNEK — DEMO"); c.restoreState()
    c.setFont("Arial-Bold", 16); c.drawString(50, h - 60, "Demo Su Analiz Laboratuvarı")
    c.setFont("Arial", 10); c.drawString(50, h - 76, "Fiktif laboratuvar · yalnızca demo amaçlıdır")
    c.line(50, h - 86, w - 50, h - 86)
    c.setFont("Arial-Bold", 14); c.drawString(50, h - 115, "SU ANALİZ RAPORU")
    c.setFont("Arial", 11)
    info = [("Numune no", f"DSAL-2026-{demo_id:03d}"), ("Kuyu", real), ("Numune tarihi", REPORT_DATE),
            ("Numune türü", "Kuyu suyu"), ("Rapor tarihi", REPORT_DATE)]
    y = h - 145
    for k, v in info:
        c.setFont("Arial-Bold", 11); c.drawString(50, y, f"{k}:"); c.setFont("Arial", 11); c.drawString(160, y, v); y -= 18
    y -= 14
    c.setFont("Arial-Bold", 11)
    for x, t in [(50, "Parametre"), (260, "Sonuç"), (340, "Birim"), (420, "Yöntem")]:
        c.drawString(x, y, t)
    c.line(50, y - 4, w - 50, y - 4); y -= 22
    c.setFont("Arial", 11)
    for name, val, unit, meth in [
        ("Bor", tr(r["boron"]), "mg/L", "ICP-MS"),
        ("Elektriksel iletkenlik", tr(r["ec"]), "µS/cm", "Elektrot"),
        ("Sıcaklık", tr(r["temp_c"], 1), "°C", "Termometre"),
        ("Klorür", tr(r["cl"]), "mg/L", "Titrasyon"),
    ]:
        c.drawString(50, y, name); c.drawString(260, y, val); c.drawString(340, y, unit); c.drawString(420, y, meth); y -= 20
    c.setFont("Arial", 9)
    c.drawString(50, 70, "Bu belge gerçek bir laboratuvar raporu değildir. Değerler Tonkul vd. 2021 (Alaşehir) ölçümlerinden uyarlanmıştır.")
    c.showPage(); c.save()
    print("wrote", real)
