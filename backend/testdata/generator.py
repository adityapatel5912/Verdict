# VERDICT — Dynamic Decision-Aware Test Data Generator
# Generates realistic, domain-tailored MD proposals, CSV logs, XLSX multi-sheet workbooks,
# ReportLab PDFs with claims registers, and Maintenance/Expense logs matching the active decision question and numbers.
import csv
import io
import os
import re

GOLD = "#B8860B"
CREAM = "#FFFEF9"
BORDER = "#F3E8C0"

MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def detect_generator_domain(question: str) -> str:
    q = (question or "").lower()
    if any(w in q for w in ("solar", "pv", "kwh", "guvnl", "inverter", "irradiance", "metering", "panel", "rooftop")):
        return "solar"
    elif any(w in q for w in ("loan", "kirana", "emi", "borrow", "lakh loan", "shop loan", "nbfc", "sanction", "credit line")):
        return "business_loan"
    elif any(w in q for w in ("software", "saas", "erp", "crm", "license", "cloud", "aws", "azure", "migration", "server", "infra", "database")):
        return "software"
    elif any(w in q for w in ("fleet", "ev ", "evs", "electric vehicle", "truck", "diesel", "fuel", "logistics", "delivery van", "van ")):
        return "fleet"
    return "general"


# =========================================================================
# 1. SOLAR DOMAIN GENERATOR
# =========================================================================

SOLAR_USAGE_2024 = [14200, 13800, 15100, 16400, 17900, 21300, 22800, 20100, 16100, 14800, 13200, 12450]
SOLAR_RATE_INR = 8.0
SOLAR_YEARLY = {"2022": 178000, "2023": 192000, "2024": 198150}


def create_solar_proposal_md(path: str, question: str, inputs: dict):
    cost = inputs.get("install_cost", 38000.0)
    kwh = inputs.get("annual_kwh", 37500.0)
    rate = inputs.get("rate", 0.14)
    maint = inputs.get("maintenance", 200.0)
    years = inputs.get("years", 25.0)

    md = f"""# Solar Rooftop Proposal — {question.replace('Should ', '').replace('?', '')}

> Decision Question: {question}

## Vendor Proposal (SunPower Systems Ltd, Quote #SP-2024-089)

- System size: {round(kwh/1500, 1)} kW rooftop [Claim: system {round(kwh/1500, 1)}kW]
- Installation cost: ${cost:,.0f} [Claim: install_cost ${cost:,.0f}]
- Expected annual yield: {kwh:,.0f} kWh/year [Claim: yield {kwh:,.0f} kWh]
- Panel lifespan: {years:.0f} years [Claim: lifespan {years:.0f}y — UNVERIFIED, vendor only]
- Degradation: 0.5% per year [Claim: degradation 0.5%/y]
- Inverter warranty: 10 years [Claim: inverter warranty 10y]
- Vendor estimated payback: {round(cost / max(1, kwh * rate - maint), 1)} years [Claim: vendor payback {round(cost / max(1, kwh * rate - maint), 1)}y — assumes ${rate}/kWh]

## Vendor Assumptions (to be stress-tested)

- Electricity rate assumed: ${rate:.3f}/kWh [Claim: rate ${rate:.3f}/kWh — conflicts with actual utility bills]
- Maintenance overhead: ${maint:,.0f}/year [Claim: maintenance ${maint:,.0f}/y — challenged by historical records]
- Rate escalation: 4.0% per year [Claim: escalation 4%/y — unverified]
- Net metering: 100% export credited [Claim: net metering 100% — unverified]
- Dust/shading losses: 0% included [Assumption: dust 0% — hidden assumption]

## Verified Utility Evidence (from actual electricity bills)

- Actual average utility tariff: Rs 8.0/kWh = $0.096/kWh [Claim: actual rate $0.096/kWh]
- Annual consumption 2024: 198,150 kWh [Claim: annual consumption 198150 kWh]
- Annual electricity cost 2024: $19,022 [Claim: annual cost $19022]
- Actual electrical maintenance 2024: Rs 95,000 = $1,140/year [Claim: maintenance actual $1140/y]
- Peak demand: 132 kW in July [Claim: peak 132kW July]

## Deterministic Verdict Model (Python Recomputed)

```text
saving = annual_kwh * rate - maintenance
payback = install_cost / saving
npv = -install_cost + sum(saving / (1+r)^t, t=1..{int(years)})
decision = YES if npv > 0 and payback < 8 else NO
```

At vendor optimistic rate ${rate:.2f}: payback {round(cost / max(1, kwh * rate - maint), 1)}y.
At actual audited rate $0.096: payback {round(cost / max(1, kwh * 0.096 - 1140), 1)}y.
Evidence gap: Confirmed net metering export tariff rate for 2024.
"""
    with open(path, "w", encoding="utf-8") as f:
        f.write(md)


def create_solar_usage_csv(path: str, question: str, inputs: dict):
    with open(path, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["Month", "Usage_kWh", "Rate_INR_per_kWh", "Peak_kW", "Bill_ID", "Cost_INR"])
        for i, m in enumerate(MONTHS):
            usage = SOLAR_USAGE_2024[i]
            peak = 132 if m == "Jul" else 95 + (i % 4) * 7
            w.writerow([f"{m}-2024", usage, SOLAR_RATE_INR, peak, f"BILL-2024-{i+1:02d}", usage * SOLAR_RATE_INR])


