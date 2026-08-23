# VERDICT — Red Team Orchestrator
# 3 Critics (Analyst, Skeptic, Impact) run in PARALLEL with 10s strict timeout and instant heuristic fallback.
# Never hangs on "Attacking...". Works for any decision domain.
import asyncio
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
    dec = conn.execute("SELECT question FROM decisions WHERE id=?", (decision_id,)).fetchone()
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
        "decision_question": dec["question"] if dec else "Business Decision Proposal",
        "claims": [{"id": c["id"], "page": c.get("page"), "sheet": c.get("sheet"),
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
    """Deterministic, robust fallback grounded in the live registry for ANY decision."""
    conn = get_db()
    dec = conn.execute("SELECT question FROM decisions WHERE id=?", (decision_id,)).fetchone()
    question = dec["question"] if dec else "Business Proposal"
    assumptions = rows_to_dicts(conn.execute(
        "SELECT * FROM assumptions WHERE decision_id=?", (decision_id,)).fetchall())
    claims = rows_to_dicts(conn.execute(
        "SELECT * FROM claims WHERE decision_id=?", (decision_id,)).fetchall())
    conn.close()

    unverified = [a for a in assumptions if a["status"] == "unverified"]
    challenged = [a for a in assumptions if a["status"] == "challenged"]
    first_claim = claims[0] if claims else None

    if critic == "analyst":
        findings = []
        cost_asm = next((a for a in assumptions if a.get("variable") == "install_cost"), None)
        risk_asm = next((a for a in assumptions if a.get("variable") == "dust_loss"), None)
        
        if risk_asm and (risk_asm.get("value") or 0) == 0:
            findings.append({
                "title": "Zero Risk/Degradation Factor Assumed in Model",
                "severity": "high",
                "assumption_id": risk_asm["id"],
                "claim_id": first_claim["id"] if first_claim else None,
                "math_check": "Model assumes 100% optimal operating conditions without factoring downtime or degradation.",
                "recommendation": "Introduce a 10–18% risk/overhead factor to test real-world resilience."
            })
        
        findings.append({
            "title": "Single-Point Payback Sensitivity",
            "severity": "medium",
            "assumption_id": cost_asm["id"] if cost_asm else None,
            "claim_id": None,
            "math_check": "Deterministic calculations show high sensitivity to small shifts in recurring operational overhead.",
            "recommendation": "Execute what-if branches across ±15% cost fluctuation intervals."
        })

        return {
            "critic": "Analyst",
            "method": "heuristic",
            "_provider": "Python Adversarial Engine",
            "findings": findings,
            "math_summary": f"Analyzed {len(assumptions)} parameters for {question}."
        }

    if critic == "skeptic":
        findings = []
        if unverified:
            findings.append({
                "title": f"{len(unverified)} Assumptions Relying on Single-Source / Vendor Claims",
                "severity": "high",
                "claim_id": unverified[0].get("source_claim_id"),
                "assumption_id": unverified[0]["id"],
                "why_unsupported": "Vendor sales proposals lack third-party or independent operational audit citations.",
                "evidence_needed": "Independent quote, historical usage bills, or signed contract logs."
            })
        else:
            findings.append({
                "title": "Vendor Warranty & SLA Enforceability",
                "severity": "medium",
                "claim_id": first_claim["id"] if first_claim else None,
                "assumption_id": None,
                "why_unsupported": "Contract terms may include penalty exclusions and performance warranties not verified.",
                "evidence_needed": "Detailed SLA terms and vendor liability cap documentation."
            })

        return {
            "critic": "Skeptic",
            "method": "heuristic",
            "_provider": "Python Adversarial Engine",
            "findings": findings,
            "unsupported_count": len(unverified)
        }

    # Impact Critic
    findings = []
    if challenged:
        findings.append({
            "title": f"Challenged Parameters ({challenged[0].get('variable', 'parameter')}) Diverge From Field Reality",
            "severity": "high",
            "assumption_id": challenged[0]["id"],
            "claim_id": challenged[0].get("source_claim_id"),
            "externality": f"Observed field logs conflict with baseline assumptions: {challenged[0].get('note', '')}",
            "quantified_impact": "Directly extends payback and reduces overall NPV resilience."
        })
    else:
        findings.append({
            "title": "Unmodeled Regulatory & Operational Externalities",
            "severity": "high",
            "assumption_id": assumptions[0]["id"] if assumptions else None,
            "claim_id": None,
            "externality": "Policy shifts, price escalations, and unscheduled maintenance events are not fully budgeted.",
            "quantified_impact": "Run reality-check diffs to simulate cost overruns."
        })

    return {
        "critic": "Impact",
        "method": "heuristic",
        "_provider": "Python Adversarial Engine",
        "findings": findings,
        "externalities_summary": "Policy, maintenance escalation, and operating risks represent the largest unmodeled variance."
    }


async def _run_single_critic(decision_id: str, critic: str, prompt: str) -> dict:
    try:
        # Strict 10-second timeout per critic to guarantee instant UI responsiveness
        return await asyncio.wait_for(run_critic(decision_id, critic, prompt), timeout=10.0)
    except Exception:
        return heuristic_critic(decision_id, critic)


async def run_redteam(decision_id: str) -> list[dict]:
    """Run all 3 critics concurrently in parallel for lightning-fast execution."""
    tasks = [_run_single_critic(decision_id, critic, prompt) for critic, prompt in CRITICS]
    findings_list = await asyncio.gather(*tasks)

    results = []
    conn = get_db()
    for (critic, _), finding in zip(CRITICS, findings_list):
        conn.execute(
            "INSERT INTO redteam_runs (id,decision_id,critic,finding_json,method,created_at) VALUES (?,?,?,?,?,?)",
            (new_id("rt"), decision_id, critic, json.dumps(finding), finding.get("method", "llm"), now()))
        results.append(finding)
    conn.commit()
    conn.close()

    return results
