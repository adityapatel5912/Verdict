# VERDICT Nano — Shared decision state service. Single source of truth for UI, chat tools, exports.
import json

from .db import get_db, new_id, now, row_to_dict, rows_to_dicts
from .engine import decision_model as dm
from .engine.robustness import compute_robustness
from .llm.system_prompts import wrap_evidence_as_data


def get_inputs(decision_id: str) -> dict:
    conn = get_db()
    rows = conn.execute("SELECT variable,value FROM model_inputs WHERE decision_id=?",
                        (decision_id,)).fetchall()
    conn.close()
    inputs = dict(dm.DEFAULT_INPUTS)
    inputs.update({r["variable"]: r["value"] for r in rows})
    return inputs


def set_input(decision_id: str, var: str, value: float):
    conn = get_db()
    conn.execute(
        """INSERT INTO model_inputs (decision_id,variable,value,updated_at) VALUES (?,?,?,?)
           ON CONFLICT(decision_id,variable) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at""",
        (decision_id, var, value, now()))
    conn.commit()
    conn.close()


def list_evidence(decision_id: str) -> list:
    conn = get_db()
    rows = conn.execute("SELECT * FROM evidence WHERE decision_id=? ORDER BY uploaded_at",
                        (decision_id,)).fetchall()
    conn.close()
    return rows_to_dicts(rows)


def list_claims(decision_id: str) -> list:
    conn = get_db()
    rows = conn.execute(
        """SELECT c.*, e.filename AS evidence_filename FROM claims c
           LEFT JOIN evidence e ON e.id = c.evidence_id
           WHERE c.decision_id=? ORDER BY c.created_at""", (decision_id,)).fetchall()
    conn.close()
    return rows_to_dicts(rows)


def list_assumptions(decision_id: str) -> list:
    conn = get_db()
    rows = conn.execute("SELECT * FROM assumptions WHERE decision_id=? ORDER BY created_at",
                        (decision_id,)).fetchall()
    conn.close()
    return rows_to_dicts(rows)


def list_timeline(decision_id: str) -> list:
    conn = get_db()
    rows = conn.execute(
        "SELECT * FROM timeline_events WHERE decision_id=? ORDER BY ts", (decision_id,)).fetchall()
    conn.close()
    return rows_to_dicts(rows)


def last_robustness(decision_id: str) -> float:
    conn = get_db()
    row = conn.execute(
        "SELECT to_robustness FROM timeline_events WHERE decision_id=? ORDER BY ts DESC LIMIT 1",
        (decision_id,)).fetchone()
    conn.close()
    return row["to_robustness"] if row else None


def add_timeline_event(decision_id: str, ev_type: str, cause: str,
                       source_id: str = None, assumption_id: str = None, meta: dict = None) -> dict:
    assumptions = list_assumptions(decision_id)
    inputs = get_inputs(decision_id)
    to_r = compute_robustness(assumptions, inputs)["robustness"]
    frm = last_robustness(decision_id)
    event = {
        "id": new_id("evt"), "decision_id": decision_id, "ts": now(), "type": ev_type,
        "cause": cause, "from_robustness": frm if frm is not None else to_r,
        "to_robustness": to_r, "source_id": source_id, "assumption_id": assumption_id,
        "meta": meta or {},
    }
    conn = get_db()
    conn.execute(
        """INSERT INTO timeline_events (id,decision_id,ts,type,cause,from_robustness,to_robustness,
           source_id,assumption_id,meta_json) VALUES (?,?,?,?,?,?,?,?,?,?)""",
        (event["id"], decision_id, event["ts"], ev_type, cause, event["from_robustness"],
         event["to_robustness"], source_id, assumption_id, json.dumps(meta or {})))
    conn.commit()
    conn.close()
    return event


def _autosave(decision_id: str, event: dict):
    """Auto-save to decision history on big drops / reality checks / red team (never breaks flow)."""
    from .services.history_service import maybe_autosave
    maybe_autosave(decision_id, event)


def apply_scenario(decision_id: str, var: str, value: float, cause: str = None) -> dict:
    """Deterministic recompute + TimelineEvent. Used by sliders, chat tool run_scenario."""
    if var not in dm.DEFAULT_INPUTS:
        raise ValueError(f"Unknown variable {var}. Valid: {list(dm.DEFAULT_INPUTS)}")
    old_inputs = get_inputs(decision_id)
    old_calc = dm.run_with(old_inputs)
    old_val = old_inputs[var]
    set_input(decision_id, var, value)
    # keep linked assumption in sync when variable maps to registry
    conn = get_db()
    conn.execute("UPDATE assumptions SET value=?, updated_at=? WHERE decision_id=? AND variable=?",
                 (value, now(), decision_id, var))
    conn.commit()
    conn.close()
    new_calc = dm.run_with(get_inputs(decision_id))
    cause = cause or f"scenario {var} {old_val}->{value}"
    event = add_timeline_event(decision_id, "scenario_run", cause, meta={
        "variable": var, "old_value": old_val, "new_value": value,
        "old_decision": old_calc["decision"], "new_decision": new_calc["decision"]})
    return {"variable": var, "old_value": old_val, "new_value": value,
            "old_calc": old_calc, "new_calc": new_calc, "event": event,
            "history_autosaved": _autosave(decision_id, event) or True}