def create_solar_usage_xlsx(path: str, question: str, inputs: dict):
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
        usage = SOLAR_USAGE_2024[i]
        peak = 132 if m == "Jul" else 95 + (i % 4) * 7
        ws.append([f"{m}-2024", usage, SOLAR_RATE_INR, peak, f"BILL-2024-{i+1:02d}", usage * SOLAR_RATE_INR])
    ws.append(["TOTAL 2024", sum(SOLAR_USAGE_2024), "", "", "", sum(SOLAR_USAGE_2024) * SOLAR_RATE_INR])
    style_header(ws)
    for row in ws.iter_rows():
        for c in row:
            c.border = thin

    ws2 = wb.create_sheet("Yearly Summary")
    ws2.append(["Year", "Annual_Usage_kWh", "Growth_pct"])
    ws2.append([2022, SOLAR_YEARLY["2022"], ""])
    ws2.append([2023, SOLAR_YEARLY["2023"], round((SOLAR_YEARLY["2023"] / SOLAR_YEARLY["2022"] - 1) * 100, 1)])
    ws2.append([2024, SOLAR_YEARLY["2024"], round((SOLAR_YEARLY["2024"] / SOLAR_YEARLY["2023"] - 1) * 100, 1)])
    style_header(ws2)

    ws3 = wb.create_sheet("Bills")
    ws3.append(["Bill_ID", "Month", "Usage_kWh", "Amount_INR", "Status"])
    for i, m in enumerate(MONTHS):
        ws3.append([f"BILL-2024-{i+1:02d}", f"{m}-2024", SOLAR_USAGE_2024[i], SOLAR_USAGE_2024[i] * SOLAR_RATE_INR, "PAID"])
    style_header(ws3)

    wb.save(path)
    wb.close()


def create_solar_bills_pdf(path: str, question: str, inputs: dict):
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
    from reportlab.lib.units import mm
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

    doc = SimpleDocTemplate(path, pagesize=A4, title=f"Energy Bills & Claims Register — {question}")
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle("GoldTitle", parent=styles["Title"], textColor=colors.HexColor(GOLD), fontSize=16)
    body = ParagraphStyle("Body", parent=styles["BodyText"], fontSize=9, leading=12)
    h2 = ParagraphStyle("H2", parent=styles["Heading2"], textColor=colors.HexColor(GOLD), fontSize=12)

    story = [
        Paragraph(f"Energy Bills & Audit — {question}", title_style),
        Paragraph("Tariff: Rs 8.0/kWh (~$0.096/kWh). Utility Distributor: PGVCL. Net metering: pending GUVNL confirmation.", body),
        Spacer(1, 6 * mm),
        Paragraph("Audited Monthly Bills 2024", h2),
    ]
    table_data = [["Bill ID", "Month", "Usage kWh", "Peak kW", "Amount INR"]]
    for i, m in enumerate(MONTHS):
        table_data.append([f"BILL-2024-{i+1:02d}", f"{m}-2024", f"{SOLAR_USAGE_2024[i]:,}",
                           132 if m == "Jul" else 95 + (i % 4) * 7, f"{SOLAR_USAGE_2024[i] * SOLAR_RATE_INR:,.0f}"])
    table_data.append(["TOTAL", "2024", f"{sum(SOLAR_USAGE_2024):,}", "132 (Jul)", f"{sum(SOLAR_USAGE_2024) * SOLAR_RATE_INR:,.0f}"])
    t = Table(table_data, repeatRows=1)
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(GOLD)),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor(BORDER)),
        ("BACKGROUND", (0, -1), (-1, -1), colors.HexColor("#FEF3C7")),
        ("FONTSIZE", (0, 0), (-1, -1), 8),
    ]))
    story += [t, Spacer(1, 6 * mm), Paragraph("Claims Register (with provenance references)", h2)]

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
              Paragraph("Deterministic comparison: Upfront capital $38,000; vendor payback 7.2y at $0.14/kWh vs actual 11.2y at $0.096/kWh.", body)]
    doc.build(story)


def create_solar_maintenance_csv(path: str, question: str, inputs: dict):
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


# =========================================================================
# 2. BUSINESS LOAN / KIRANA / RETAIL DOMAIN GENERATOR
# =========================================================================

LOAN_SALES_2024 = [185000, 190000, 210000, 205000, 220000, 240000, 255000, 230000, 225000, 215000, 235000, 250000]


