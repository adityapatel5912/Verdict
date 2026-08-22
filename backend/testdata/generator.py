# VERDICT Nano — Test data generation for Balasar Primary School solar decision.
# Creates: School_Solar_Proposal.md, Electricity_Usage.csv, Electricity_Usage.xlsx (3 sheets),
# School_Energy_Bills.pdf (reportlab), Maintenance_Log.csv. All numbers internally consistent.
import csv
import io
import os

GOLD = "#B8860B"
CREAM = "#FFFEF9"
BORDER = "#F3E8C0"

MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
# sums exactly to 198,150 kWh; min 12,450 (Dec), max 22,800 (Jul)
USAGE_2024 = [14200, 13800, 15100, 16400, 17900, 21300, 22800, 20100, 16100, 14800, 13200, 12450]
RATE_INR = 8.0  # per kWh  (~$0.096 at 83 INR/USD)
YEARLY = {"2022": 178000, "2023": 192000, "2024": 198150}


def create_proposal_md(path: str):
    md = """# School Solar Proposal — Balasar Primary School

> Decision question: Should Balasar Primary School install a 25 kW rooftop solar system?

## Vendor Quote (SunPower Gujarat Pvt Ltd, Quote #SP-2024-089, 15 Aug 2024)

- System size: 25 kW rooftop [Claim: system 25kW]
- Installation cost: $38,000 (Rs 31,64,000) [Claim: install_cost $38000]
- Expected annual yield: 37,500 kWh/year (1500 kWh/kW) [Claim: yield 37500 kWh]
- Panel lifespan: 25 years [Claim: lifespan 25y — UNVERIFIED, vendor only]
- Degradation: 0.5% per year [Claim: degradation 0.5%/y]
- Inverter warranty: 10 years [Claim: inverter warranty 10y]
- Vendor payback estimate: 7.2 years [Claim: vendor payback 7.2y — assumes $0.14/kWh]

## Vendor Assumptions (to be stress-tested)

- Electricity rate used: $0.14/kWh [Claim: rate $0.14/kWh — conflicts with bills]
- Maintenance: $200/year ("negligible") [Claim: maintenance $200/y — challenged]
- Rate escalation: 4% per year [Claim: escalation 4%/y — unverified]
- Net metering: 100% export credited [Claim: net metering 100% — unverified]
- Dust/shading losses: none included [Assumption: dust 0% — hidden assumption]

## School Evidence (from bills and logs)

- Actual average rate 2024: Rs 8.0/kWh = $0.096/kWh [Claim: actual rate $0.096/kWh]
- Annual consumption 2024: 198,150 kWh [Claim: annual consumption 198150 kWh]
- Annual electricity cost 2024: $19,022 [Claim: annual cost $19022]
- Electrical maintenance 2024: Rs 95,000 = $1,140/year [Claim: maintenance actual $1140/y]
- Peak demand: 132 kW in July [Claim: peak 132kW July]

## Decision Model (recomputed in Python, not by vendor)

saving = annual_kwh * rate - maintenance
payback = install_cost / saving
npv = -install_cost + sum(saving / (1+r)^t, t=1..25)
decision = YES if npv > 0 and payback < 8 else NO

At vendor rate $0.14: payback 7.5y. At actual bill rate $0.096: payback 11.2y.
Reality dust loss 15-20% for Balasar. Net metering policy GUVNL credits ~70%, not 100%.
Tariff escalation historically 1.5%/y, not 4%.

## Recommendation (VERDICT recompute required)

Vendor says YES. Python model at actual rate says NO. Evidence gap: GUVNL net metering policy 2024.
"""
    with open(path, "w", encoding="utf-8") as f:
        f.write(md)


def create_usage_csv(path: str):
    with open(path, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["Month", "Usage_kWh", "Rate_INR_per_kWh", "Peak_kW", "Bill_ID", "Cost_INR"])
        for i, m in enumerate(MONTHS):
            usage = USAGE_2024[i]
            peak = 132 if m == "Jul" else 95 + (i % 4) * 7
            w.writerow([f"{m}-2024", usage, RATE_INR, peak, f"BILL-2024-{i+1:02d}", usage * RATE_INR])


def create_maintenance_csv(path: str):
    rows = [
        ["Date", "Equipment", "Cost_INR", "Issue", "Downtime_Hours"],
        ["2024-01-15", "Transformer", 15000, "Oil leakage", 4],
        ["2024-03-20", "Main Panel", 8000, "Breaker replacement", 2],
        ["2024-06-10", "AC Units", 25000, "Filter cleaning", 6],
        ["2024-08-05", "Lighting", 12000, "LED retrofit", 3],
        ["2024-11-12", "Generator", 35000, "Fuel + service", 5],
        ["2024-12-30", "TOTAL", 95000, "5 events, 20 downtime hours", 20],
    ]
    with open(path, "w", encoding="utf-8", newline="") as f:
        csv.writer(f).writerows(rows)