def apply_reality_check(decision_id: str, assumption_id: str, new_value: float,
                        source_note: str) -> dict:
    conn = get_db()
    row = conn.execute("SELECT * FROM assumptions WHERE id=? AND decision_id=?",
                       (assumption_id, decision_id)).fetchone()
    if not row:
        conn.close()
        raise ValueError(f"Assumption {assumption_id} not found")
    old_value = row["value"]
    variable = row["variable"]
    conn.execute(
        "INSERT INTO reality_checks (id,decision_id,assumption_id,variable,old_value,new_value,source_note,created_at)"
        " VALUES (?,?,?,?,?,?,?,?)",
        (new_id("rc"), decision_id, assumption_id, variable, old_value, new_value, source_note, now()))
    conn.execute("UPDATE assumptions SET value=?, status='challenged', note=?, updated_at=? WHERE id=?",
                 (new_value, f"reality check: {source_note}", now(), assumption_id))
    conn.commit()
    conn.close()
    if variable in dm.DEFAULT_INPUTS:
        set_input(decision_id, variable, new_value)
    old_calc = dm.run_with(get_inputs(decision_id))
    event = add_timeline_event(
        decision_id, "reality_check",
        f"reality check {variable or assumption_id}: {old_value} -> {new_value} ({source_note})",
        assumption_id=assumption_id,
        meta={"variable": variable, "old_value": old_value, "new_value": new_value,
              "source_note": source_note})
    return {"assumption_id": assumption_id, "variable": variable, "old_value": old_value,
            "new_value": new_value, "calc": old_calc, "event": event,
            "history_autosaved": _autosave(decision_id, event) or True}


def evidence_gaps(decision_id: str) -> list:
    gaps = []
    for a in list_assumptions(decision_id):
        if a["status"] != "verified":
            gaps.append({
                "assumption_id": a["id"],
                "statement": a["statement"],
                "status": a["status"],
                "needed": a.get("note") or "independent source with page reference",
            })
    for c in list_claims(decision_id):
        if c["method"] == "regex" and c["page"] is None and c["sheet"] is None:
            gaps.append({"claim_id": c["id"], "statement": c["text"][:120],
                         "status": "unverified", "needed": "page-level provenance"})
    return gaps


def build_state(decision_id: str) -> dict:
    conn = get_db()
    dec = row_to_dict(conn.execute("SELECT * FROM decisions WHERE id=?", (decision_id,)).fetchone())
    conn.close()
    if not dec:
        return None
    inputs = get_inputs(decision_id)
    assumptions = list_assumptions(decision_id)
    claims = list_claims(decision_id)
    calc = dm.run_with(inputs)
    model_schema = dm.detect_domain(dec["question"], inputs, claims)
    return {
        "decision_id": decision_id,
        "question": dec["question"],
        "model_schema": model_schema,
        "inputs": inputs,
        "slider_ranges": dm.SLIDER_RANGES,
        "assumptions": assumptions,
        "claims": claims,
        "evidence": list_evidence(decision_id),
        "timeline": list_timeline(decision_id),
        "calc": calc,
        "robustness": compute_robustness(assumptions, inputs),
        "what_would_change_mind": dm.what_would_change_mind(inputs),
        "gaps": evidence_gaps(decision_id),
        "engine": "Python 3 — deterministic, reproducible. No LLM computes numbers.",
    }


def evidence_text_blob(decision_id: str, max_chars: int = 12000) -> str:
    from .ingestion.parsers import parse_pages
    parts = []
    for ev in list_evidence(decision_id):
        try:
            for p in parse_pages(ev["storage_path"], ev["type"])[:10]:
                loc = f"p.{p['page']}" if p["page"] else (f"sheet:{p['sheet']}" if p["sheet"] else "")
                parts.append(f"[{ev['filename']} {loc}] {p['text'][:900]}")
        except Exception:  # noqa: BLE001
            parts.append(f"[{ev['filename']}] <unreadable>")
    return wrap_evidence_as_data("\n".join(parts))[:max_chars]