def create_loan_proposal_md(path: str, question: str, inputs: dict):
    raw_p = inputs.get("install_cost")
    principal = float(raw_p) if raw_p and raw_p > 10000 else 1000000.0
    raw_s = inputs.get("annual_kwh")
    monthly_sales = float(raw_s) if raw_s and raw_s > 10000 else 220000.0
    margin = float(inputs.get("rate") or 0.12)
    if margin <= 0 or margin > 1:
        margin = 0.12
    raw_rent = inputs.get("maintenance")
    rent_staff = float(raw_rent) if raw_rent and raw_rent > 1000 else 43000.0
    interest_rate = float(inputs.get("dust_loss") or 0.135)
    if interest_rate <= 0.01 or interest_rate > 0.5:
        interest_rate = 0.135
    tenure_years = float(inputs.get("years") or 5.0)
    if tenure_years <= 0:
        tenure_years = 5.0

    r_monthly = interest_rate / 12.0
    n_months = max(1, int(tenure_years * 12))
    if r_monthly > 0:
        emi = principal * r_monthly * ((1 + r_monthly) ** n_months) / (((1 + r_monthly) ** n_months) - 1)
    else:
        emi = principal / n_months
    monthly_gross_profit = monthly_sales * margin
    monthly_net = monthly_gross_profit - rent_staff - emi

    md = f"""# Business Expansion & Loan Proposal — {question.replace('Should ', '').replace('?', '')}

> Decision Question: {question}

## Loan Sanction Letter (HDFC Bank / NBFC Quote #LN-2024-512)

- Requested Loan Principal: Rs {principal:,.0f} [Claim: loan principal Rs {principal:,.0f}]
- Interest Rate: {interest_rate*100:.1f}% per annum [Claim: interest rate {interest_rate*100:.1f}%]
- Loan Tenure: {int(tenure_years)} years ({n_months} months) [Claim: loan tenure {int(tenure_years)}y]
- Calculated Monthly EMI: Rs {emi:,.0f}/month [Claim: monthly emi Rs {emi:,.0f}]
- Processing fee: 1.5% (Rs {principal*0.015:,.0f}) [Claim: processing fee 1.5%]

## Borrower Baseline Financials (Audited GST & Bank Records)

- Average Monthly Sales Volume: Rs {monthly_sales:,.0f}/month [Claim: monthly sales Rs {monthly_sales:,.0f}]
- Gross Profit Margin: {margin*100:.1f}% on sales [Claim: gross margin {margin*100:.1f}%]
- Monthly Rent & Staff Overhead: Rs {rent_staff:,.0f}/month [Claim: monthly rent Rs {rent_staff:,.0f}]
- Historical Annual Sales 2024: Rs {sum(LOAN_SALES_2024):,.0f} [Claim: annual revenue Rs {sum(LOAN_SALES_2024):,.0f}]
- Inventory Turnover: 18 days [Claim: inventory 18 days]

## Deterministic Cashflow & Repayment Formula

```text
Monthly Gross Profit = Monthly Sales * Margin
Net Monthly Surplus = Monthly Gross Profit - Rent & Staff Overhead - EMI
Decision = YES if Net Monthly Surplus > 0 and DSCR >= 1.25 else NO
```

- Projected Monthly Gross Profit: Rs {monthly_gross_profit:,.0f}
- Mandatory Overhead (Rent + Staff): Rs {rent_staff:,.0f}
- Loan EMI Obligation: Rs {emi:,.0f}
- Net Monthly Cash Flow: Rs {monthly_net:,.0f} (Verdict: {"VIABLE / YES" if monthly_net > 0 else "DEFICIT / NO"})
"""
    with open(path, "w", encoding="utf-8") as f:
        f.write(md)


def create_loan_sales_csv(path: str, question: str, inputs: dict):
    margin = float(inputs.get("rate") or 0.12)
    if margin <= 0 or margin > 1:
        margin = 0.12
    with open(path, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["Month", "Sales_INR", "Gross_Margin_Pct", "Gross_Profit_INR", "Rent_Staff_INR", "Net_Operating_INR"])
        for i, m in enumerate(MONTHS):
            s = LOAN_SALES_2024[i]
            gp = s * margin
            overhead = 43000
            w.writerow([f"{m}-2024", s, f"{margin*100:.1f}%", round(gp, 0), overhead, round(gp - overhead, 0)])


def create_loan_financials_xlsx(path: str, question: str, inputs: dict):
    import openpyxl
    from openpyxl.styles import Border, Font, PatternFill, Side

    raw_p = inputs.get("install_cost")
    principal = float(raw_p) if raw_p and raw_p > 10000 else 1000000.0
    interest_rate = float(inputs.get("dust_loss") or 0.135)
    if interest_rate <= 0.01 or interest_rate > 0.5:
        interest_rate = 0.135
    tenure_years = float(inputs.get("years") or 5.0)
    if tenure_years <= 0:
        tenure_years = 5.0
    margin = float(inputs.get("rate") or 0.12)
    if margin <= 0 or margin > 1:
        margin = 0.12

    wb = openpyxl.Workbook()
    gold_fill = PatternFill("solid", fgColor="B8860B")
    head_font = Font(color="FFFFFF", bold=True)
    thin = Border(bottom=Side(style="thin", color="F3E8C0"))

    def style_header(ws):
        for c in ws[1]:
            c.fill, c.font = gold_fill, head_font

    ws1 = wb.active
    ws1.title = "Monthly Cashflow"
    ws1.append(["Month", "Sales_INR", "Gross_Margin", "Gross_Profit_INR", "Fixed_Rent_Staff", "Net_Before_EMI"])
    for i, m in enumerate(MONTHS):
        s = LOAN_SALES_2024[i]
        ws1.append([f"{m}-2024", s, f"{margin*100:.1f}%", round(s * margin, 0), 43000, round(s * margin - 43000, 0)])
    ws1.append(["TOTAL 2024", sum(LOAN_SALES_2024), "", round(sum(LOAN_SALES_2024) * margin, 0), 43000 * 12, round(sum(LOAN_SALES_2024) * margin - 43000 * 12, 0)])
    style_header(ws1)

    ws2 = wb.create_sheet("Loan Amortization")
    ws2.append(["Month_No", "Principal_Remaining", "Monthly_Interest", "Principal_Repaid", "Total_EMI"])
    r_mo = interest_rate / 12.0
    n_mo = max(1, int(tenure_years * 12))
    if r_mo > 0:
        emi = principal * r_mo * ((1 + r_mo) ** n_mo) / (((1 + r_mo) ** n_mo) - 1)
    else:
        emi = principal / n_mo
    curr_p = principal
    for mo in range(1, min(13, n_mo + 1)):
        interest_mo = curr_p * r_mo
        p_repaid = emi - interest_mo
        ws2.append([mo, round(curr_p, 0), round(interest_mo, 0), round(p_repaid, 0), round(emi, 0)])
        curr_p -= p_repaid
    style_header(ws2)

    ws3 = wb.create_sheet("P&L Summary")
    ws3.append(["Year", "Annual_Revenue_INR", "Gross_Profit_INR", "Operating_Expenses_INR", "Net_Profit_Margin"])
    ws3.append([2022, 2100000, round(2100000 * margin, 0), 480000, "11.2%"])
    ws3.append([2023, 2450000, round(2450000 * margin, 0), 510000, "12.0%"])
    ws3.append([2024, sum(LOAN_SALES_2024), round(sum(LOAN_SALES_2024) * margin, 0), 516000, f"{margin*100:.1f}%"])
    style_header(ws3)

    wb.save(path)
    wb.close()