def create_usage_xlsx(path: str):
    import openpyxl
    from openpyxl.styles import Border, Font, PatternFill, Side

    wb = openpyxl.Workbook()
    gold_fill = PatternFill("solid", fgColor="B8860B")
    head_font = Font(color="FFFFFF", bold=True)
    thin = Border(bottom=Side(style="thin", color="F3E8C0"))

    def style_header(ws):
        for c in ws[1]:
            c.fill, c.font = gold_fill, head_font

    ws = wb.active
    ws.title = "Monthly Usage"
    ws.append(["Month", "Usage_kWh", "Rate_INR_per_kWh", "Peak_kW", "Bill_ID", "Cost_INR"])
    for i, m in enumerate(MONTHS):
        usage = USAGE_2024[i]
        peak = 132 if m == "Jul" else 95 + (i % 4) * 7
        ws.append([f"{m}-2024", usage, RATE_INR, peak, f"BILL-2024-{i+1:02d}", usage * RATE_INR])
    ws.append(["TOTAL 2024", sum(USAGE_2024), "", "", "", sum(USAGE_2024) * RATE_INR])
    style_header(ws)
    for row in ws.iter_rows():
        for c in row:
            c.border = thin

    ws2 = wb.create_sheet("Yearly Summary")
    ws2.append(["Year", "Annual_Usage_kWh", "Growth_pct"])
    ws2.append([2022, YEARLY["2022"], ""])
    ws2.append([2023, YEARLY["2023"], round((YEARLY["2023"] / YEARLY["2022"] - 1) * 100, 1)])
    ws2.append([2024, YEARLY["2024"], round((YEARLY["2024"] / YEARLY["2023"] - 1) * 100, 1)])
    style_header(ws2)

    ws3 = wb.create_sheet("Bills")
    ws3.append(["Bill_ID", "Month", "Usage_kWh", "Amount_INR", "Status"])
    for i, m in enumerate(MONTHS):
        ws3.append([f"BILL-2024-{i+1:02d}", f"{m}-2024", USAGE_2024[i], USAGE_2024[i] * RATE_INR, "PAID"])
    style_header(ws3)

    wb.save(path)
    wb.close()


def create_bills_pdf(path: str):
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
    from reportlab.lib.units import mm
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

    doc = SimpleDocTemplate(path, pagesize=A4, title="School Energy Bills 2024 — Balasar Primary School")
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle("GoldTitle", parent=styles["Title"],
                                 textColor=colors.HexColor(GOLD), fontSize=18)
    body = ParagraphStyle("Body", parent=styles["BodyText"], fontSize=9, leading=12)
    h2 = ParagraphStyle("H2", parent=styles["Heading2"], textColor=colors.HexColor(GOLD), fontSize=12)

    story = [
        Paragraph("Balasar Primary School — Energy Bills 2024", title_style),
        Paragraph("Tariff: Rs 8.0/kWh (~$0.096/kWh). Distributor: PGVCL. Net metering: pending GUVNL confirmation.", body),
        Spacer(1, 6 * mm),
        Paragraph("Monthly Bills", h2),
    ]
    table_data = [["Bill ID", "Month", "Usage kWh", "Peak kW", "Amount INR"]]
    for i, m in enumerate(MONTHS):
        table_data.append([f"BILL-2024-{i+1:02d}", f"{m}-2024", f"{USAGE_2024[i]:,}",
                           132 if m == "Jul" else 95 + (i % 4) * 7, f"{USAGE_2024[i] * RATE_INR:,.0f}"])
    table_data.append(["TOTAL", "2024", f"{sum(USAGE_2024):,}", "132 (Jul)", f"{sum(USAGE_2024) * RATE_INR:,.0f}"])
    t = Table(table_data, repeatRows=1)
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(GOLD)),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor(BORDER)),
        ("BACKGROUND", (0, -1), (-1, -1), colors.HexColor("#FEF3C7")),
        ("FONTSIZE", (0, 0), (-1, -1), 8),
    ]))
    story += [t, Spacer(1, 6 * mm), Paragraph("Claims Register (with page references)", h2)]

    claims = [
        ("C-1", "Annual consumption 2024: 198,150 kWh", "p.1 Yearly Summary", "VERIFIED"),
        ("C-2", "Peak demand 132 kW in July", "p.1 Monthly Bills", "VERIFIED"),
        ("C-3", "Tariff Rs 8.0/kWh = $0.096/kWh", "p.1 header", "VERIFIED"),
        ("C-4", "Annual electricity cost $19,022", "p.1 TOTAL row", "VERIFIED"),
        ("C-5", "Bill BILL-2024-07 usage 22,800 kWh", "p.1 Jul row", "VERIFIED"),
        ("C-6", "Net metering credit 100%", "nowhere in bills", "UNVERIFIED — evidence gap"),
        ("C-7", "Tariff escalation 4%/y", "not in bills", "CHALLENGED — history shows 1.5%/y"),
    ]
    ct = Table([["ID", "Claim", "Source", "Status"]] + [list(c) for c in claims], repeatRows=1)
    ct.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(GOLD)),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor(BORDER)),
        ("FONTSIZE", (0, 0), (-1, -1), 8),
        ("TEXTCOLOR", (0, 1), (-1, -1), colors.black),
    ]))
    story += [ct, Spacer(1, 4 * mm),
              Paragraph("Quote table (vendor, for comparison): install $38,000; yield 37,500 kWh/y; "
                        "vendor payback 7.2y at $0.14/kWh — Python recompute at actual $0.096/kWh gives 11.2y. "
                        "Both reported. Divergence explained by rate assumption.", body)]
    doc.build(story)


GENERATORS = {
    "md": ("School_Solar_Proposal.md", create_proposal_md),
    "csv": ("Electricity_Usage.csv", create_usage_csv),
    "xlsx": ("Electricity_Usage.xlsx", create_usage_xlsx),
    "pdf": ("School_Energy_Bills.pdf", create_bills_pdf),
    "maintenance": ("Maintenance_Log.csv", create_maintenance_csv),
}


def generate(kind: str, out_dir: str) -> str:
    filename, fn = GENERATORS[kind]
    path = os.path.join(out_dir, filename)
    fn(path)
    return path
