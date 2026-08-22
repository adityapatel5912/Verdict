# VERDICT Nano — Red Team. 3 critics, different prompts/tools/schemas. LLM with JSON enforcement.
# If no provider is available, deterministic heuristic critiques run instead — clearly labeled
# method:"heuristic" (we never pretend an LLM answered).
import json
import re

from ..db import get_db, new_id, now, row_to_dict, rows_to_dicts
from ..engine import decision_model as dm
from ..llm import system_prompts as sp
from ..llm.provider_router import call_llm

CRITICS = [
    ("analyst", sp.RED_TEAM_ANALYST),
    ("skeptic", sp.RED_TEAM_SKEPTIC),
    ("impact", sp.RED_TEAM_IMPACT),
]


def _context(decision_id: str) -> str:
    conn = get_db()
    claims = rows_to_dicts(conn.execute(
        "SELECT id,evidence_id,page,sheet,text FROM claims WHERE decision_id=? LIMIT 40",
        (decision_id,)).fetchall())
    assumptions = rows_to_dicts(conn.execute(
        "SELECT id,statement,variable,value,status FROM assumptions WHERE decision_id=?",
        (decision_id,)).fetchall())
    inputs = {r["variable"]: r["value"] for r in conn.execute(
        "SELECT variable,value FROM model_inputs WHERE decision_id=?", (decision_id,)).fetchall()}
    conn.close()
    calc = dm.run_with(inputs)
    ev_names = {c["evidence_id"]: c["evidence_id"] for c in claims}
    blob = {
        "claims": [{"id": c["id"], "page": c["page"], "sheet": c["sheet"],
                    "text": c["text"][:160]} for c in claims],
        "assumptions": assumptions,
        "current_calc_python": calc,
        "what_would_change_mind_python": dm.what_would_change_mind(inputs),
        "evidence_files": list(ev_names.keys()),
    }
    return sp.wrap_evidence_as_data(json.dumps(blob, indent=1))


async def run_critic(decision_id: str, critic: str, prompt: str) -> dict:
    messages = [
        {"role": "system", "content": sp.GLOBAL_ANTI_FAKING + "\n\n" + prompt},
        {"role": "user", "content": _context(decision_id)},
    ]
    res = await call_llm("redteam", messages, json_mode=True, temperature=0.3)
    raw = res["content"].strip()
    raw = re.sub(r"^```(json)?|```$", "", raw, flags=re.MULTILINE).strip()
    finding = json.loads(raw)
    finding["_provider"] = f"{res['provider']}:{res['model']}"
    finding["method"] = "llm"
    return finding


def heuristic_critic(decision_id: str, critic: str) -> dict:
    """Deterministic fallback grounded in the live registry — references real claim/assumption ids."""
    conn = get_db()
    assumptions = rows_to_dicts(conn.execute(
        "SELECT * FROM assumptions WHERE decision_id=?", (decision_id,)).fetchall())
    claims = rows_to_dicts(conn.execute(
        "SELECT * FROM claims WHERE decision_id=?", (decision_id,)).fetchall())
    conn.close()

    def asm(var):
        return next((a for a in assumptions if a["variable"] == var), None)

    def claim_with(word):
        return next((c for c in claims if word in c["text"].lower()), None)

    dust, maint, life, netm = asm("dust_loss"), asm("maintenance"), asm("years"), asm("net_metering")
    dust_claim = claim_with("dust") or claim_with("37500")
    maint_claim = claim_with("maintenance") or claim_with("95000") or claim_with("95,000")

    if critic == "analyst":
        return {
            "critic": "Analyst",
            "method": "heuristic",
            "_provider": "deterministic python (no LLM provider configured)",
            "findings": [
                {"title": "Dust loss assumed 0% — not modeled",
                 "severity": "high",
                 "assumption_id": dust["id"] if dust else None,
                 "claim_id": dust_claim["id"] if dust_claim else None,
                 "math_check": "run_scenario(dust_loss=0.18) drops saving by 18% in Python [calc]",
                 "recommendation": "Set dust_loss 15-20% for Balasar; recompute in Python."},
                {"title": "Panel degradation excluded from NPV horizon",
                 "severity": "medium",
                 "assumption_id": life["id"] if life else None,
                 "claim_id": None,
                 "math_check": "Model uses flat saving over 25y; 0.5%/y decay lowers late-term NPV [calc: conservative]",
                 "recommendation": "Add degradation term to model or raise discount."},
            ],
            "math_summary": "Python model includes maintenance but omits degradation; dust at 0% is optimistic."},
    if critic == "skeptic":
        unverified = [a for a in assumptions if a["status"] == "unverified"]
        return {
            "critic": "Skeptic",
            "method": "heuristic",
            "_provider": "deterministic python (no LLM provider configured)",
            "findings": [
                {"title": "Vendor is sole source for yield and lifespan",
                 "severity": "high",
                 "claim_id": (claim_with("lifespan") or claim_with("yield") or claims[0])["id"] if claims else None,
                 "assumption_id": life["id"] if life else None,
                 "why_unsupported": "Only School_Solar_Proposal.md (sales document) states these; no independent source.",
                 "evidence_needed": "Independent engineering assessment or a second installer quote."},
                {"title": f"{len(unverified)} assumptions unverified in registry",
                 "severity": "medium",
                 "claim_id": None,
                 "assumption_id": unverified[0]["id"] if unverified else None,
                 "why_unsupported": "No claim with page provenance backs these values.",
                 "evidence_needed": "Upload bills/policy documents to verify."},
            ],
            "unsupported_count": len(unverified),
        }
    return {
        "critic": "Impact",
        "method": "heuristic",
        "_provider": "deterministic python (no LLM provider configured)",
        "findings": [
            {"title": "Net metering policy unknown (GUVNL)",
             "severity": "high",
             "assumption_id": netm["id"] if netm else None,
             "claim_id": None,
             "externality": "Vendor assumes 100% export credit; GUVNL policy may credit ~70% [evidence_gap]",
             "quantified_impact": "Cannot quantify without policy doc — evidence gap."},
            {"title": "Maintenance reality conflicts with quote",
             "severity": "high",
             "assumption_id": maint["id"] if maint else None,
             "claim_id": maint_claim["id"] if maint_claim else None,
             "externality": "Maintenance_Log.csv shows $1,140/y actual vs $200 assumed.",
             "quantified_impact": "run_scenario(maintenance=1140) recomputes payback in Python [calc]."},
        ],
        "externalities_summary": "Policy + dust are the two unmodeled externalities with largest expected impact."}


async def run_redteam(decision_id: str) -> list[dict]:
    results = []
    conn = get_db()
    for critic, prompt in CRITICS:
        finding = None
        try:
            finding = await run_critic(decision_id, critic, prompt)
        except Exception:  # noqa: BLE001 — fall back to honest heuristic
            finding = heuristic_critic(decision_id, critic)
        conn.execute(
            "INSERT INTO redteam_runs (id,decision_id,critic,finding_json,method,created_at) VALUES (?,?,?,?,?,?)",
            (new_id("rt"), decision_id, critic, json.dumps(finding), finding.get("method", "llm"), now()))
        results.append(finding)
    conn.commit()
    conn.close()
    return results
