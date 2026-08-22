# VERDICT Nano — What-If Branches. Every branch computed via calculate_solar() Python, NOT LLM.
import json

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from .. import state as state_svc
from ..db import get_db, new_id, now, rows_to_dicts
from ..engine import decision_model as dm
from ..engine.robustness import compute_robustness

router = APIRouter(prefix="/branches", tags=["branches"])


class BranchBody(BaseModel):
    name: str
    overrides: dict[str, float]


def _calc_branch(decision_id: str, overrides: dict[str, float]) -> dict:
    inputs = state_svc.get_inputs(decision_id)
    base_calc = dm.run_with(inputs)
    branch_inputs = dict(inputs)
    for k, v in overrides.items():
        if k in dm.DEFAULT_INPUTS:
            branch_inputs[k] = v
    branch_calc = dm.run_with(branch_inputs)
    assumptions = state_svc.list_assumptions(decision_id)
    base_r = compute_robustness(assumptions, inputs)["robustness"]
    asm_branch = [dict(a) for a in assumptions]
    for a in asm_branch:
        if a["variable"] in overrides:
            a["value"] = overrides[a["variable"]]
    branch_r = compute_robustness(asm_branch, branch_inputs)["robustness"]
    return {
        "base": {
            "inputs": {k: inputs[k] for k in ("annual_kwh", "rate", "install_cost", "maintenance", "dust_loss")},
            "payback": base_calc["payback_years"], "npv": base_calc["npv"],
            "saving": base_calc["annual_saving"], "decision": base_calc["decision"],
            "robustness": base_r,
            "what_would_change_mind": dm.what_would_change_mind(inputs)["binding"],
        },
        "branch": {
            "inputs": {k: branch_inputs[k] for k in ("annual_kwh", "rate", "install_cost", "maintenance", "dust_loss")},
            "payback": branch_calc["payback_years"], "npv": branch_calc["npv"],
            "saving": branch_calc["annual_saving"], "decision": branch_calc["decision"],
            "robustness": branch_r,
            "what_would_change_mind": dm.what_would_change_mind(branch_inputs)["binding"],
        },
        "overrides": overrides,
        "flips_decision": base_calc["decision"] != branch_calc["decision"],
        "robustness_delta": branch_r - base_r,
        "engine": "Python calculate_solar() — deterministic, reproducible. No LLM.",
    }


@router.post("/calculate")
def calculate(decision_id: str, body: BranchBody):
    try:
        result = _calc_branch(decision_id, body.overrides)
    except Exception as e:  # noqa: BLE001
        raise HTTPException(400, f"branch calculation failed: {e}")
    conn = get_db()
    conn.execute(
        "INSERT INTO branches (id,decision_id,name,overrides_json,result_json,created_at) VALUES (?,?,?,?,?,?)",
        (new_id("br"), decision_id, body.name, json.dumps(body.overrides),
         json.dumps(result), now()))
    conn.commit()
    conn.close()
    return result


@router.get("/list")
def branches_list(decision_id: str):
    conn = get_db()
    rows = conn.execute("SELECT * FROM branches WHERE decision_id=? ORDER BY created_at DESC LIMIT 20",
                        (decision_id,)).fetchall()
    conn.close()
    return rows_to_dicts(rows)


class TimelineBody(BaseModel):
    name: str
    overrides: dict[str, float]


@router.post("/timeline")
def add_to_timeline(decision_id: str, body: TimelineBody):
    """Add a what_if TimelineEvent for a tested branch (does NOT change model inputs)."""
    result = _calc_branch(decision_id, body.overrides)
    cause = f"Branch {body.name} tested: {', '.join(f'{k}={v}' for k, v in body.overrides.items())}"
    event = state_svc.add_timeline_event(decision_id, "scenario_run", cause,
                                         meta={"branch": body.name, "overrides": body.overrides,
                                               "branch_result": {"decision": result["branch"]["decision"],
                                                                 "payback": result["branch"]["payback"]}})
    return {"event": event, "result": result,
            "timeline": state_svc.list_timeline(decision_id)}
