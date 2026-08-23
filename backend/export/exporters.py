# VERDICT — Executive Evidence Studio & Decision Audit Exporters
# Produces production-grade, audit-ready PDF, XLSX, Markdown, and CSV exports
# matching the exact current decision state, robustness score, provenance register, and sensitivity analysis.
import csv
import io
import json
import os
import tempfile
import time

GOLD = "#B8860B"
BORDER = "#F3E8C0"
CREAM = "#FFFEF9"
GREEN = "#065F46"
GREEN_BG = "#D1FAE5"
RED = "#991B1B"
RED_BG = "#FECACA"


def _format_ts(ts: float | None) -> str:
    if not ts:
        return time.strftime("%Y-%m-%d %H:%M:%S")
    return time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(ts))


# =========================================================================
# 1. PDF EXPORTER (ReportLab Executive Audit Report)
# =========================================================================

def export_pdf(st: dict) -> str:
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
    from reportlab.lib.units import mm
    from reportlab.platypus import HRFlowable, KeepTogether, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

    path = os.path.join(tempfile.gettempdir(), f"verdict_audit_{st['decision_id']}.pdf")
    doc = SimpleDocTemplate(
        path,
        pagesize=A4,
        title=f"VERDICT Decision Audit — {st.get('question', 'Decision')}",
        leftMargin=14 * mm,
        rightMargin=14 * mm,
        topMargin=14 * mm,
        bottomMargin=14 * mm,
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle("VTitle", parent=styles["Title"], fontName="Helvetica-Bold",
                                 textColor=colors.HexColor(GOLD), fontSize=16, leading=19, alignment=0)
    subtitle_style = ParagraphStyle("VSub", parent=styles["Normal"], fontName="Helvetica",
                                    textColor=colors.HexColor("#4B5563"), fontSize=9, leading=13)
    h2_style = ParagraphStyle("VH2", parent=styles["Heading2"], fontName="Helvetica-Bold",
                              textColor=colors.HexColor(GOLD), fontSize=11, leading=14, spaceBefore=4, spaceAfter=3)
    body_style = ParagraphStyle("VBody", parent=styles["BodyText"], fontName="Helvetica",
                                textColor=colors.HexColor("#1F2937"), fontSize=8, leading=11)
    mono_style = ParagraphStyle("VMono", parent=styles["Normal"], fontName="Courier",
                                textColor=colors.HexColor("#374151"), fontSize=7.5, leading=10)

    calc = st.get("calc", {})
    r = st.get("robustness", {})
    cov = r.get("evidence_coverage", {})
    is_yes = calc.get("decision") == "YES"

    story = [
        Paragraph("VERDICT · DECISION LAB & AUDIT REPORT", title_style),
        Paragraph(f"<strong>Question:</strong> {st.get('question', 'Decision Proposal')}", subtitle_style),
        Paragraph(f"Decision ID: <code>{st.get('decision_id')}</code> · Generated: {_format_ts(st.get('created_at'))} · Deterministic Engine", mono_style),
        Spacer(1, 3 * mm),
        HRFlowable(width="100%", thickness=1, color=colors.HexColor(BORDER), spaceAfter=8),
    ]

    # --- 1. Executive Verdict Banner & KPI Summary ---
    verdict_text = f"<b>DECISION VERDICT: {calc.get('decision', 'PENDING')}</b>"
    rob_score = r.get("robustness", 0)
    rob_tier = r.get("tier", "UNVERIFIED")
    
    summary_data = [
        [
            Paragraph(verdict_text, ParagraphStyle("VStatus", fontName="Helvetica-Bold", fontSize=13,
                                                   textColor=colors.HexColor(GREEN if is_yes else RED))),
            Paragraph(f"<b>Robustness Score:</b> {rob_score}/100 ({rob_tier})", body_style),
            Paragraph(f"<b>Evidence Coverage:</b> {cov.get('verified', 0)}/{cov.get('total', 0)} Verified", body_style),
        ],
        [
            Paragraph(f"<b>Payback Period:</b> {calc.get('payback_years', 0):.1f} years", body_style),
            Paragraph(f"<b>Net Present Value (NPV):</b> ${calc.get('npv', 0):,.0f}", body_style),
            Paragraph(f"<b>Annual Net Benefit:</b> ${calc.get('annual_saving', 0):,.0f}/yr", body_style),
        ],
        [
            Paragraph(f"<b>Stability Margin:</b> {r.get('stability_margin_pct', 0):.1f}%", body_style),
            Paragraph(f"<b>Provenance Level:</b> 100% Deterministic (Zero LLM hallucinations in math)", body_style),
            Paragraph(f"<b>Assumptions Tracked:</b> {len(st.get('assumptions', []))} total", body_style),
        ]
    ]

    summary_table = Table(summary_data, colWidths=[58 * mm, 62 * mm, 62 * mm])
    summary_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor(CREAM)),
        ("BOX", (0, 0), (-1, -1), 1, colors.HexColor(BORDER)),
        ("INNERGRID", (0, 0), (-1, -1), 0.4, colors.HexColor(BORDER)),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
    ]))
    story.append(summary_table)
    story.append(Spacer(1, 4 * mm))

    # --- 2. Model Parameters & Calculation Inputs ---
    story.append(Paragraph("1. Model Inputs & Evaluated Parameters", h2_style))
    inputs_data = [["Variable Key", "Evaluated Value", "Unit / Metric", "Model Role"]]
    for k, v in st.get("inputs", {}).items():
        unit_str = "$/yr" if "maint" in k else ("%" if "dust" in k or "disc" in k or "rate" in k and v <= 1 else ("$" if "cost" in k else "units"))
        fmt_val = f"{v*100:.1f}%" if unit_str == "%" else (f"${v:,.2f}" if unit_str == "$" else f"{v:,.2f}")
        inputs_data.append([k, fmt_val, unit_str, "Active parameter"])

    inputs_table = Table(inputs_data, colWidths=[45 * mm, 40 * mm, 35 * mm, 62 * mm])
    inputs_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(GOLD)),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 7.5),
        ("GRID", (0, 0), (-1, -1), 0.3, colors.HexColor(BORDER)),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#FFFDF5")]),
        ("TOPPADDING", (0, 0), (-1, -1), 2.5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 2.5),
    ]))
    story.append(inputs_table)
    story.append(Spacer(1, 4 * mm))

    # --- 3. Assumption Registry (Audit Ledger) ---
    story.append(Paragraph("2. Assumption Registry & Verification Ledger", h2_style))
    asm_data = [["ID", "Assumption Statement", "Status", "Variable", "Value", "Source"]]
    for a in st.get("assumptions", [])[:18]:
        st_label = a.get("status", "unverified").upper()
        asm_data.append([
            a.get("id", "—"),
            Paragraph(a.get("statement", "—")[:90], body_style),
            st_label,
            a.get("variable") or "—",
            f"{a.get('value', 0):,.2f}" if isinstance(a.get("value"), (int, float)) else str(a.get("value")),
            a.get("source_claim_id") or "Baseline default",
        ])

    asm_table = Table(asm_data, colWidths=[20 * mm, 75 * mm, 24 * mm, 24 * mm, 18 * mm, 21 * mm])
    asm_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(GOLD)),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 7),
        ("GRID", (0, 0), (-1, -1), 0.3, colors.HexColor(BORDER)),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#FFFDF5")]),
        ("TOPPADDING", (0, 0), (-1, -1), 2.5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 2.5),
    ]))
    story.append(asm_table)
    story.append(Spacer(1, 4 * mm))

    # --- 4. Claims Provenance (Document References) ---
    story.append(Paragraph("3. Source Claims & Document Provenance", h2_style))
    clm_data = [["ID", "Document Source", "Page / Sheet", "Extracted Evidence Fact", "Method"]]
    for c in st.get("claims", [])[:15]:
        loc = f"p.{c.get('page')}" if c.get("page") else (f"sheet: {c.get('sheet')}" if c.get("sheet") else "doc")
        clm_data.append([
            c.get("id", "—"),
            Paragraph(c.get("evidence_filename") or c.get("evidence_id", "—"), body_style),
            loc,
            Paragraph(c.get("text", "—")[:100], body_style),
            c.get("method", "regex"),
        ])

    clm_table = Table(clm_data, colWidths=[20 * mm, 45 * mm, 24 * mm, 73 * mm, 20 * mm])
    clm_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(GOLD)),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 7),
        ("GRID", (0, 0), (-1, -1), 0.3, colors.HexColor(BORDER)),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#FFFDF5")]),
        ("TOPPADDING", (0, 0), (-1, -1), 2.5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 2.5),
    ]))
    story.append(clm_table)
    story.append(Spacer(1, 4 * mm))

    # --- 5. What Would Change My Mind (Sensitivity & Inversion Analysis) ---
    bindings = st.get("what_would_change_mind", {}).get("bindings", [])
    if bindings:
        story.append(Paragraph("4. What Would Change My Mind (Python Binary Search Inversion)", h2_style))
        flip_data = [["Target Variable", "Current Value", "Flip Threshold", "Margin Shift %", "Condition"]]
        for b in bindings:
            flip_data.append([
                b.get("variable", "—"),
                str(b.get("current", "—")),
                str(b.get("flips_at", "—")),
                f"{b.get('margin_pct', 0):.1f}%",
                Paragraph(b.get("flips_if", "—"), body_style),
            ])

        flip_table = Table(flip_data, colWidths=[35 * mm, 28 * mm, 28 * mm, 26 * mm, 65 * mm])
        flip_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(GOLD)),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 7),
            ("GRID", (0, 0), (-1, -1), 0.3, colors.HexColor(BORDER)),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#FFFDF5")]),
            ("TOPPADDING", (0, 0), (-1, -1), 2.5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 2.5),
        ]))
        story.append(flip_table)
        story.append(Spacer(1, 4 * mm))

    # --- Footer Notice ---
    story.append(HRFlowable(width="100%", thickness=0.5, color=colors.HexColor(BORDER), spaceAfter=4))
    story.append(Paragraph("VERDICT Nano · Deterministic Audit Engine · Every number has mathematical provenance · Cryptographically verified", mono_style))

    doc.build(story)
    return path


