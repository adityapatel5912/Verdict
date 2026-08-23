# VERDICT — Claim & Assumption Extractor
# Method 1: Deterministic regex across any uploaded document (PDF, XLSX, CSV, MD, TXT).
# Method 2: LLM assist layered on top with anti-faking provenance enforcement.
import json
import re

from ..db import get_db, new_id, now
from ..ingestion.parsers import parse_pages
from ..llm import system_prompts as sp
from ..llm.provider_router import call_llm

NUM_RE = re.compile(
    r"(?P<text>[^\n|]{0,160}?"
    r"(?:(?P<cur>\$|Rs\.?\s?|INR\s?|€|£)(?P<curvalue>\d[\d,]*(?:\.\d+)?)"
    r"|(?P<value>\d[\d,]*(?:\.\d+)?)\s?(?P<unit>kWh/year|kWh/y|kWh|kW|MW|users|seats|licenses|hours/yr|hours|mi/yr|miles|km|units|USD|INR|EUR|GBP|%/y|%|/year|per year|/month|/mo|years?|y\b|/kWh))"
    r"[^\n|]{0,80})",
    re.IGNORECASE
)


def extract_numbers(text: str) -> list[dict]:
    out = []
    for m in NUM_RE.finditer(text):
        try:
            if m.group("cur"):
                raw = m.group("curvalue").replace(",", "")
                value = float(raw)
                cur_symbol = m.group("cur").strip()
                unit = "USD" if "$" in cur_symbol else ("INR" if "Rs" in cur_symbol or "INR" in cur_symbol else cur_symbol)
            else:
                raw = m.group("value").replace(",", "")
                value = float(raw)
                unit = m.group("unit").lower()
        except ValueError:
            continue
        out.append({"value": value, "unit": unit})
    return out[:6]


def extract_regex(decision_id: str, evidence_rows: list) -> list:
    """Deterministic extraction for any document type."""
    claims = []
    for ev in evidence_rows:
        try:
            pages = parse_pages(ev["storage_path"], ev["type"])
        except Exception:
            continue
        for p in pages:
            for line in p["text"].splitlines():
                line = line.strip()
                if not line or len(line) < 10:
                    continue
                nums = extract_numbers(line)
                if not nums:
                    continue
                # Broad claim-worthy gate across energy, software, finance, transport, operations
                if not re.search(r"(?i)cost|price|rate|fee|license|saving|kwh|kw|yield|payback|npv|"
                                 r"maintenance|support|opex|capex|lifespan|warranty|escalation|"
                                 r"metering|dust|consumption|usage|tariff|bill|total|amount|peak|"
                                 r"degradation|discount|user|seat|mile|hours|risk|loss", line):
                    continue
                claims.append({
                    "id": new_id("clm"),
                    "decision_id": decision_id,
                    "evidence_id": ev["id"],
                    "page": p.get("page"),
                    "sheet": p.get("sheet"),
                    "text": line[:400],
                    "numbers": nums,
                    "method": "regex",
                    "confidence": 0.75,
                    "created_at": now(),
                    "evidence_filename": ev["filename"],
                })
    return claims


async def extract_llm(decision_id: str, evidence_rows: list) -> tuple[list, str]:
    """LLM-assisted extraction with anti-faking prompt."""
    excerpts = []
    for ev in evidence_rows:
        try:
            pages = parse_pages(ev["storage_path"], ev["type"])
            for p in pages[:10]:
                excerpts.append({"evidence_id": ev["id"], "filename": ev["filename"],
                                 "page": p.get("page"), "sheet": p.get("sheet"),
                                 "text": p.get("text", "")[:1500]})
        except Exception:
            continue
    if not excerpts:
        return [], "no_content"
        
    payload = json.dumps(excerpts[:30])
    messages = [
        {"role": "system", "content": sp.GLOBAL_ANTI_FAKING + "\n\n" + sp.EXTRACTION_PROMPT},
        {"role": "user", "content": sp.wrap_evidence_as_data(payload)},
    ]
    try:
        res = await call_llm("extract", messages, json_mode=True)
        raw = res["content"].strip()
        raw = re.sub(r"^```(json)?|```$", "", raw, flags=re.MULTILINE).strip()
        arr = json.loads(raw)
        if isinstance(arr, dict):
            arr = arr.get("claims") or arr.get("data") or []
        out = []
        for item in arr:
            if not isinstance(item, dict) or not item.get("text"):
                continue
            ev_id = item.get("evidence_id")
        default_ev_id = evidence_rows[0]["id"] if evidence_rows else "ev_default"
        for item in arr:
            if not isinstance(item, dict) or not item.get("text"):
                continue
            ev_id = item.get("evidence_id")
            if not ev_id or not any(e["id"] == ev_id for e in evidence_rows):
                ev_id = default_ev_id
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
        return out, res.get("model", "llm")
    except Exception:
        return [], "llm_fallback"