def create_loan_audit_pdf(path: str, question: str, inputs: dict):
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
    from reportlab.lib.units import mm
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

    principal = inputs.get("install_cost", 1000000.0)
    interest_rate = inputs.get("dust_loss", 0.135)
    tenure_years = inputs.get("years", 5.0)

    doc = SimpleDocTemplate(path, pagesize=A4, title=f"Bank Statements & Credit Audit — {question}")
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle("GoldTitle", parent=styles["Title"], textColor=colors.HexColor(GOLD), fontSize=16)
    body = ParagraphStyle("Body", parent=styles["BodyText"], fontSize=9, leading=12)
    h2 = ParagraphStyle("H2", parent=styles["Heading2"], textColor=colors.HexColor(GOLD), fontSize=12)

    story = [
        Paragraph(f"Credit & Financial Audit — {question}", title_style),
        Paragraph(f"Loan Facility: Rs {principal:,.0f} at {interest_rate*100:.1f}% p.a. over {int(tenure_years)} years.", body),
        Spacer(1, 6 * mm),
        Paragraph("12-Month Audited Sales & Cash Inflows", h2),
    ]
    table_data = [["Month", "Sales INR", "Operating Expense", "Gross Margin", "Net Surplus"]]
    for i, m in enumerate(MONTHS):
        s = LOAN_SALES_2024[i]
        table_data.append([f"{m}-2024", f"Rs {s:,}", "Rs 43,000", "12.0%", f"Rs {round(s*0.12 - 43000):,}"])
    t = Table(table_data, repeatRows=1)
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(GOLD)),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor(BORDER)),
        ("FONTSIZE", (0, 0), (-1, -1), 8),
    ]))
    story += [t, Spacer(1, 6 * mm), Paragraph("Audit Claims Register", h2)]

    claims = [
        ("CL-1", f"Loan Principal Amount: Rs {principal:,.0f}", "p.1 Loan Sanction", "VERIFIED"),
        ("CL-2", f"Interest Rate: {interest_rate*100:.1f}% per annum", "p.1 Terms", "VERIFIED"),
        ("CL-3", "Average Monthly Sales: Rs 220,000/mo", "p.1 Bank Statement", "VERIFIED"),
        ("CL-4", "Gross Profit Margin: 12.0%", "p.1 GST Returns", "VERIFIED"),
        ("CL-5", "Monthly Overhead: Rs 43,000 (Rent + 2 Staff)", "p.1 Expense Ledger", "VERIFIED"),
        ("CL-6", "Sales growth assumption 25%/y", "Borrower projection", "UNVERIFIED — Market Risk"),
    ]
    ct = Table([["ID", "Claim", "Source", "Status"]] + [list(c) for c in claims], repeatRows=1)
    ct.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(GOLD)),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor(BORDER)),
        ("FONTSIZE", (0, 0), (-1, -1), 8),
    ]))
    story += [ct]
    doc.build(story)


def create_loan_expenses_csv(path: str, question: str, inputs: dict):
    rows = [
        ["Date", "Expense_Category", "Amount_INR", "Frequency", "Vendor_Notes"],
        ["2024-01-05", "Shop Rent", 25000, "Monthly", "Landlord lease agreement"],
        ["2024-01-07", "Staff Salaries (2 helpers)", 18000, "Monthly", "Bank direct transfer"],
        ["2024-03-12", "Electricity & Utilities", 4500, "Monthly", "State power board"],
        ["2024-06-15", "Trade License & CA Audit", 12000, "Annual", "Statutory compliance"],
        ["2024-09-20", "Shop Maintenance & Painting", 8500, "Ad-hoc", "Annual touch-up"],
        ["2024-12-31", "TOTAL ANNUAL EXPENSE", 541000, "Yearly", "Audited total overhead"],
    ]
    with open(path, "w", encoding="utf-8", newline="") as f:
        csv.writer(f).writerows(rows)


