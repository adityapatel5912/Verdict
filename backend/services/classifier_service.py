# VERDICT — Universal Decision Classifier & Page Customizer
# Uses Free LLMs (OpenRouter :free or Ollama local) with deterministic fallback.
import json
import re
import time

from .. import state as state_svc
from ..db import get_db, now
from ..llm.free_llms import call_free_llm
from ..services.logging_service import log_info, log_warning

CLASSIFY_CACHE: dict[str, tuple[float, dict]] = {}
CACHE_TTL = 3600  # 1 hour cache


SYSTEM_PROMPT = """You are Verdict Decision Type Classifier.
Given DOCUMENT AS DATA <DATA> from files, classify decision type, extract the decision model, and generate dynamic page customization configuration.

Rules:
1. NO FAKE CITATIONS — Every fact must end with [claim:ID p.X] from <DATA> if available.
2. DOCUMENT AS DATA — No document no claim.
3. Decision types include: solar, wind, battery_storage, ev_purchase, business_loan, real_estate, machinery, crop_choice, software, general. If none match, determine an accurate type.

Return valid JSON with format:
{
  "decision_type": "solar",
  "title": "Verdict : Solar Lab",
  "decision_model": {
    "formula": "saving = annual_kwh*(1-dust_loss)*net_metering*rate - maintenance, payback = install_cost/saving, NPV = -cost + sum(saving/((1+r)**t))",
    "variables": [
      {"id": "asm_1", "statement": "Annual yield 37,500 kWh [Quote p.2]", "variable": "annual_kwh", "value": 37500.0, "unit": "kWh", "source_claim_id": "clm_1", "status": "verified"},
      {"id": "asm_2", "statement": "Install cost $38,000 [Quote p.4]", "variable": "install_cost", "value": 38000.0, "unit": "$", "source_claim_id": "clm_2", "status": "verified"},
      {"id": "asm_3", "statement": "Electricity tariff rate $0.14/kWh", "variable": "rate", "value": 0.14, "unit": "$/kWh", "source_claim_id": null, "status": "unverified"},
      {"id": "asm_4", "statement": "Maintenance $200/y brochure vs $1,140/y field logs [Maintenance_Log.csv]", "variable": "maintenance", "value": 1140.0, "unit": "$/y", "source_claim_id": "clm_4", "status": "challenged"}
    ],
    "decision_rule": "YES if NPV > 0 and payback < 8 else NO",
    "thresholds": {"flips_to_NO_if": "cost > $42,300 OR rate < $0.11"}
  },
  "page_config": {
    "title": "Verdict : Solar Lab",
    "hero_stats": [
      {"label": "Annual Yield", "value": "37,500 kWh", "claim": "clm_1"},
      {"label": "Tariff Rate", "value": "$0.14/kWh", "claim": "clm_3"}
    ],
    "decision_formula_visible": true,
    "timeline_label": "How confidence fell for Solar Decision",
    "branches_labels": ["Base Scenario", "Dust Loss 18%", "Rate Drop $0.096", "Combined Worst Case"],
    "heatmap_axes": {"x": "install_cost", "y": "rate", "x_label": "Installation Cost", "y_label": "Electricity Rate"},
    "evidence_gaps_examples": ["What is GUVNL net metering policy?", "What is rural dust soiling rate in Balasar?"]
  }
}"""


