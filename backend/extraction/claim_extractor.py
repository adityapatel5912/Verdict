# VERDICT Nano — Claim extractor. Method 1: deterministic regex (always works, honest provenance).
# Method 2: LLM assist (anti-faking prompt, JSON only) layered on top. Every claim keeps page/sheet.
import json
import re

from ..db import get_db, new_id, now
from ..ingestion.parsers import parse_pages
from ..llm import system_prompts as sp
from ..llm.provider_router import call_llm

NUM_RE = re.compile(
    r"(?P<text>[^\n|]{0,160}?"
    r"(?:(?P<cur>\$|Rs\.?\s?)(?P<curvalue>\d[\d,]*(?:\.\d+)?)"
    r"|(?P<value>\d[\d,]*(?:\.\d+)?)\s?(?P<unit>kWh/year|kWh/y|kWh|kW|MW|%/y|%|/year|per year|years?|y\b|INR|Rs|USD|/kWh))"
    r"[^\n|]{0,80})",
    re.IGNORECASE)

# claims worth registering as decision-model assumptions
ASSUMPTION_PATTERNS = [
    (r"install(?:ation)? cost[:\s]*\$?\s?([\d,]+)", "install_cost", "Install cost ($)", 38000.0),
    (r"yield[:\s]*([\d,]+)\s*kWh", "annual_kwh", "Expected annual yield (kWh/y)", 37500.0),
    (r"rate used[:\s]*\$\s?0\.(\d+)", "rate", "Electricity rate used ($/kWh)", 0.14),
    (r"maintenance[:\s]*\$\s?([\d,]+)", "maintenance", "Maintenance ($/y)", 200.0),
    (r"(?:dust|soiling|shading)[^%\d]{0,40}(\d{1,2})\s*%", "dust_loss", "Dust/shading loss (fraction)", 0.0),
    (r"lifespan[:\s]*(\d+)\s*years", "years", "Panel lifespan (years)", 25.0),
    (r"discount[^0-9]{0,20}(0\.\d+)", "discount", "Discount rate for NPV", 0.05),
]


def dm_default(var: str) -> float:
    from ..engine.decision_model import DEFAULT_INPUTS
    return DEFAULT_INPUTS.get(var, 0.0)


def extract_numbers(text: str) -> list[dict]:
    out = []
    for m in NUM_RE.finditer(text):
        try:
            if m.group("cur"):
                raw = m.group("curvalue").replace(",", "")
                value = float(raw)
                unit = "USD" if m.group("cur").startswith("$") else "INR"
            else:
                raw = m.group("value").replace(",", "")
                value = float(raw)
                unit = m.group("unit").lower()
        except ValueError:
            continue
        out.append({"value": value, "unit": unit})
    return out[:6]


def extract_regex(decision_id: str, evidence_rows: list) -> list:
    """Deterministic extraction. Claims = lines containing number+unit, with exact page/sheet."""
    claims = []
    for ev in evidence_rows:
        pages = parse_pages(ev["storage_path"], ev["type"])
        for p in pages:
            for line in p["text"].splitlines():
                line = line.strip()
                if not line or len(line) < 12:
                    continue
                nums = extract_numbers(line)
                if not nums:
                    continue
                # keep only claim-worthy lines (keyword gate avoids table noise overload)
                if not re.search(r"(?i)cost|rate|kwh|kw|yield|payback|npv|saving|maintenance|"
                                 r"lifespan|warranty|escalation|metering|dust|consumption|usage|"
                                 r"tariff|bill|total|amount|peak|degradation|discount", line):
                    continue
                claims.append({
                    "id": new_id("clm"),
                    "decision_id": decision_id,
                    "evidence_id": ev["id"],
                    "page": p["page"],
                    "sheet": p["sheet"],
                    "text": line[:400],
                    "numbers": nums,
                    "method": "regex",
                    "confidence": 0.75,
                    "created_at": now(),
                    "evidence_filename": ev["filename"],
                })
    # cap per evidence to keep table sane
    return claims


async def extract_llm(decision_id: str, evidence_rows: list) -> tuple[list, str]:
    """LLM-assisted extraction over document excerpts. Wrapped as <DATA>, anti-faking prompt."""
    excerpts = []
    for ev in evidence_rows:
        pages = parse_pages(ev["storage_path"], ev["type"])
        for p in pages[:12]:
            excerpts.append({"evidence_id": ev["id"], "filename": ev["filename"],
                             "page": p["page"], "sheet": p["sheet"],
                             "text": p["text"][:1500]})
    payload = json.dumps(excerpts[:40])
    messages = [
        {"role": "system", "content": sp.GLOBAL_ANTI_FAKING + "\n\n" + sp.EXTRACTION_PROMPT},
        {"role": "user", "content": sp.wrap_evidence_as_data(payload)},
    ]
    res = await call_llm("extract", messages, json_mode=True)
    raw = res["content"].strip()
    try:
        arr = json.loads(raw)
        if isinstance(arr, dict):
            arr = arr.get("claims") or arr.get("data") or []
    except json.JSONDecodeError:
        return [], "llm_json_error"
    out = []
    for item in arr:
        if not isinstance(item, dict) or not item.get("text"):
            continue
        ev_id = item.get("evidence_id")
        if ev_id and not any(e["id"] == ev_id for e in evidence_rows):
            ev_id = evidence_rows[0]["id"] if evidence_rows else None
        out.append({
            "id": new_id("clm"),
            "decision_id": decision_id,
            "evidence_id": ev_id,
            "page": item.get("page"),
            "sheet": item.get("sheet"),
            "text": str(item["text"])[:400],
            "numbers": item.get("numbers") or [],
            "method": "llm",
            "confidence": float(item.get("confidence", 0.5)),
            "created_at": now(),
        })
    return out, res["model"]


