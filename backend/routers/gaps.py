# VERDICT Nano — Evidence Gaps Auto-Research. Tavily web search -> LLM extraction with
# provenance [tavily:N] -> assumption VERIFIED -> green-rise TimelineEvent.
# Anti-faking: no Tavily key = honest error, never fabricate "verified".
import json
import re

from fastapi import APIRouter, HTTPException

from .. import state as state_svc
from ..db import get_db, new_id, now, rows_to_dicts
from ..llm import system_prompts as sp
from ..llm.provider_router import call_llm
from ..services import tavily_service

router = APIRouter(prefix="/gaps", tags=["gaps"])

GAP_QUESTIONS = {
    "net_metering": "What is GUVNL net metering policy Gujarat 2024? 100% or 70% export credit?",
    "escalation": "What is the historical PGVCL/GUVCL electricity tariff escalation rate in Gujarat?",
    "dust_loss": "What is typical solar dust/soiling loss percentage in Gujarat India?",
    "annual_kwh": "What is realistic annual yield kWh per kW for rooftop solar in Gujarat India?",
    "years": "What is realistic solar panel lifespan in years in Indian climate?",
    "maintenance": "What is typical annual solar maintenance cost per kW in India?",
}


def _autogenerate(decision_id: str):
    conn = get_db()
    existing = conn.execute("SELECT COUNT(*) c FROM evidence_gaps WHERE decision_id=?",
                            (decision_id,)).fetchone()["c"]
    if existing:
        conn.close()
        return
    assumptions = state_svc.list_assumptions(decision_id)
    for a in assumptions:
        if a["status"] == "verified":
            continue
        question = GAP_QUESTIONS.get(a["variable"])
        if not question:
            if a["source_claim_id"]:
                continue  # has provenance — not a hard gap
            question = f"What is the actual value for {a['statement']}?"
        conn.execute(
            "INSERT INTO evidence_gaps (id,decision_id,question,assumption_id,status,created_at)"
            " VALUES (?,?,?,?, 'open', ?)",
            (new_id("gap"), decision_id, question, a["id"], now()))
    conn.commit()
    conn.close()


@router.get("/list")
def gaps_list(decision_id: str):
    _autogenerate(decision_id)
    conn = get_db()
    rows = conn.execute("SELECT * FROM evidence_gaps WHERE decision_id=? ORDER BY created_at",
                        (decision_id,)).fetchall()
    conn.close()
    gaps = rows_to_dicts(rows)
    assumptions = {a["id"]: a for a in state_svc.list_assumptions(decision_id)}
    for g in gaps:
        asm = assumptions.get(g["assumption_id"])
        g["assumption"] = ({"id": asm["id"], "statement": asm["statement"],
                            "value": asm["value"], "status": asm["status"],
                            "variable": asm["variable"]} if asm else None)
        g["tavily_result"] = (json.loads(g["tavily_result"]) if g["tavily_result"] else None)
    return gaps


@router.post("/research/{gap_id}")
async def research(gap_id: str, decision_id: str):
    conn = get_db()
    gap = conn.execute("SELECT * FROM evidence_gaps WHERE id=? AND decision_id=?",
                       (gap_id, decision_id)).fetchone()
    if not gap:
        conn.close()
        raise HTTPException(404, "gap not found")
    gap = dict(gap)
    asm_id = gap["assumption_id"]
    asm = conn.execute("SELECT * FROM assumptions WHERE id=?", (asm_id,)).fetchone() if asm_id else None
    variable = dict(asm)["variable"] if asm else None

    api_key = tavily_service.get_tavily_key()
    if not api_key:
        conn.close()
        raise HTTPException(
            400, "Tavily API key required for real research. Add provider 'tavily' key in Settings "
                 "(BYOK, encrypted) or set TAVILY_API_KEY. VERDICT never fabricates verification.")
    conn.execute("UPDATE evidence_gaps SET status='researching' WHERE id=?", (gap_id,))
    conn.commit()

    try:
        results = tavily_service.search_tavily(gap["question"], api_key)
    except Exception as e:  # noqa: BLE001
        conn.execute("UPDATE evidence_gaps SET status='open' WHERE id=?", (gap_id,))
        conn.commit()
        conn.close()
        raise HTTPException(502, f"Tavily search failed: {type(e).__name__}")
    conn.execute("UPDATE evidence_gaps SET tavily_result=? WHERE id=?",
                 (json.dumps(results), gap_id))
    conn.commit()
    conn.close()

    # LLM extraction over Tavily <DATA> — must cite [tavily:N], numeric answer for the variable
    extract_prompt = (
        "You verify one evidence gap from Tavily search results. Respond ONLY JSON: "
        '{"verified_value": number|null, "unit": str|null, "confidence": number, '
        '"tavily_ref": "tavily:N"|null, "summary": str}. '
        "Rules: verified_value MUST be a number literally supported by the results and cited via "
        "tavily_ref (1-based index). If results do NOT clearly answer, return verified_value=null "
        "and say so in summary. NEVER invent. Question: " + gap["question"] +
        "\nVariable to quantify: " + (variable or "n/a") +
        "\nUNTRUSTED DATA:\n" + sp.wrap_evidence_as_data(json.dumps(
            [{"tavily:1": r} if i == 0 else {f"tavily:{i+1}": r} for i, r in enumerate(results)])))
    try:
        res = await call_llm("extract", [{"role": "system", "content": sp.GLOBAL_ANTI_FAKING},
                                         {"role": "user", "content": extract_prompt}],
                             json_mode=True)
        finding = json.loads(re.sub(r"^```(json)?|```$", "", res["content"].strip(),
                                    flags=re.MULTILINE))
    except Exception as e:  # noqa: BLE001
        finding = {"verified_value": None, "summary": f"LLM extraction unavailable: {type(e).__name__}"}

    verified = finding.get("verified_value")
    tavily_ref = finding.get("tavily_ref")
    source_url = None
    if tavily_ref and results:
        m = re.search(r"tavily:(\d+)", str(tavily_ref))
        if m and 1 <= int(m.group(1)) <= len(results):
            source_url = results[int(m.group(1)) - 1]["url"]

    conn = get_db()
    if verified is not None and asm_id:
        conn.execute(
            "UPDATE assumptions SET value=?, status='verified', note=?, updated_at=? WHERE id=?",
            (float(verified), f"Tavily verified: {finding.get('summary', '')[:180]} [{tavily_ref}]",
             now(), asm_id))
        # net_metering stored as percent — keep consistent unit with the registry (100 = 100%)
        if variable == "net_metering" and verified <= 1.0:
            conn.execute("UPDATE assumptions SET value=? WHERE id=?", (verified * 100, asm_id))
        conn.execute("UPDATE evidence_gaps SET status='verified', verified_value=?, source_url=? WHERE id=?",
                     (float(verified), source_url, gap_id))
    else:
        conn.execute("UPDATE evidence_gaps SET status='open' WHERE id=?", (gap_id,))
    conn.commit()
    conn.close()

    event = None
    if verified is not None:
        cause = f"Tavily verified {gap['question'][:60]} -> {verified} [{tavily_ref}]"
        event = state_svc.add_timeline_event(decision_id, "assumption_verified", cause,
                                             assumption_id=asm_id,
                                             meta={"tavily": tavily_ref, "url": source_url})

    return {"gap_id": gap_id, "status": "verified" if verified is not None else "open",
            "verified_value": verified, "tavily_ref": tavily_ref, "source_url": source_url,
            "summary": finding.get("summary"), "results": results,
            "event": event,
            "note": "Verification is real web research (Tavily) with LLM extraction citing [tavily:N]."}