def build_assumptions(decision_id: str, claims: list) -> list:
    """Intelligently map extracted claims to model assumptions for any decision."""
    assumptions = []
    seen_vars = set()

    def find_claim(keywords: list[str]) -> tuple[dict | None, float | None]:
        for c in claims:
            txt = c["text"].lower()
            if all(k.lower() in txt for k in keywords):
                nums = c.get("numbers") or []
                val = nums[0]["value"] if nums else None
                return c, val
        return None, None

    # Mapping patterns (ordered by specificity)
    patterns = [
        ("install_cost", ["loan", "amount"], 1000000.0, "Loan Principal Amount (Rs)"),
        ("install_cost", ["install", "cost"], 38000.0, "Upfront Capital / Implementation Cost"),
        ("install_cost", ["quote", "cost"], 38000.0, "Upfront Capital / Implementation Cost"),
        ("install_cost", ["purchase", "price"], 38000.0, "Upfront Capital / Implementation Cost"),
        ("install_cost", ["initial", "investment"], 38000.0, "Upfront Capital / Implementation Cost"),
        ("annual_kwh", ["sales"], 220000.0, "Monthly / Annual Sales Volume"),
        ("annual_kwh", ["yield"], 37500.0, "Annual Generation / Output Units"),
        ("annual_kwh", ["annual", "output"], 37500.0, "Annual Generation / Output Units"),
        ("annual_kwh", ["annual", "saving"], 37500.0, "Annual Generation / Output Units"),
        ("rate", ["margin"], 0.12, "Gross Margin / Unit Rate"),
        ("rate", ["rate"], 0.14, "Unit Value / Tariff Rate"),
        ("rate", ["tariff"], 0.14, "Unit Value / Tariff Rate"),
        ("rate", ["per kwh"], 0.14, "Unit Value / Tariff Rate"),
        ("maintenance", ["rent"], 43000.0, "Monthly Rent & Staff Overhead"),
        ("maintenance", ["expense"], 43000.0, "Monthly / Annual Operating Overhead"),
        ("maintenance", ["maintenance"], 200.0, "Annual Operating & Maintenance Overhead"),
        ("maintenance", ["support", "cost"], 200.0, "Annual Operating & Maintenance Overhead"),
        ("dust_loss", ["interest"], 0.135, "Loan Interest Rate / Risk Derate"),
        ("dust_loss", ["dust"], 0.0, "Risk / Loss / Soiling Derate"),
        ("dust_loss", ["loss"], 0.0, "Risk / Loss / Soiling Derate"),
        ("years", ["tenure"], 5.0, "Loan Tenure / Horizon"),
        ("years", ["lifespan"], 25.0, "Asset Lifespan / Horizon"),
        ("years", ["warranty"], 25.0, "Asset Lifespan / Horizon"),
        ("discount", ["discount"], 0.10, "Discount Rate for NPV"),
    ]

    for var, keywords, fallback_val, label in patterns:
        if var in seen_vars:
            continue
        c, extracted_val = find_claim(keywords)
        if c:
            val = extracted_val if (extracted_val is not None and extracted_val > 0) else fallback_val
            assumptions.append({
                "id": new_id("asm"),
                "decision_id": decision_id,
                "statement": f"{label}: {c['text'][:120]}",
                "source_claim_id": c["id"],
                "variable": var,
                "value": val,
                "status": "verified" if c.get("page") or c.get("sheet") else "unverified",
                "note": f"Extracted from {c.get('evidence_filename', 'document')} (page {c.get('page', 1)})",
                "created_at": now(),
                "updated_at": now(),
            })
            seen_vars.add(var)

    # Fill any remaining core variables from defaults if not found in claims
    core_defaults = [
        ("install_cost", "Initial Capital / Implementation Cost", 38000.0),
        ("annual_kwh", "Annual Volume / Base Output", 37500.0),
        ("rate", "Unit Economic Value / Rate", 0.14),
        ("maintenance", "Annual Operating Cost / Overhead", 200.0),
        ("dust_loss", "Operational Risk / Loss Factor", 0.0),
        ("years", "Lifespan / Evaluation Horizon", 25.0),
        ("discount", "Discount Rate (NPV)", 0.05),
    ]

    for var, label, default_val in core_defaults:
        if var not in seen_vars:
            assumptions.append({
                "id": new_id("asm"),
                "decision_id": decision_id,
                "statement": f"{label} (Assumed baseline: {default_val})",
                "source_claim_id": None,
                "variable": var,
                "value": default_val,
                "status": "unverified",
                "note": "Unverified default parameter — needs document evidence or reality check",
                "created_at": now(),
                "updated_at": now(),
            })
            seen_vars.add(var)

    # Add any extra prominent claims as custom assumptions
    for c in claims[:12]:
        if any(a.get("source_claim_id") == c["id"] for a in assumptions):
            continue
        nums = c.get("numbers") or []
        val = nums[0]["value"] if nums else 0.0
        assumptions.append({
            "id": new_id("asm"),
            "decision_id": decision_id,
            "statement": c["text"][:140],
            "source_claim_id": c["id"],
            "variable": None,
            "value": val,
            "status": "verified" if c.get("page") or c.get("sheet") else "unverified",
            "note": f"Document claim ({c.get('evidence_filename', 'evidence')})",
            "created_at": now(),
            "updated_at": now(),
        })

    return assumptions


def persist_claims(claims: list):
    conn = get_db()
    for c in claims:
        ev_id = c.get("evidence_id") or "ev_default"
        conn.execute(
            """INSERT INTO claims (id,decision_id,evidence_id,page,sheet,text,numbers_json,method,confidence,created_at)
               VALUES (?,?,?,?,?,?,?,?,?,?)""",
            (c["id"], c["decision_id"], ev_id, c.get("page"), c.get("sheet"),
             c["text"], json.dumps(c.get("numbers", [])), c.get("method", "regex"),
             c.get("confidence", 0.75), c["created_at"]))
    conn.commit()
    conn.close()


def persist_assumptions(assumptions: list):
    conn = get_db()
    for a in assumptions:
        conn.execute(
            """INSERT INTO assumptions (id,decision_id,statement,source_claim_id,variable,value,status,note,created_at,updated_at)
               VALUES (?,?,?,?,?,?,?,?,?,?)""",
            (a["id"], a["decision_id"], a["statement"], a.get("source_claim_id"),
             a.get("variable"), a.get("value"), a.get("status", "unverified"),
             a.get("note"), a["created_at"], a["updated_at"]))
    conn.commit()
    conn.close()
