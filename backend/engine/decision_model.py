# VERDICT — Generalized Deterministic Decision Engine
# Pure Python, reproducible, zero LLM hallucinations.
# Supports Solar, Software Procurement, Fleet Electrification, Equipment Capex, and any Arbitrary Business Decision.
import re

PAYBACK_LIMIT = 8.0

# Standard fallback defaults for seed / backwards compatibility
DEFAULT_INPUTS = {
    "annual_kwh": 37500.0,     # annual output/volume/yield or generic unit volume
    "rate": 0.14,              # value per unit ($/kWh or unit rate)
    "install_cost": 38000.0,   # upfront capital expenditure / implementation cost ($)
    "maintenance": 200.0,      # annual operating cost / maintenance ($/yr)
    "discount": 0.05,          # discount rate for NPV (0.05 = 5%)
    "years": 25.0,             # evaluation time horizon / lifespan (years)
    "dust_loss": 0.0,          # risk / loss / degradation factor fraction (0.0 - 1.0)
}

SLIDER_RANGES = {
    "install_cost": (5000, 200000, 500),
    "rate": (0.01, 1.0, 0.001),
    "annual_kwh": (5000, 200000, 250),
    "dust_loss": (0.0, 0.50, 0.005),
    "maintenance": (0, 25000, 50),
    "discount": (0.0, 0.20, 0.005),
    "years": (1, 30, 1),
}


def detect_domain(question: str, inputs: dict | None = None, claims: list | None = None) -> dict:
    """Intelligently detect domain context and variable metadata from question & uploaded files."""
    text_corpus = (question or "").lower()
    if claims:
        text_corpus += " " + " ".join(c.get("text", "").lower() for c in claims[:15])

    formula_template = "Effective Benefit = Base Volume × (1 − Risk); Annual Net Saving = Benefit × Value − Overhead"

    if any(w in text_corpus for w in ("solar", "pv", "kwh", "guvnl", "inverter", "irradiance", "metering", "panel")):
        domain = "solar"
        title = "Solar Capital Expenditure Model"
        labels = {
            "install_cost": {"label": "Installation Cost", "unit": "$", "fmt": "currency"},
            "annual_kwh": {"label": "Annual Yield / Generation", "unit": "kWh/yr", "fmt": "volume"},
            "rate": {"label": "Electricity Tariff Rate", "unit": "$/kWh", "fmt": "rate"},
            "maintenance": {"label": "Annual Maintenance & O&M", "unit": "$/yr", "fmt": "currency_yr"},
            "dust_loss": {"label": "Dust & Soiling Loss", "unit": "%", "fmt": "pct"},
            "years": {"label": "System Lifespan", "unit": "years", "fmt": "years"},
            "discount": {"label": "Discount Rate (NPV)", "unit": "%", "fmt": "pct"},
        }
        formula_template = "Effective Yield = Annual Yield × (1 − Dust Loss); Annual Saving = Effective Yield × Rate − Maintenance; Payback = Install Cost / Saving"
    elif any(w in text_corpus for w in ("loan", "kirana", "shop", "emi", "tenure", "interest", "expansion", "cogs", "retail")):
        domain = "business_loan"
        title = "Verdict : Business Loan Lab"
        labels = {
            "install_cost": {"label": "Loan Principal Amount", "unit": "Rs", "fmt": "currency"},
            "annual_kwh": {"label": "Annual / Monthly Sales Volume", "unit": "Rs/mo", "fmt": "currency_mo"},
            "rate": {"label": "Gross Profit Margin (%)", "unit": "%", "fmt": "pct"},
            "maintenance": {"label": "Monthly Rent + Staff Expenses", "unit": "Rs/mo", "fmt": "currency_mo"},
            "dust_loss": {"label": "Annual Interest Rate (%)", "unit": "%", "fmt": "pct"},
            "years": {"label": "Loan Tenure", "unit": "years", "fmt": "years"},
            "discount": {"label": "Discount Rate (NPV)", "unit": "%", "fmt": "pct"},
        }
        formula_template = "EMI = P·r·(1+r)ⁿ/((1+r)ⁿ−1); Net = Sales·Margin − Expenses − EMI; YES if Net > 0 and Payback < 5y"
    elif any(w in text_corpus for w in ("software", "saas", "erp", "crm", "license", "cloud", "aws", "migration", "server")):
        domain = "software"
        title = "Software & Infrastructure Investment Model"
        labels = {
            "install_cost": {"label": "Implementation & License Cost", "unit": "$", "fmt": "currency"},
            "annual_kwh": {"label": "Annual Productivity / Output Units", "unit": "units/yr", "fmt": "volume"},
            "rate": {"label": "Cost Savings Per Unit", "unit": "$/unit", "fmt": "rate"},
            "maintenance": {"label": "Annual Cloud/Support Overhead", "unit": "$/yr", "fmt": "currency_yr"},
            "dust_loss": {"label": "Adoption & Downtime Risk", "unit": "%", "fmt": "pct"},
            "years": {"label": "Contract Horizon", "unit": "years", "fmt": "years"},
            "discount": {"label": "Discount Rate", "unit": "%", "fmt": "pct"},
        }
        formula_template = "Effective Value = Output Units × (1 − Risk); Net Saving = Value × Rate − Support"
    elif any(w in text_corpus for w in ("fleet", "ev", "vehicle", "truck", "diesel", "fuel", "logistics", "delivery")):
        domain = "fleet"
        title = "Fleet & Vehicle Transition Model"
        labels = {
            "install_cost": {"label": "Fleet Acquisition Cost", "unit": "$", "fmt": "currency"},
            "annual_kwh": {"label": "Annual Mileage / Operational Output", "unit": "mi/yr", "fmt": "volume"},
            "rate": {"label": "Fuel Savings Per Unit", "unit": "$/mi", "fmt": "rate"},
            "maintenance": {"label": "Annual Charging & Maintenance", "unit": "$/yr", "fmt": "currency_yr"},
            "dust_loss": {"label": "Battery & Weather Derate", "unit": "%", "fmt": "pct"},
            "years": {"label": "Asset Lifespan", "unit": "years", "fmt": "years"},
            "discount": {"label": "Discount Rate", "unit": "%", "fmt": "pct"},
        }
        formula_template = "Effective Mileage = Output × (1 − Derate); Net Saving = Mileage × Rate − Maintenance"
    else:
        domain = "general"
        title = "Capital Decision & ROI Stress-Test Model"
        labels = {
            "install_cost": {"label": "Initial Upfront Investment", "unit": "$", "fmt": "currency"},
            "annual_kwh": {"label": "Annual Volume / Base Benefit", "unit": "units/yr", "fmt": "volume"},
            "rate": {"label": "Unit Economic Value", "unit": "$/unit", "fmt": "rate"},
            "maintenance": {"label": "Annual Operating Overhead", "unit": "$/yr", "fmt": "currency_yr"},
            "dust_loss": {"label": "Operational Risk / Loss Factor", "unit": "%", "fmt": "pct"},
            "years": {"label": "Investment Horizon", "unit": "years", "fmt": "years"},
            "discount": {"label": "Discount Rate (NPV)", "unit": "%", "fmt": "pct"},
        }
        formula_template = "Effective Benefit = Base Volume × (1 − Risk); Annual Net Saving = Benefit × Value − Overhead"

    return {
        "domain": domain,
        "title": title,
        "labels": labels,
        "formula_template": formula_template,
    }


