# VERDICT Nano — Reality Check preview/apply. Impact computed via calculate_solar() Python.
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from .. import state as state_svc
from ..db import get_db, now, row_to_dict
from ..engine import decision_model as dm
from ..engine.robustness import compute_robustness

router = APIRouter(prefix="/reality-check", tags=["reality-check"])


class PreviewBody(BaseModel):
    assumption_id: str
    new_value: float
    source_note: str = ""


class ApplyBody(PreviewBody):
    source_id: str | None = None


def _with_override(decision_id: str, variable: str, value: float | None):
    inputs = state_svc.get_inputs(decision_id)
    if variable and value is not None:
        inputs = dict(inputs)
        inputs[variable] = value
    return dm.run_with(inputs), inputs


def _robustness_preview(decision_id: str, variable: str, value: float | None):
    assumptions = state_svc.list_assumptions(decision_id)
    inputs = state_svc.get_inputs(decision_id)
    if variable and value is not None:
        inputs = dict(inputs)
        inputs[variable] = value
        assumptions = [dict(a) for a in assumptions]
        for a in assumptions:
            if a["variable"] == variable:
                a["value"] = value
                a["status"] = "challenged"
    return compute_robustness(assumptions, inputs)["robustness"]


@router.post("/preview")
def preview(decision_id: str, body: PreviewBody):
    """Impact preview WITHOUT applying. Python deterministic — no LLM."""
    conn = get_db()
    row = conn.execute("SELECT * FROM assumptions WHERE id=? AND decision_id=?",
                       (body.assumption_id, decision_id)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(404, "assumption not found")
    asm = row_to_dict(row)
    conn.close()
    variable = asm["variable"]
    old_value = asm["value"]

    old_calc, _ = _with_override(decision_id, variable, None)
    new_calc, _ = _with_override(decision_id, variable, body.new_value)
    old_r = _robustness_preview(decision_id, variable, None)
    new_r = _robustness_preview(decision_id, variable, body.new_value)

    src_claim = None
    if asm["source_claim_id"]:
        src_claim = next((c for c in state_svc.list_claims(decision_id)
                          if c["id"] == asm["source_claim_id"]), None)
    return {
        "assumption": {k: asm[k] for k in ("id", "statement", "variable", "value", "status", "note")},
        "source_claim": ({"id": src_claim["id"], "page": src_claim["page"],
                          "text": src_claim["text"][:200]} if src_claim else None),
        "old": {"value": old_value, "payback": old_calc["payback_years"], "npv": old_calc["npv"],
                "saving": old_calc["annual_saving"], "decision": old_calc["decision"],
                "robustness": old_r},
        "new": {"value": body.new_value, "payback": new_calc["payback_years"], "npv": new_calc["npv"],
                "saving": new_calc["annual_saving"], "decision": new_calc["decision"],
                "robustness": new_r},
        "robustness_drop": old_r - new_r,
        "flips_decision": old_calc["decision"] != new_calc["decision"],
        "engine": "Python calculate_solar() — deterministic, reproducible. No LLM.",
        "timeline_preview": {
            "from": old_r, "to": new_r,
            "type": "reality_check",
            "cause": f"{asm['statement']}: {old_value} -> {body.new_value} ({body.source_note or 'reality check'})",
        },
    }


@router.post("/apply")
def apply(decision_id: str, body: ApplyBody):
    """Apply the reality check: assumption challenged, model recomputed, TimelineEvent, history saved."""
    result = state_svc.apply_reality_check(decision_id, body.assumption_id, body.new_value,
                                           body.source_note or "reality check via diff modal")
    if body.source_id:
        conn = get_db()
        conn.execute("UPDATE assumptions SET source_claim_id=? WHERE id=?",
                     (body.source_id, body.assumption_id))
        conn.commit()
        conn.close()
    result["timeline"] = state_svc.list_timeline(decision_id)
    result["assumptions"] = state_svc.list_assumptions(decision_id)
    result["calc"] = dm.run_with(state_svc.get_inputs(decision_id))
    result["last_event"] = state_svc.list_timeline(decision_id)[-1] if state_svc.list_timeline(decision_id) else None
    return result