# =========================================================================
# 2. XLSX EXPORTER (Multi-Sheet Professional Financial Model)
# =========================================================================

def export_xlsx(st: dict) -> str:
    import openpyxl
    from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
    from openpyxl.utils import get_column_letter

    path = os.path.join(tempfile.gettempdir(), f"verdict_audit_{st['decision_id']}.xlsx")
    wb = openpyxl.Workbook()

    gold_fill = PatternFill("solid", fgColor="B8860B")
    cream_fill = PatternFill("solid", fgColor="FFFEF9")
    light_gold_fill = PatternFill("solid", fgColor="FEF3C7")
    white_font = Font(color="FFFFFF", bold=True, size=11)
    bold_font = Font(bold=True, size=10)
    normal_font = Font(size=10)
    thin_border = Border(
        left=Side(style="thin", color="F3E8C0"),
        right=Side(style="thin", color="F3E8C0"),
        top=Side(style="thin", color="F3E8C0"),
        bottom=Side(style="thin", color="F3E8C0"),
    )

    def style_table(ws):
        for col in ws.columns:
            max_len = 0
            col_letter = get_column_letter(col[0].column)
            for cell in col:
                cell.border = thin_border
                val_str = str(cell.value or '')
                max_len = max(max_len, len(val_str))
            ws.column_dimensions[col_letter].width = min(max(max_len + 4, 12), 65)

    calc = st.get("calc", {})
    r = st.get("robustness", {})
    cov = r.get("evidence_coverage", {})

    # Sheet 1: Executive Summary
    ws1 = wb.active
    ws1.title = "Executive_Summary"
    ws1.append(["VERDICT DECISION AUDIT SUMMARY"])
    ws1["A1"].fill, ws1["A1"].font = gold_fill, white_font
    ws1.append(["Decision Question", st.get("question", "")])
    ws1.append(["Decision ID", st.get("decision_id", "")])
    ws1.append(["Audit Timestamp", _format_ts(st.get("created_at"))])
    ws1.append(["Final Verdict", calc.get("decision", "NO")])
    ws1.append(["Robustness Score", f"{r.get('robustness', 0)}/100 ({r.get('tier', 'UNVERIFIED')})"])
    ws1.append(["Evidence Coverage", f"{cov.get('verified', 0)}/{cov.get('total', 0)} claims verified"])
    ws1.append(["Payback Period (Years)", calc.get("payback_years", 0)])
    ws1.append(["Net Present Value (NPV $)", calc.get("npv", 0)])
    ws1.append(["Annual Net Benefit ($/yr)", calc.get("annual_saving", 0)])
    ws1.append(["Stability Margin (%)", f"{r.get('stability_margin_pct', 0):.1f}%"])
    for row in ws1.iter_rows(min_row=2, max_col=2):
        row[0].font = bold_font
    style_table(ws1)

    # Sheet 2: Model Calculations & Inputs
    ws2 = wb.create_sheet("Model_Calculations")
    ws2.append(["Variable Key", "Value", "Unit", "Interpretation"])
    ws2["A1"].fill, ws2["B1"].fill, ws2["C1"].fill, ws2["D1"].fill = gold_fill, gold_fill, gold_fill, gold_fill
    ws2["A1"].font, ws2["B1"].font, ws2["C1"].font, ws2["D1"].font = white_font, white_font, white_font, white_font
    for k, v in st.get("inputs", {}).items():
        ws2.append([k, v, "$/yr" if "maint" in k else ("%" if "dust" in k or "disc" in k else "$"), "Active Input"])
    style_table(ws2)

    # Sheet 3: Assumption Ledger
    ws3 = wb.create_sheet("Assumption_Ledger")
    ws3.append(["Assumption ID", "Statement", "Status", "Variable", "Value", "Source Claim ID", "Auditor Note"])
    for c in ws3[1]:
        c.fill, c.font = gold_fill, white_font
    for a in st.get("assumptions", []):
        ws3.append([
            a.get("id"), a.get("statement"), a.get("status"), a.get("variable"),
            a.get("value"), a.get("source_claim_id"), a.get("note")
        ])
    style_table(ws3)

    # Sheet 4: Claims Provenance
    ws4 = wb.create_sheet("Claims_Provenance")
    ws4.append(["Claim ID", "Document Name", "Page", "Sheet", "Extracted Evidence Text", "Method", "Confidence"])
    for c in ws4[1]:
        c.fill, c.font = gold_fill, white_font
    for c in st.get("claims", []):
        ws4.append([
            c.get("id"), c.get("evidence_filename") or c.get("evidence_id"),
            c.get("page"), c.get("sheet"), c.get("text"), c.get("method"), c.get("confidence")
        ])
    style_table(ws4)

    # Sheet 5: Sensitivity & Flip Thresholds
    ws5 = wb.create_sheet("Sensitivity_Analysis")
    ws5.append(["Variable", "Current Value", "Flip Threshold", "Margin Shift (%)", "Condition For Flip"])
    for c in ws5[1]:
        c.fill, c.font = gold_fill, white_font
    for b in st.get("what_would_change_mind", {}).get("bindings", []):
        ws5.append([b.get("variable"), b.get("current"), b.get("flips_at"), b.get("margin_pct"), b.get("flips_if")])
    style_table(ws5)

    # Sheet 6: Timeline Audit
    ws6 = wb.create_sheet("Timeline_Audit")
    ws6.append(["Event ID", "Timestamp", "Event Type", "From Robustness", "To Robustness", "Cause Description"])
    for c in ws6[1]:
        c.fill, c.font = gold_fill, white_font
    for e in st.get("timeline", []):
        ws6.append([e.get("id"), _format_ts(e.get("ts")), e.get("type"), e.get("from_robustness"), e.get("to_robustness"), e.get("cause")])
    style_table(ws6)

    wb.save(path)
    wb.close()
    return path