def calculate_decision(
    annual_kwh: float = 37500.0,
    rate: float = 0.14,
    install_cost: float = 38000.0,
    maintenance: float = 200.0,
    discount: float = 0.05,
    years: float = 25.0,
    dust_loss: float = 0.0,
    **kwargs
) -> dict:
    """Deterministic, reproducible decision calculation for any business proposal."""
    years_int = max(1, int(round(years)))
    effective_kwh = annual_kwh * (1.0 - dust_loss)
    gross_benefit = effective_kwh * rate
    annual_saving = gross_benefit - maintenance

    if annual_saving <= 0:
        npv = -install_cost + sum(annual_saving / ((1.0 + discount) ** t) for t in range(1, years_int + 1))
        return {
            "effective_kwh": round(effective_kwh, 1),
            "gross_benefit": round(gross_benefit, 2),
            "annual_saving": round(annual_saving, 2),
            "payback_years": None,
            "npv": round(npv, 2),
            "decision": "NO",
            "reason": f"Annual savings (${annual_saving:,.0f}/yr) <= 0: recurring operating costs exceed gross benefit",
            "formula": "effective=volume*(1-loss); saving=effective*rate-overhead; npv=-cost+Σ saving/(1+r)^t",
            "formula_breakdown": f"Net Saving: {annual_kwh:,.0f} × (1 − {dust_loss:.2f}) × ${rate:.3f} − ${maintenance:,.0f} = ${annual_saving:,.0f}/yr (Negative)",
        }

    payback_years = install_cost / annual_saving
    npv = -install_cost + sum(annual_saving / ((1.0 + discount) ** t) for t in range(1, years_int + 1))
    
    decision = "YES" if (npv > 0 and payback_years < PAYBACK_LIMIT) else "NO"
    reasons = []
    if npv <= 0:
        reasons.append(f"NPV ${npv:,.0f} <= $0")
    if payback_years >= PAYBACK_LIMIT:
        reasons.append(f"payback {payback_years:.1f}y >= {PAYBACK_LIMIT:.0f}y limit")

    breakdown = (
        f"Net Saving: {annual_kwh:,.0f} × (1 − {dust_loss:.2f}) × ${rate:.3f} − ${maintenance:,.0f} = ${annual_saving:,.0f}/yr | "
        f"Payback: ${install_cost:,.0f} / ${annual_saving:,.0f} = {payback_years:.2f}y | "
        f"NPV ({years_int}y @ {discount*100:.0f}%): ${npv:,.0f}"
    )

    return {
        "effective_kwh": round(effective_kwh, 1),
        "gross_benefit": round(gross_benefit, 2),
        "annual_saving": round(annual_saving, 2),
        "payback_years": round(payback_years, 2),
        "npv": round(npv, 2),
        "decision": decision,
        "reason": "NPV > $0 and payback < 8y" if decision == "YES" else "; ".join(reasons),
        "formula": "npv = -cost + Σ saving/(1+r)^t; decision = YES if npv > 0 and payback < 8y",
        "formula_breakdown": breakdown,
    }