# =========================================================================
# 3. SOFTWARE / CLOUD / SAAS DOMAIN GENERATOR
# =========================================================================

def create_software_proposal_md(path: str, question: str, inputs: dict):
    cost = inputs.get("install_cost", 45000.0)
    users = inputs.get("annual_kwh", 120.0)
    saving = inputs.get("rate", 450.0)
    support = inputs.get("maintenance", 6000.0)
    years = inputs.get("years", 3.0)

    md = f"""# Enterprise Software Proposal — {question.replace('Should ', '').replace('?', '')}

> Decision Question: {question}

## Vendor Proposal (CloudScale Technologies Ltd, Quote #CS-2024-88)

- Implementation & Onboarding Cost: ${cost:,.0f} [Claim: install_cost ${cost:,.0f}]
- Licensed User Seats: {users:.0f} users [Claim: users {users:.0f}]
- Annual Productivity Savings: ${saving:,.0f}/user/year [Claim: saving ${saving:,.0f}/user]
- Annual Cloud Support & SLA: ${support:,.0f}/year [Claim: maintenance ${support:,.0f}/y]
- Contract Horizon: {years:.0f} years [Claim: contract {years:.0f}y]
- Vendor Claimed ROI: 180% in 18 months [Claim: vendor roi 180% — UNVERIFIED]

## Internal IT Audit & Historical Logs

- Current Legacy Maintenance: ${support * 2.2:,.0f}/year [Claim: legacy support ${support * 2.2:,.0f}/y]
- System Downtime 2024: 42 hours [Claim: downtime 42h]
- Estimated Migration Risk Derate: 10% [Assumption: adoption risk 10%]
"""
    with open(path, "w", encoding="utf-8") as f:
        f.write(md)


def create_software_usage_csv(path: str, question: str, inputs: dict):
    with open(path, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["Month", "Active_Users", "Cloud_Compute_Cost_USD", "Support_Tickets", "Uptime_Pct"])
        for i, m in enumerate(MONTHS):
            w.writerow([f"{m}-2024", 120 + i * 2, 2800 + (i % 3) * 200, 14 - (i % 4), 99.8])


def create_software_tco_xlsx(path: str, question: str, inputs: dict):
    import openpyxl
    from openpyxl.styles import Border, Font, PatternFill, Side
    wb = openpyxl.Workbook()
    gold_fill = PatternFill("solid", fgColor="B8860B")
    head_font = Font(color="FFFFFF", bold=True)
    ws = wb.active
    ws.title = "Cloud TCO Model"
    ws.append(["Year", "License_Cost_USD", "Migration_Cost_USD", "Cloud_Infra_USD", "Support_SLA_USD", "Total_TCO_USD"])
    ws.append(["Year 1", 45000, 15000, 32000, 6000, 98000])
    ws.append(["Year 2", 45000, 0, 34000, 6000, 85000])
    ws.append(["Year 3", 45000, 0, 36000, 6000, 87000])
    for c in ws[1]:
        c.fill, c.font = gold_fill, head_font
    wb.save(path)
    wb.close()


def create_software_audit_pdf(path: str, question: str, inputs: dict):
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
    doc = SimpleDocTemplate(path, pagesize=A4, title=f"IT Audit Report — {question}")
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle("GoldTitle", parent=styles["Title"], textColor=colors.HexColor(GOLD), fontSize=16)
    story = [
        Paragraph(f"Infrastructure & Software Audit — {question}", title_style),
        Spacer(1, 15),
        Paragraph("Claims and TCO verified against current cloud architecture and vendor quotes.", styles["BodyText"]),
    ]
    claims = [
        ("SW-1", "Implementation Cost $45,000", "Vendor Quote", "VERIFIED"),
        ("SW-2", "User productivity benefit $450/user/yr", "Internal Benchmark", "VERIFIED"),
        ("SW-3", "Annual Support SLA $6,000/yr", "Vendor Contract", "VERIFIED"),
        ("SW-4", "100% adoption within 30 days", "Vendor pitch", "UNVERIFIED — Adoption Risk"),
    ]
    ct = Table([["ID", "Claim", "Source", "Status"]] + [list(c) for c in claims], repeatRows=1)
    ct.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(GOLD)),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor(BORDER)),
        ("FONTSIZE", (0, 0), (-1, -1), 8),
    ]))
    story.append(ct)
    doc.build(story)


def create_software_maintenance_csv(path: str, question: str, inputs: dict):
    rows = [
        ["Date", "System_Component", "Cost_USD", "Issue", "Downtime_Hours"],
        ["2024-02-10", "Database Replica", 1200, "Disk expansion", 1.5],
        ["2024-05-18", "API Gateway", 800, "SSL cert renewal", 0.5],
        ["2024-08-22", "Auth Server", 2500, "Memory leak hotfix", 2.0],
        ["2024-11-05", "Backup Restore Test", 1500, "Annual audit drill", 0],
    ]
    with open(path, "w", encoding="utf-8", newline="") as f:
        csv.writer(f).writerows(rows)


# =========================================================================
# 4. GENERAL / FLEET / GENERIC DOMAIN GENERATOR
# =========================================================================

