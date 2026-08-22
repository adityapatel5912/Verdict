# VERDICT Nano — Evidence Studio exports. PDF (reportlab), XLSX (openpyxl), MD, CSV.
# Every export matches the CURRENT state of the decision (audit-ready).
import csv
import io
import json
import os
import tempfile

from .. import state
from ..db import get_db

GOLD = "#B8860B"
BORDER = "#F3E8C0"


def _sections(st: dict) -> list:
    return [
        ("Decision", [
            f"Question: {st['question']}",
            f"Decision: {st['calc']['decision']} — payback {st['calc']['payback_years']}y, "
            f"NPV ${st['calc']['npv']:,.0f}, saving ${st['calc']['annual_saving']:,.0f}/y [Python calc]",
            f"Robustness: {st['robustness']['robustness']}/100 ({st['robustness']['tier']}) — "
            f"coverage {st['robustness']['evidence_coverage']['verified']}/"
            f"{st['robustness']['evidence_coverage']['total']}, "
            f"stability margin {st['robustness']['stability_margin_pct']}%",
        ]),
        ("Inputs", [f"{k} = {v}" for k, v in st["inputs"].items()]),
        ("Assumption Registry", [
            f"[{a['status'].upper():<10}] {a['statement']} = {a['value']} "
            f"({a['id']}, source claim: {a['source_claim_id'] or 'none'})" for a in st["assumptions"]]),
        ("Claims (provenance)", [
            f"{c['id']} [{c.get('evidence_filename') or c['evidence_id']}"
            f"{f' p.{c['page']}' if c.get('page') else ''}"
            f"{f' sheet:{c['sheet']}' if c.get('sheet') else ''}] "
            f"{c['text'][:110]} ({c['method']})" for c in st["claims"]]),
        ("Timeline (robustness with cause)", [
            f"{e['from_robustness']} -> {e['to_robustness']} ({e['type']}) {e['cause']}"
            for e in st["timeline"]]),
        ("What Would Change My Mind (Python binary search)", [
            f"{b['flips_if']} (current {b['current']}, margin {b['margin_pct']}%)"
            for b in st["what_would_change_mind"]["bindings"]] or ["decision already NO — no flip threshold"]),
    ]


def export_pdf(st: dict) -> str:
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
    from reportlab.lib.units import mm
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

    path = os.path.join(tempfile.gettempdir(), f"verdict_audit_{st['decision_id']}.pdf")
    doc = SimpleDocTemplate(path, pagesize=A4, title=f"VERDICT Audit — {st['question']}")
    styles = getSampleStyleSheet()
    title = ParagraphStyle("T", parent=styles["Title"], textColor=colors.HexColor(GOLD), fontSize=17)
    h2 = ParagraphStyle("H", parent=styles["Heading2"], textColor=colors.HexColor(GOLD), fontSize=12)
    body = ParagraphStyle("B", parent=styles["BodyText"], fontSize=8.5, leading=11)
    story = [Paragraph("VERDICT — Decision Audit", title),
             Paragraph("TERMINOLOGY — SOURCE EVIDENCE: uploaded files. DERIVED EVIDENCE: reproducible "
                       "Python calculations. AI-GENERATED ANALYSIS: red-team (NOT evidence).", body),
             Spacer(1, 4 * mm)]
    for name, lines in _sections(st):
        story.append(Paragraph(name, h2))
        data = [[l] for l in lines] or [["—"]]
        t = Table(data, colWidths=[170 * mm])
        t.setStyle(TableStyle([
            ("GRID", (0, 0), (-1, -1), 0.3, colors.HexColor(BORDER)),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("TOPPADDING", (0, 0), (-1, -1), 3), ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
        ]))
        story += [t, Spacer(1, 3 * mm)]
    doc.build(story)
    return path


def export_xlsx(st: dict) -> str:
    import openpyxl
    from openpyxl.styles import Border, Font, PatternFill, Side

    path = os.path.join(tempfile.gettempdir(), f"verdict_audit_{st['decision_id']}.xlsx")
    wb = openpyxl.Workbook()
    gold = PatternFill("solid", fgColor="B8860B")
    white = Font(color="FFFFFF", bold=True)
    sheet_map = {"Decision": "Decision", "Inputs": "Inputs", "Assumption Registry": "Assumptions",
                 "Claims (provenance)": "Claims", "Timeline (robustness with cause)": "Timeline",
                 "What Would Change My Mind (Python binary search)": "FlipThresholds"}
    first = True
    for name, lines in _sections(st):
        ws = wb.active if first else wb.create_sheet()
        first = False
        ws.title = sheet_map[name][:28]
        ws.append([name])
        ws["A1"].fill, ws["A1"].font = gold, white
        for l in lines or ["—"]:
            ws.append([l])
        ws.column_dimensions["A"].width = 130
    wb.save(path)
    wb.close()
    return path


def export_md(st: dict) -> str:
    out = [f"# VERDICT Decision Audit — {st['question']}", "",
           f"- Decision: **{st['calc']['decision']}** [Python calc]",
           f"- Robustness: {st['robustness']['robustness']}/100 ({st['robustness']['tier']})", ""]
    for name, lines in _sections(st):
        out += [f"## {name}", ""] + [f"- {l}" for l in (lines or ["—"])] + [""]
    return "\n".join(out)


def export_csv(st: dict) -> str:
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["section", "item"])
    for name, lines in _sections(st):
        for l in lines or ["—"]:
            w.writerow([name, l])
    return buf.getvalue()