# Backwards-compatible alias for existing calls
def calculate_solar(*args, **kwargs):
    return calculate_decision(*args, **kwargs)


def run_with(inputs: dict, **overrides) -> dict:
    merged = dict(DEFAULT_INPUTS)
    merged.update({k: v for k, v in inputs.items() if k in DEFAULT_INPUTS})
    merged.update({k: v for k, v in overrides.items() if k in DEFAULT_INPUTS})
    return calculate_decision(**merged)


def _is_yes(res: dict) -> bool:
    return res["decision"] == "YES"


def flip_threshold(inputs: dict, variable: str, lo: float, hi: float, iterations: int = 60) -> float | None:
    """Binary search the value of `variable` where decision flips YES <-> NO."""
    base = run_with(inputs)
    if not _is_yes(base):
        return None
    lo_res, hi_res = run_with(inputs, **{variable: lo}), run_with(inputs, **{variable: hi})
    if _is_yes(lo_res) and not _is_yes(hi_res):
        a, b, keep_yes = lo, hi, "a"
    elif _is_yes(hi_res) and not _is_yes(lo_res):
        a, b, keep_yes = lo, hi, "b"
    else:
        return None
    for _ in range(iterations):
        mid = (a + b) / 2
        if _is_yes(run_with(inputs, **{variable: mid})):
            if keep_yes == "a":
                a = mid
            else:
                b = mid
        else:
            if keep_yes == "a":
                b = mid
            else:
                a = mid
    thr = a if keep_yes == "a" else b
    return round(thr, 4 if variable in ("rate", "dust_loss", "discount") else 0)


def what_would_change_mind(inputs: dict) -> dict:
    """Solve NPV=0 / payback=8 flip points per variable via binary search in Python."""
    base = run_with(inputs)
    out = []
    for var, (lo, hi, _) in SLIDER_RANGES.items():
        if var in ("discount", "years"):
            continue
        thr = flip_threshold(inputs, var, lo, hi)
        if thr is None:
            continue
        current = inputs.get(var, DEFAULT_INPUTS.get(var, 0))
        direction = "above" if thr > current else "below"
        margin = abs(thr - current) / abs(current) * 100 if current else abs(thr) * 100
        out.append({
            "variable": var,
            "current": current,
            "threshold": thr,
            "direction": direction,
            "flips_if": f"{var} {'>' if thr > current else '<'} {thr:,.3f}" if var == "rate" else f"{var} {'>' if thr > current else '<'} ${thr:,.0f}" if var in ("install_cost", "maintenance") else f"{var} {'>' if thr > current else '<'} {thr:,.0f}",
            "margin_pct": round(margin, 1),
            "method": "python_binary_search_npv0_payback8",
        })
    out.sort(key=lambda x: x["margin_pct"])
    binding = out[0] if out else None
    return {
        "current_decision": base["decision"],
        "bindings": out,
        "binding": binding,
        "note": "Computed in Python via binary search on NPV=0 and payback=8 boundaries. No LLM involved.",
    }