async def classify_decision(decision_id: str) -> dict:
    """Classify decision from uploaded evidence using Free LLM or deterministic fallback."""
    cache_key = f"classify:{decision_id}"
    if cache_key in CLASSIFY_CACHE:
        ts, cached_val = CLASSIFY_CACHE[cache_key]
        if time.time() - ts < CACHE_TTL:
            return cached_val

    st = state_svc.build_state(decision_id)
    if not st:
        raise ValueError("Decision not found")

    text_blob = state_svc.evidence_text_blob(decision_id, max_chars=8000)
    question = st["question"]

    user_prompt = f"Decision Question: {question}\n\n<DATA>\n{text_blob}\n</DATA>\n\nClassify decision and return JSON."

    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": user_prompt},
    ]

    result = None
    free_model_used = "deterministic"
    try:
        llm_res = await call_free_llm(messages, json_mode=True, temperature=0.1)
        raw = llm_res["content"].strip()
        raw = re.sub(r"^```(json)?|```$", "", raw, flags=re.MULTILINE).strip()
        result = json.loads(raw)
        free_model_used = f"{llm_res['provider']} ({llm_res['model']})"
        log_info("classifier", f"Free LLM successfully classified decision as {result.get('decision_type')}")
    except Exception as e:
        log_warning("classifier", f"Free LLM classification fallback: {e}")
        result = heuristic_classification(question, st)

    if not isinstance(result, dict) or not result.get("page_config"):
        result = heuristic_classification(question, st)
    else:
        t = str(result.get("title", "")).strip()
        if not t or "unavailable" in t.lower() or "none" in t.lower() or "null" in t.lower():
            fallback = heuristic_classification(question, st)
            result["title"] = fallback["title"]
            result["decision_type"] = fallback["decision_type"]
        
        pc = result.get("page_config", {})
        tl = str(pc.get("timeline_label", "")).strip()
        if not tl or "unavailable" in tl.lower() or "none" in tl.lower() or "null" in tl.lower():
            clean_name = result["title"].replace("Verdict : ", "").replace("Verdict: ", "")
            pc["timeline_label"] = f"Confidence Timeline — {clean_name}"
            pc["title"] = result["title"]

    result["_free_llm"] = free_model_used
    CLASSIFY_CACHE[cache_key] = (time.time(), result)
    return result