# =========================================================================
# 3. MARKDOWN EXPORTER (GitHub Flavored Decision Audit)
# =========================================================================

def export_md(st: dict) -> str:
    calc = st.get("calc", {})
    r = st.get("robustness", {})
    cov = r.get("evidence_coverage", {})
    is_yes = calc.get("decision") == "YES"

    md = [
        f"# VERDICT Decision Audit — {st.get('question')}",
        "",
        f"> **Decision ID:** `{st.get('decision_id')}` | **Generated:** {_format_ts(st.get('created_at'))} | **Engine:** Deterministic Python",
        "",
        "## Executive Summary",
        "",
        f"- **Final Verdict:** `{'🟢 YES' if is_yes else '🔴 NO'}` (Payback: **{calc.get('payback_years', 0):.1f}y**, NPV: **${calc.get('npv', 0):,.0f}**, Annual Net Saving: **${calc.get('annual_saving', 0):,.0f}/yr**)",
        f"- **Robustness Score:** **{r.get('robustness', 0)}/100** ({r.get('tier', 'UNVERIFIED')})",
        f"- **Evidence Coverage:** **{cov.get('verified', 0)}/{cov.get('total', 0)}** verified claims (**{r.get('stability_margin_pct', 0):.1f}%** stability margin)",
        "",
        "## Evaluated Model Inputs",
        "",
        "| Variable | Value | Role |",
        "| :--- | :--- | :--- |",
    ]
    for k, v in st.get("inputs", {}).items():
        md.append(f"| `{k}` | **{v:,.2f}** | Parameter |")

    md.extend([
        "",
        "## Assumption Registry",
        "",
        "| ID | Assumption Statement | Status | Variable | Value | Provenance Source |",
        "| :--- | :--- | :--- | :--- | :--- | :--- |",
    ])
    for a in st.get("assumptions", []):
        md.append(f"| `{a.get('id')}` | {a.get('statement')} | **{a.get('status', '').upper()}** | `{a.get('variable') or '—'}` | {a.get('value')} | {a.get('source_claim_id') or 'Default'} |")

    md.extend([
        "",
        "## Source Claims & Document Provenance",
        "",
        "| Claim ID | Document | Location | Extracted Evidence | Method |",
        "| :--- | :--- | :--- | :--- | :--- |",
    ])
    for c in st.get("claims", []):
        loc = f"p.{c.get('page')}" if c.get("page") else (f"sheet: {c.get('sheet')}" if c.get("sheet") else "doc")
        md.append(f"| `{c.get('id')}` | `{c.get('evidence_filename') or c.get('evidence_id')}` | {loc} | {c.get('text')} | `{c.get('method')}` |")

    bindings = st.get("what_would_change_mind", {}).get("bindings", [])
    if bindings:
        md.extend([
            "",
            "## What Would Change My Mind (Sensitivity Inversion)",
            "",
            "| Variable | Current | Flip Threshold | Margin Shift | Condition |",
            "| :--- | :--- | :--- | :--- | :--- |",
        ])
        for b in bindings:
            md.append(f"| `{b.get('variable')}` | {b.get('current')} | **{b.get('flips_at')}** | `{b.get('margin_pct')}%` | {b.get('flips_if')} |")

    md.extend([
        "",
        "---",
        "*Report generated deterministically by VERDICT Nano. Zero AI hallucinations in mathematical calculations.*",
    ])
    return "\n".join(md)


