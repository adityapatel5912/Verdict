# VERDICT Nano — Decision Model. Deterministic Python ONLY. No LLM ever computes here.
# Formula (visible in UI):
#   effective_kwh = annual_kwh * (1 - dust_loss)
#   annual_saving = effective_kwh * rate - maintenance
#   payback_years = install_cost / annual_saving
#   npv = -install_cost + sum(annual_saving / (1 + discount)^t, t=1..years)
#   decision = YES if npv > 0 and payback_years < 8 else NO

PAYBACK_LIMIT = 8.0

DEFAULT_INPUTS = {
    "annual_kwh": 37500.0,     # solar yield kWh/yr (assumption: yield, claim: Quote p.2)
    "rate": 0.14,              # $/kWh (assumption: rate — brochure value; actual bills 0.096)
    "install_cost": 38000.0,   # $ (assumption: install_cost, claim: Quote p.2)
    "maintenance": 200.0,      # $/yr (assumption: maintenance — CHALLENGED by Maintenance_Log.csv)
    "discount": 0.05,          # discount rate for NPV
    "years": 25.0,             # panel lifespan
    "dust_loss": 0.0,          # fraction (reality: 15-20% in Balasar)
}

SLIDER_RANGES = {
    "install_cost": (20000, 60000, 500),
    "rate": (0.08, 0.25, 0.001),
    "annual_kwh": (30000, 45000, 250),   # yield 80-120% of 37500
    "dust_loss": (0.0, 0.30, 0.005),
    "maintenance": (0, 3000, 20),
    "discount": (0.0, 0.15, 0.005),
}


def calculate_solar(annual_kwh: float, rate: float, install_cost: float,
                    maintenance: float = 200.0, discount: float = 0.05,
                    years: int = 25, dust_loss: float = 0.0) -> dict:
    """Deterministic, reproducible solar decision. Pure Python, no LLM."""
    years = int(years)
    effective_kwh = annual_kwh * (1 - dust_loss)
    annual_saving = effective_kwh * rate - maintenance
    if annual_saving <= 0:
        return {
            "effective_kwh": round(effective_kwh, 1),
            "annual_saving": round(annual_saving, 2),
            "payback_years": None,
            "npv": round(-install_cost + sum(annual_saving / ((1 + discount) ** t) for t in range(1, years + 1)), 2),
            "decision": "NO",
            "reason": "Annual saving <= 0: maintenance exceeds revenue",
            "formula": "effective=annual_kwh*(1-dust_loss); saving=effective*rate-maintenance",
        }
    payback_years = install_cost / annual_saving
    npv = -install_cost + sum(annual_saving / ((1 + discount) ** t) for t in range(1, years + 1))
    decision = "YES" if (npv > 0 and payback_years < PAYBACK_LIMIT) else "NO"
    reasons = []
    if npv <= 0:
        reasons.append(f"NPV ${npv:,.0f} <= 0")
    if payback_years >= PAYBACK_LIMIT:
        reasons.append(f"payback {payback_years:.1f}y >= {PAYBACK_LIMIT:.0f}y limit")
    return {
        "effective_kwh": round(effective_kwh, 1),
        "annual_saving": round(annual_saving, 2),
        "payback_years": round(payback_years, 2),
        "npv": round(npv, 2),
        "decision": decision,
        "reason": "npv>0 and payback<8y" if decision == "YES" else "; ".join(reasons),
        "formula": "npv=-cost+Σ saving/(1+r)^t; decision=YES if npv>0 and payback<8",
    }


def run_with(inputs: dict, **overrides) -> dict:
    merged = dict(DEFAULT_INPUTS)
    merged.update({k: v for k, v in inputs.items() if k in DEFAULT_INPUTS})
    merged.update({k: v for k, v in overrides.items() if k in DEFAULT_INPUTS})
    return calculate_solar(**merged)


def _is_yes(res: dict) -> bool:
    return res["decision"] == "YES"


def flip_threshold(inputs: dict, variable: str, lo: float, hi: float, iterations: int = 60) -> float | None:
    """Binary search the value of `variable` where decision flips YES->NO (NPV=0 / payback=8 boundary).
    Deterministic Python. Returns the boundary value at the still-YES edge."""
    base = run_with(inputs)
    if not _is_yes(base):
        return None
    lo_res, hi_res = run_with(inputs, **{variable: lo}), run_with(inputs, **{variable: hi})
    if _is_yes(lo_res) and not _is_yes(hi_res):
        a, b, keep_yes = lo, hi, "a"   # threshold = max value still YES
    elif _is_yes(hi_res) and not _is_yes(lo_res):
        a, b, keep_yes = lo, hi, "b"   # threshold = min value still YES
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
    """Solve NPV=0 / payback=8 flip points per variable via binary search. Python only."""
    base = run_with(inputs)
    out = []
    for var, (lo, hi, _) in SLIDER_RANGES.items():
        if var in ("discount",):
            continue
        thr = flip_threshold(inputs, var, lo, hi)
        if thr is None:
            continue
        current = inputs.get(var, DEFAULT_INPUTS[var])
        direction = "above" if thr > current else "below"
        margin = abs(thr - current) / abs(current) * 100 if current else abs(thr) * 100
        out.append({
            "variable": var,
            "current": current,
            "threshold": thr,
            "direction": direction,
            "flips_if": f"{var} {'>' if thr > current else '<'} {thr:,.3f}".replace(",", " ") if var == "rate" else f"{var} {'>' if thr > current else '<'} ${thr:,.0f}" if var in ("install_cost", "maintenance") else f"{var} {'>' if thr > current else '<'} {thr:,.0f}",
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