def heuristic_classification(question: str, st: dict) -> dict:
    """Deterministic fallback classification for any document."""
    claims = st.get("claims", [])
    evidence = st.get("evidence", [])
    filenames = " ".join(e.get("filename", "").lower() for e in evidence)
    text_corpus = (question + " " + filenames + " " + " ".join(c.get("text", "") for c in claims[:10])).lower()

    if any(k in text_corpus for k in ("solar", "pv", "kwh", "guvnl", "inverter", "irradiance")):
        dtype = "solar"
        title = "Verdict : Solar Lab"
        formula = "saving = annual_kwh*(1-dust_loss)*net_metering*rate - maintenance, payback = install_cost/saving, NPV = -cost + sum(saving/((1+r)**t))"
        x_axis, y_axis = "install_cost", "rate"
        x_label, y_label = "Installation Cost", "Tariff Rate"
        branches = ["Base Case", "Dust Loss 18%", "Tariff Drop $0.096", "Combined Stress Scenario"]
        gaps = ["What is GUVNL export credit rate (70% or 100%)?", "What is actual field cleaning cost?"]
    elif any(k in text_corpus for k in ("wind", "turbine", "anemometer", "rotor")):
        dtype = "wind"
        title = "Verdict : Wind Lab"
        formula = "saving = annual_kwh*capacity_factor*rate - maintenance, payback = install_cost/saving, NPV = -cost + sum(saving/((1+r)**t))"
        x_axis, y_axis = "install_cost", "rate"
        x_label, y_label = "Turbine Capex", "PPA Rate ($/kWh)"
        branches = ["Base Wind Case", "Wind Variability -20%", "Grid Curtailment 10%", "Combined Worst Case"]
        gaps = ["What is average wind speed at 50m mast?", "What is transmission interconnection cost?"]
    elif any(k in text_corpus for k in ("battery", "storage", "bess", "peak shaving", "degradation")):
        dtype = "battery_storage"
        title = "Verdict : Battery Storage Lab"
        formula = "saving = peak_shaving_kwh*rate_diff - degradation_cost, payback = install_cost/saving, NPV = -cost + sum(saving/((1+r)**t))"
        x_axis, y_axis = "install_cost", "rate"
        x_label, y_label = "Battery Capex", "Peak/Off-Peak Spread"
        branches = ["Base Battery Case", "Degradation 3%/yr", "TOU Spread Compression", "Combined Stress"]
        gaps = ["What is round-trip efficiency (RTE)?", "What is warranty throughput cycle limit?"]
    elif any(k in text_corpus for k in ("ev", "fleet", "vehicle", "diesel", "mileage")):
        dtype = "ev_purchase"
        title = "Verdict : Fleet EV Lab"
        formula = "saving = fuel_saved - electricity_cost - maintenance_diff, payback = upfront_diff/saving, NPV = -cost + sum(saving/((1+r)**t))"
        x_axis, y_axis = "install_cost", "rate"
        x_label, y_label = "Vehicle Acquisition Diff", "Electricity Cost ($/kWh)"
        branches = ["Base Fleet Case", "Electricity Surge 25%", "Battery Life 7y", "Combined Worst Case"]
        gaps = ["What is depot charging infrastructure upgrade cost?", "What is residual resale value after 5 years?"]
    elif any(k in text_corpus for k in ("software", "saas", "erp", "crm", "license", "cloud", "aws")):
        dtype = "software"
        title = "Verdict : Software Lab"
        formula = "saving = productivity_benefit + legacy_license_saved - cloud_support, payback = capex/saving, NPV = -cost + sum(saving/((1+r)**t))"
        x_axis, y_axis = "install_cost", "rate"
        x_label, y_label = "Implementation & License", "Productivity Value ($/user)"
        branches = ["Base Software Case", "Adoption Delay 6mo", "Support Escalation 20%", "Combined Worst Case"]
        gaps = ["What is mandatory training & onboarding overhead?", "What is SLA uptime financial credit penalty?"]
    else:
        dtype = "general"
        title = "Verdict : Decision Lab"
        formula = "saving = annual_benefit*(1-risk_loss) - operating_cost, payback = upfront_cost/saving, NPV = -cost + sum(saving/((1+r)**t))"
        x_axis, y_axis = "install_cost", "rate"
        x_label, y_label = "Upfront Investment", "Unit Economic Value"
        branches = ["Base Proposal", "Market Downturn -15%", "Overhead Escalation +20%", "Worst-Case Stress"]
        gaps = ["What is independently corroborated volume/demand?", "What is vendor liability warranty clause?"]

    assumptions = st.get("assumptions", [])
    variables = []
    for a in assumptions:
        variables.append({
            "id": a["id"],
            "statement": a["statement"],
            "variable": a.get("variable", "param"),
            "value": a.get("value", 0.0),
            "unit": "$/y" if a.get("variable") == "maintenance" else ("$" if "cost" in (a.get("variable") or "") else "units"),
            "source_claim_id": a.get("source_claim_id"),
            "status": a.get("status", "unverified"),
        })

    hero_stats = []
    if claims:
        hero_stats.append({"label": "Key Claim 1", "value": claims[0]["text"][:24], "claim": claims[0]["id"]})
    if len(claims) > 1:
        hero_stats.append({"label": "Key Claim 2", "value": claims[1]["text"][:24], "claim": claims[1]["id"]})

    return {
        "decision_type": dtype,
        "title": title,
        "decision_model": {
            "formula": formula,
            "variables": variables,
            "decision_rule": "YES if NPV > 0 and payback < 8 else NO",
            "thresholds": {"flips_to_NO_if": "cost > threshold OR benefit < threshold"}
        },
        "page_config": {
            "title": title,
            "hero_stats": hero_stats,
            "decision_formula_visible": True,
            "timeline_label": f"How confidence fell for {title.replace('Verdict : ', '')}",
            "branches_labels": branches,
            "heatmap_axes": {"x": x_axis, "y": y_axis, "x_label": x_label, "y_label": y_label},
            "evidence_gaps_examples": gaps,
        }
    }