def create_general_proposal_md(path: str, question: str, inputs: dict):
    cost = inputs.get("install_cost", 38000.0)
    vol = inputs.get("annual_kwh", 37500.0)
    rate = inputs.get("rate", 0.14)
    maint = inputs.get("maintenance", 200.0)
    years = inputs.get("years", 10.0)

    md = f"""# Business Decision Case — {question.replace('Should ', '').replace('?', '')}

> Decision Question: {question}

## Proposer / Vendor Estimates

- Initial Capital Outlay / Implementation: ${cost:,.0f} [Claim: install_cost ${cost:,.0f}]
- Annual Base Operational Volume: {vol:,.0f} units/year [Claim: volume {vol:,.0f} units]
- Unit Economic Value / Net Margin: ${rate:.3f}/unit [Claim: rate ${rate:.3f}/unit]
- Annual Operating & Maintenance Overhead: ${maint:,.0f}/year [Claim: maintenance ${maint:,.0f}/y]
- Evaluated Horizon: {years:.0f} years [Claim: horizon {years:.0f}y]

## Historical Baseline & Operational Audit

- Actual Historical Output: {vol*0.92:,.0f} units [Claim: actual volume {vol*0.92:,.0f}]
- Actual Historical Unit Rate: ${rate*0.85:.3f} [Claim: actual rate ${rate*0.85:.3f}]
- Operating Overhead: ${maint*1.5:,.0f}/year [Claim: actual overhead ${maint*1.5:,.0f}/y]
"""
    with open(path, "w", encoding="utf-8") as f:
        f.write(md)


def create_general_usage_csv(path: str, question: str, inputs: dict):
    vol = inputs.get("annual_kwh", 37500.0)
    rate = inputs.get("rate", 0.14)
    with open(path, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["Month", "Operational_Volume", "Unit_Rate_USD", "Gross_Value_USD", "Overhead_USD", "Net_Surplus_USD"])
        for i, m in enumerate(MONTHS):
            v = vol / 12.0 * (0.9 + (i % 5) * 0.05)
            gv = v * rate
            ov = 1500
            w.writerow([f"{m}-2024", round(v, 1), rate, round(gv, 2), ov, round(gv - ov, 2)])


def create_general_tco_xlsx(path: str, question: str, inputs: dict):
    import openpyxl
    from openpyxl.styles import Border, Font, PatternFill, Side
    wb = openpyxl.Workbook()
    gold_fill = PatternFill("solid", fgColor="B8860B")
    head_font = Font(color="FFFFFF", bold=True)
    ws = wb.active
    ws.title = "Financial Forecast"
    ws.append(["Period", "Volume_Units", "Unit_Rate_USD", "Gross_Revenue_USD", "Operating_Cost_USD", "Net_Profit_USD"])
    for i, m in enumerate(MONTHS):
        ws.append([f"{m}-2024", 3100, 0.14, 434, 200, 234])
    for c in ws[1]:
        c.fill, c.font = gold_fill, head_font
    wb.save(path)
    wb.close()


def create_general_audit_pdf(path: str, question: str, inputs: dict):
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
    doc = SimpleDocTemplate(path, pagesize=A4, title=f"Decision Audit Report — {question}")
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle("GoldTitle", parent=styles["Title"], textColor=colors.HexColor(GOLD), fontSize=16)
    story = [
        Paragraph(f"Executive Decision Audit — {question}", title_style),
        Spacer(1, 15),
        Paragraph("Audit of baseline data, claims, and assumptions conducted for decision model verification.", styles["BodyText"]),
    ]
    claims = [
        ("GEN-1", f"Initial Investment: ${inputs.get('install_cost', 38000.0):,.0f}", "Capital Proposal", "VERIFIED"),
        ("GEN-2", f"Operating Overhead: ${inputs.get('maintenance', 200.0):,.0f}/yr", "Expense Ledger", "VERIFIED"),
        ("GEN-3", "Growth forecast 20%/yr", "Proposer model", "UNVERIFIED — Market Risk"),
    ]
    ct = Table([["ID", "Claim", "Source", "Status"]] + [list(c) for c in claims], repeatRows=1)
    ct.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(GOLD)),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor(BORDER)),
        ("FONTSIZE", (0, 0), (-1, -1), 8),
    ]))
    story.append(ct)
    doc.build(story)


def create_general_maintenance_csv(path: str, question: str, inputs: dict):
    rows = [
        ["Date", "Expense_Item", "Cost_USD", "Purpose", "Status"],
        ["2024-01-15", "Routine Maintenance", 1200, "Quarterly servicing", "PAID"],
        ["2024-04-10", "Equipment Inspection", 800, "Safety audit", "PAID"],
        ["2024-08-20", "Consumables & Supplies", 2100, "Operational restock", "PAID"],
        ["2024-11-12", "Emergency Repair", 1500, "Preventative fix", "PAID"],
    ]
    with open(path, "w", encoding="utf-8", newline="") as f:
        csv.writer(f).writerows(rows)