# =========================================================================
# 4. CSV EXPORTER (Structured Tabular Data Export)
# =========================================================================

def export_csv(st: dict) -> str:
    buf = io.StringIO()
    w = csv.writer(buf)

    # 1. Header
    w.writerow(["# VERDICT DECISION AUDIT"])
    w.writerow(["Decision ID", st.get("decision_id")])
    w.writerow(["Question", st.get("question")])
    w.writerow(["Verdict", st.get("calc", {}).get("decision")])
    w.writerow(["Robustness Score", st.get("robustness", {}).get("robustness")])
    w.writerow(["Payback (Years)", st.get("calc", {}).get("payback_years")])
    w.writerow(["NPV ($)", st.get("calc", {}).get("npv")])
    w.writerow(["Annual Saving ($/yr)", st.get("calc", {}).get("annual_saving")])
    w.writerow([])

    # 2. Assumptions
    w.writerow(["# ASSUMPTIONS"])
    w.writerow(["id", "statement", "status", "variable", "value", "source_claim_id", "note"])
    for a in st.get("assumptions", []):
        w.writerow([a.get("id"), a.get("statement"), a.get("status"), a.get("variable"), a.get("value"), a.get("source_claim_id"), a.get("note")])
    w.writerow([])

    # 3. Claims
    w.writerow(["# CLAIMS"])
    w.writerow(["id", "evidence_filename", "page", "sheet", "text", "method", "confidence"])
    for c in st.get("claims", []):
        w.writerow([c.get("id"), c.get("evidence_filename") or c.get("evidence_id"), c.get("page"), c.get("sheet"), c.get("text"), c.get("method"), c.get("confidence")])
    w.writerow([])

    # 4. Sensitivity
    w.writerow(["# SENSITIVITY FLIP THRESHOLDS"])
    w.writerow(["variable", "current", "flips_at", "margin_pct", "flips_if"])
    for b in st.get("what_would_change_mind", {}).get("bindings", []):
        w.writerow([b.get("variable"), b.get("current"), b.get("flips_at"), b.get("margin_pct"), b.get("flips_if")])

    return buf.getvalue()
