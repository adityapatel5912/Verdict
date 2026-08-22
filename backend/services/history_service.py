# VERDICT Nano — Decision History service. SHA256-hashed snapshots of the decision state.
import hashlib
import json

from ..db import get_db, new_id, now, row_to_dict, rows_to_dicts
from .. import state as state_svc


def state_hash(timeline: list, assumptions: list, claims: list = None) -> str:
    payload = json.dumps(
        {"timeline": timeline, "assumptions": assumptions, "claims": claims or []},
        sort_keys=True, default=str)
    return hashlib.sha256(payload.encode()).hexdigest()


def snapshot(decision_id: str) -> dict:
    st = state_svc.build_state(decision_id)
    if st is None:
        return None
    return {
        "decision_id": decision_id,
        "timeline": st["timeline"],
        "assumptions": st["assumptions"],
        "calc": st["calc"],
        "robustness": st["robustness"],
        "inputs": st["inputs"],
        "what_would_change_mind": st["what_would_change_mind"],
        "claims": [{"id": c["id"], "page": c["page"], "text": c["text"]} for c in st["claims"]],
        "question": st["question"],
        "created_at": st["timeline"][-1]["ts"] if st["timeline"] else now(),
    }


def save_history(decision_id: str, title: str = None, auto: bool = False) -> dict:
    snap = snapshot(decision_id)
    if snap is None:
        raise ValueError("decision not found")
    r = snap["robustness"]
    cov = r["evidence_coverage"]
    if not title:
        cause = snap["timeline"][-1]["cause"][:60] if snap["timeline"] else "state saved"
        ts = __import__("datetime").datetime.fromtimestamp(snap["created_at"]).strftime("%H:%M")
        title = f"Balasar Solar — {cause} — {ts}"
    h = state_hash(snap["timeline"], snap["assumptions"])
    row = {
        "id": new_id("hist"), "decision_id": decision_id, "timestamp": snap["created_at"],
        "title": title, "robustness_score": r["robustness"],
        "coverage": f"{cov['verified']}/{cov['total']}",
        "decision_yes_no": snap["calc"]["decision"],
        "timeline_events": snap["timeline"], "assumptions": snap["assumptions"],
        "what_would_change_mind": snap["what_would_change_mind"], "hash": h, "auto": auto,
    }
    conn = get_db()
    conn.execute(
        """INSERT INTO decision_history (id,decision_id,timestamp,title,robustness_score,coverage,
           decision_yes_no,timeline_events,assumptions,what_would_change_mind,hash,auto)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
        (row["id"], decision_id, row["timestamp"], row["title"], row["robustness_score"],
         row["coverage"], row["decision_yes_no"], json.dumps(row["timeline_events"]),
         json.dumps(row["assumptions"]), json.dumps(row["what_would_change_mind"]),
         row["hash"], 1 if auto else 0))
    conn.commit()
    conn.close()
    return row


def maybe_autosave(decision_id: str, event: dict | None):
    """Auto-save when robustness drops >5 points, reality checks, or red team runs."""
    if not event:
        return
    drop = (event.get("from_robustness") or 0) - (event.get("to_robustness") or 0)
    if drop > 5 or event.get("type") in ("reality_check", "red_team"):
        try:
            save_history(decision_id, auto=True)
        except Exception:  # noqa: BLE001 — history must never break the main flow
            pass


def list_history(decision_id: str | None = None, limit: int = 50) -> list:
    conn = get_db()
    if decision_id:
        rows = conn.execute(
            "SELECT id,decision_id,timestamp,title,robustness_score,coverage,decision_yes_no,hash,auto"
            " FROM decision_history WHERE decision_id=? ORDER BY timestamp DESC LIMIT ?",
            (decision_id, limit)).fetchall()
    else:
        rows = conn.execute(
            "SELECT id,decision_id,timestamp,title,robustness_score,coverage,decision_yes_no,hash,auto"
            " FROM decision_history ORDER BY timestamp DESC LIMIT ?", (limit,)).fetchall()
    conn.close()
    return rows_to_dicts(rows)


def get_history(hid: str) -> dict | None:
    conn = get_db()
    row = row_to_dict(conn.execute("SELECT * FROM decision_history WHERE id=?", (hid,)).fetchone())
    conn.close()
    if row is None:
        return None
    timeline = json.loads(row["timeline_events"]) if isinstance(row["timeline_events"], str) else row["timeline_events"]
    assumptions = json.loads(row["assumptions"]) if isinstance(row["assumptions"], str) else row["assumptions"]
    wwcm = json.loads(row["what_would_change_mind"]) if isinstance(row.get("what_would_change_mind"), str) and row["what_would_change_mind"] else row.get("what_would_change_mind")
    row["timeline_events"] = timeline
    row["assumptions"] = assumptions
    row["what_would_change_mind"] = wwcm
    # verify hash integrity on read
    h = state_hash(timeline, assumptions)
    row["hash_verified"] = h == row["hash"]
    return row


def delete_history(hid: str):
    conn = get_db()
    conn.execute("DELETE FROM decision_history WHERE id=?", (hid,))
    conn.commit()
    conn.close()