def create_fleet_proposal_md(path: str, question: str, inputs: dict):
    capex_diff = inputs.get("install_cost") or 650000.0
    if capex_diff < 10000:
        capex_diff = 650000.0
    annual_miles = inputs.get("annual_kwh") or 28000.0
    diesel_rate = inputs.get("rate") or 3.80
    maint_diff = inputs.get("maintenance") or 1400.0
    degradation = inputs.get("dust_loss") or 0.04
    years = inputs.get("years") or 7.0

    fuel_saving = (annual_miles / 12.0) * diesel_rate  # 12 MPG diesel baseline
    electricity_cost = (annual_miles * 0.45) * 0.12     # 0.45 kWh/mi @ $0.12/kWh
    net_annual_saving = (fuel_saving - electricity_cost) + maint_diff

    md = f"""# Electric Fleet Transition Proposal — {question.replace('Should ', '').replace('?', '')}

> Decision Question: {question}

## Fleet Electrification Vendor Quote (Rivian / Ford Pro Commercial)

- Acquisition Cost Differential (20 Electric Delivery Vans vs Diesel): ${capex_diff:,.0f} [Claim: fleet upfront diff ${capex_diff:,.0f}]
- Annual Fleet Mileage Target: {annual_miles:,.0f} miles/vehicle [Claim: annual fleet mileage {annual_miles:,.0f} mi/yr]
- Baseline Diesel Fuel Price: ${diesel_rate:.2f}/gallon [Claim: diesel fuel rate ${diesel_rate:.2f}/gal]
- Commercial EV Charging Tariff: $0.12/kWh [Claim: ev tariff $0.12/kWh]
- Projected Maintenance Savings: ${maint_diff:,.0f}/vehicle/year [Claim: ev maintenance saving ${maint_diff:,.0f}/y]
- Battery Degradation & Cold Weather Derate: {degradation*100:.1f}% [Claim: battery derate {degradation*100:.1f}%]
- Fleet Replacement Horizon: {int(years)} years [Claim: fleet horizon {int(years)}y]

## TCO Financial Equation

```text
Annual Fuel Savings = (Annual Miles / 12 MPG) * Diesel Price
Annual EV Energy Cost = (Annual Miles * 0.45 kWh/mi) * EV Tariff
Net Annual Saving = Fuel Savings - EV Energy Cost + Maintenance Differential
Payback = Upfront Acquisition Differential / Net Annual Saving
```

- Projected Gross Annual Fuel Displacement: ${fuel_saving:,.0f}/yr
- Projected Annual Electricity Consumption: ${electricity_cost:,.0f}/yr
- Net Operating Savings per Year: ${net_annual_saving:,.0f}/yr
- Simple Payback Period: {capex_diff/max(1, net_annual_saving):.1f} years
"""
    with open(path, "w", encoding="utf-8") as f:
        f.write(md)


def create_fleet_telemetry_csv(path: str, question: str, inputs: dict):
    with open(path, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["Month", "Total_Fleet_Miles", "Diesel_Consumed_Gal", "Diesel_Cost_USD", "EV_Equiv_kWh", "EV_Cost_USD", "Net_Energy_Saving_USD"])
        for i, m in enumerate(MONTHS):
            mi = 46000 + (i * 1200)
            diesel_gal = round(mi / 11.8, 1)
            diesel_cost = round(diesel_gal * 3.85, 2)
            ev_kwh = round(mi * 0.44, 1)
            ev_cost = round(ev_kwh * 0.12, 2)
            w.writerow([f"{m}-2024", mi, diesel_gal, diesel_cost, ev_kwh, ev_cost, round(diesel_cost - ev_cost, 2)])


def create_fleet_tco_xlsx(path: str, question: str, inputs: dict):
    import openpyxl
    from openpyxl.styles import Font, PatternFill

    wb = openpyxl.Workbook()
    gold_fill = PatternFill("solid", fgColor="B8860B")
    head_font = Font(color="FFFFFF", bold=True)

    ws1 = wb.active
    ws1.title = "Fleet_TCO_Comparison"
    ws1.append(["Year", "Diesel_Fuel_USD", "Diesel_Maintenance_USD", "EV_Electricity_USD", "EV_Maintenance_USD", "Net_Annual_Saving_USD"])
    for y in range(1, 8):
        d_fuel = 175000 * (1 + 0.03 * (y - 1))
        d_maint = 42000 * (1 + 0.05 * (y - 1))
        ev_elec = 58000 * (1 + 0.02 * (y - 1))
        ev_maint = 18000 * (1 + 0.03 * (y - 1))
        net = (d_fuel + d_maint) - (ev_elec + ev_maint)
        ws1.append([f"Year {y}", round(d_fuel, 0), round(d_maint, 0), round(ev_elec, 0), round(ev_maint, 0), round(net, 0)])
    for c in ws1[1]:
        c.fill, c.font = gold_fill, head_font
    wb.save(path)
    wb.close()


def create_fleet_audit_pdf(path: str, question: str, inputs: dict):
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

    doc = SimpleDocTemplate(path, pagesize=A4, title=f"Fleet EV Transition Audit — {question}")
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle("GoldTitle", parent=styles["Title"], textColor=colors.HexColor(GOLD), fontSize=16)
    story = [
        Paragraph(f"Commercial Fleet Electrification Audit — {question}", title_style),
        Spacer(1, 15),
        Paragraph("Independent depot power capacity & route telemetry audit report.", styles["BodyText"]),
    ]
    claims = [
        ("FLT-1", "Depot Transformer Upgrade required: $120,000 capex", "Utility Grid Study", "CHALLENGED — Unbudgeted Grid Fee"),
        ("FLT-2", "Battery Cold Weather Range Loss: 22% in Winter", "Telematics Data p.8", "VERIFIED"),
        ("FLT-3", "Diesel Baseline Consumption: 11.8 MPG average", "Fleet Fuel Logs", "VERIFIED"),
        ("FLT-4", "EV Acquisition Premium: $32,500 per van", "Commercial Quote", "VERIFIED"),
    ]
    ct = Table([["ID", "Claim / Audit Finding", "Source", "Status"]] + [list(c) for c in claims], repeatRows=1)
    ct.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(GOLD)),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor(BORDER)),
        ("FONTSIZE", (0, 0), (-1, -1), 8),
    ]))
    story.append(ct)
    doc.build(story)