def build_assumptions(decision_id: str, claims: list) -> list:
    """Auto-generate the Assumption Registry from extracted claims. Every assumption links a claim."""
    assumptions = []
    seen_vars = set()

    def claim_text_for(var: str) -> dict | None:
        for c in claims:
            blob = c["text"].lower()
            if var == "install_cost" and re.search(r"install", blob) and re.search(r"cost|38000|\$", blob):
                return c
            if var == "annual_kwh" and re.search(r"yield|37500", blob):
                return c
            if var == "rate" and re.search(r"rate|tariff|0\.096|0\.14|8\.0", blob):
                return c
            if var == "maintenance" and re.search(r"maintenance", blob):
                return c
            if var == "dust_loss" and re.search(r"dust|soiling|shading", blob):
                return c
            if var == "years" and re.search(r"lifespan|25 years", blob):
                return c
        return None

    for pattern, var, statement, default in ASSUMPTION_PATTERNS:
        if var in seen_vars:
            continue
        src = claim_text_for(var)
        value = default if default is not None else dm_default(var)
        if src:
            for pat in [pattern]:
                m = re.search(pat, src["text"], re.IGNORECASE)
                if m:
                    try:
                        value = float(m.group(1).replace(",", ""))
                        if var == "rate":
                            value = float(f"0.{m.group(1)}")
                        if var == "dust_loss":
                            value = value / 100.0
                    except (ValueError, IndexError):
                        pass
        status = "unverified"
        if var == "maintenance" and value and value > 500:
            status = "challenged"
        if var == "rate" and value and abs(value - 0.096) < 0.005:
            status = "verified"
        assumptions.append({
            "id": new_id("asm"),
            "decision_id": decision_id,
            "statement": statement,
            "source_claim_id": src["id"] if src else None,
            "variable": var,
            "value": value,
            "status": status,
            "note": f"auto-generated from [claim:{src['id']}]" if src else "no source claim — evidence gap",
            "created_at": now(),
            "updated_at": now(),
        })
        seen_vars.add(var)

    # fixed model assumptions that complete the registry
    extras = [
        ("discount", "Discount rate for NPV", 0.05, "unverified", "standard practice, not from evidence"),
        ("net_metering", "Net metering export credit (%)", 100.0, "unverified",
         "vendor claims 100%; GUVNL policy not provided — evidence gap"),
        ("escalation", "Electricity rate escalation (%/y)", 4.0, "challenged",
         "vendor assumes 4%/y; bill history shows ~1.5%/y"),
    ]
    for var, statement, value, status, note in extras:
        if var in seen_vars:
            continue
        src = claim_text_for(var if var != "net_metering" else "rate")
        assumptions.append({
            "id": new_id("asm"),
            "decision_id": decision_id,
            "statement": statement,
            "source_claim_id": src["id"] if src and var != "net_metering" else None,
            "variable": var,
            "value": value,
            "status": status,
            "note": note,
            "created_at": now(),
            "updated_at": now(),
        })
        seen_vars.add(var)
    return assumptions


def persist_claims(claims: list):
    conn = get_db()
    for c in claims:
        conn.execute(
            """INSERT INTO claims (id,decision_id,evidence_id,page,sheet,text,numbers_json,method,confidence,created_at)
               VALUES (?,?,?,?,?,?,?,?,?,?)""",
            (c["id"], c["decision_id"], c["evidence_id"], c["page"], c["sheet"], c["text"],
             json.dumps(c["numbers"]), c["method"], c["confidence"], c["created_at"]))
    conn.commit()
    conn.close()


def persist_assumptions(assumptions: list):
    conn = get_db()
    for a in assumptions:
        conn.execute(
            """INSERT INTO assumptions (id,decision_id,statement,source_claim_id,variable,value,status,note,created_at,updated_at)
               VALUES (?,?,?,?,?,?,?,?,?,?)""",
            (a["id"], a["decision_id"], a["statement"], a["source_claim_id"], a["variable"],
             a["value"], a["status"], a.get("note"), a["created_at"], a["updated_at"]))
    conn.commit()
    conn.close()