def create_fleet_maintenance_csv(path: str, question: str, inputs: dict):
    rows = [
        ["Date", "Vehicle_ID", "Service_Type", "Cost_USD", "Downtime_Hours", "Notes"],
        ["2024-02-10", "VAN-104", "Brake Pad Replacement (Regen check)", 320, 2.5, "Regen braking reduced wear 60%"],
        ["2024-05-18", "VAN-112", "Depot Level-2 Charger Inspection", 540, 1.0, "Routine connector calibration"],
        ["2024-09-12", "VAN-108", "Tire Rotation & Alignment", 410, 2.0, "Higher torque tire wear noted"],
        ["2024-11-25", "VAN-101", "Annual Battery Health Telemetry Audit", 650, 3.0, "State of Health: 98.4%"],
    ]
    with open(path, "w", encoding="utf-8", newline="") as f:
        csv.writer(f).writerows(rows)


# =========================================================================
# DISPATCHER TABLE & GENERATION ENTRYPOINTS
# =========================================================================

DOMAIN_MAP = {
    "solar": {
        "md": ("Solar_Rooftop_Proposal.md", create_solar_proposal_md),
        "csv": ("Electricity_Usage.csv", create_solar_usage_csv),
        "xlsx": ("Electricity_Usage.xlsx", create_solar_usage_xlsx),
        "pdf": ("School_Energy_Bills.pdf", create_solar_bills_pdf),
        "maintenance": ("Maintenance_Log.csv", create_solar_maintenance_csv),
    },
    "business_loan": {
        "md": ("Business_Loan_Proposal.md", create_loan_proposal_md),
        "csv": ("Monthly_Sales_Cashflow.csv", create_loan_sales_csv),
        "xlsx": ("Business_Financials_Model.xlsx", create_loan_financials_xlsx),
        "pdf": ("Bank_Statements_Credit_Audit.pdf", create_loan_audit_pdf),
        "maintenance": ("Operating_Expenses_Log.csv", create_loan_expenses_csv),
    },
    "software": {
        "md": ("Software_Procurement_Proposal.md", create_software_proposal_md),
        "csv": ("System_Usage_Licenses.csv", create_software_usage_csv),
        "xlsx": ("Software_TCO_Model.xlsx", create_software_tco_xlsx),
        "pdf": ("Infrastructure_Audit_Report.pdf", create_software_audit_pdf),
        "maintenance": ("Support_Overhead_Log.csv", create_software_maintenance_csv),
    },
    "fleet": {
        "md": ("Electric_Fleet_Transition_Proposal.md", create_fleet_proposal_md),
        "csv": ("Diesel_Fleet_Telemetry_Fuel_Logs.csv", create_fleet_telemetry_csv),
        "xlsx": ("Fleet_TCO_NPV_Model.xlsx", create_fleet_tco_xlsx),
        "pdf": ("Vehicle_Depot_Charging_Audit.pdf", create_fleet_audit_pdf),
        "maintenance": ("Fleet_Maintenance_Fuel_Log.csv", create_fleet_maintenance_csv),
    },
    "general": {
        "md": ("Investment_Decision_Proposal.md", create_general_proposal_md),
        "csv": ("Operational_Metrics.csv", create_general_usage_csv),
        "xlsx": ("Financial_Forecast_Model.xlsx", create_general_tco_xlsx),
        "pdf": ("Decision_Audit_Report.pdf", create_general_audit_pdf),
        "maintenance": ("Operational_Expenses_Log.csv", create_general_maintenance_csv),
    },
}

# Default generators dictionary for compatibility
GENERATORS = {
    "md": ("School_Solar_Proposal.md", create_solar_proposal_md),
    "csv": ("Electricity_Usage.csv", create_solar_usage_csv),
    "xlsx": ("Electricity_Usage.xlsx", create_solar_usage_xlsx),
    "pdf": ("School_Energy_Bills.pdf", create_solar_bills_pdf),
    "maintenance": ("Maintenance_Log.csv", create_solar_maintenance_csv),
}


def generate_for_decision(kind: str, out_dir: str, question: str = "", inputs: dict | None = None) -> tuple[str, str]:
    domain = detect_generator_domain(question)
    mapping = DOMAIN_MAP.get(domain, DOMAIN_MAP["general"])
    filename, fn = mapping.get(kind, mapping["csv"])
    
    os.makedirs(out_dir, exist_ok=True)
    path = os.path.join(out_dir, filename)
    fn(path, question or "Decision Proposal", inputs or {})
    return path, filename


def generate(kind: str, out_dir: str) -> str:
    path, _ = generate_for_decision(kind, out_dir, "", {})
    return path
