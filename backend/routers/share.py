# VERDICT Nano — Shareable Audit. token uuid4 + SHA256 hash of full decision state.
# Public read-only view verifies hash — tampered states show RED.
import json
import shutil
import time
import uuid
from pathlib import Path

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from ..db import get_db, new_id, now, row_to_dict
from ..ingestion.parsers import storage_root
from ..services.history_service import snapshot, state_hash

router = APIRouter(prefix="/share", tags=["share"])

EXPIRY_SECONDS = {"7d": 7 * 86400, "30d": 30 * 86400, "never": None}


class ShareBody(BaseModel):
    decision_id: str
    include_files: bool = False
    expiry: str = "never"


@router.post("/create")
def create(body: ShareBody):
    snap = snapshot(body.decision_id)
    if snap is None:
        raise HTTPException(404, "decision not found")
    token = str(uuid.uuid4())
    h = state_hash(snap["timeline"], snap["assumptions"], snap["claims"])
    expiry_ts = None
    if EXPIRY_SECONDS.get(body.expiry):
        expiry_ts = now() + EXPIRY_SECONDS[body.expiry]
    files = []
    if body.include_files:
        dest = Path(storage_root()) / "shared" / token
        dest.mkdir(parents=True, exist_ok=True)
        for ev in snap.get("evidence", []) if "evidence" in snap else []:
            try:
                shutil.copy(ev["storage_path"], dest / ev["filename"])
                files.append(ev["filename"])
            except OSError:
                pass
    conn = get_db()
    conn.execute(
        """INSERT INTO shared_audits (token,decision_id,hash,snapshot,include_files,expiry,view_count,created_at)
           VALUES (?,?,?,?,?,?,0,?)""",
        (token, body.decision_id, h, json.dumps(snap, default=str), 1 if body.include_files else 0,
         expiry_ts, now()))
    conn.commit()
    conn.close()
    return {
        "token": token,
        "link": f"/share/{token}",
        "hash": h,
        "hash_short": h[:12],
        "qr_data": f"VERDICT-AUDIT:{token}:{h[:12]}",
        "expiry": body.expiry,
        "include_files": body.include_files,
        "files": files,
    }


@router.get("/{token}")
def view(token: str):
    conn = get_db()
    row = conn.execute("SELECT * FROM shared_audits WHERE token=?", (token,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(404, "share link not found")
    audit = row_to_dict(row)
    if audit["expiry"] and audit["expiry"] < now():
        conn.close()
        raise HTTPException(404, "Expired")
    conn.execute("UPDATE shared_audits SET view_count=view_count+1 WHERE token=?", (token,))
    conn.commit()
    conn.close()

    snap = audit["snapshot"]
    if isinstance(snap, str):
        snap = json.loads(snap)
    recalc = state_hash(snap["timeline"], snap["assumptions"], snap["claims"])
    return {
        "token": token,
        "hash": audit["hash"],
        "hash_short": audit["hash"][:12],
        "verified": recalc == audit["hash"],
        "view_count": audit["view_count"] + 1,
        "created_at": audit["created_at"],
        "include_files": bool(audit["include_files"]),
        "decision": snap,
    }


@router.delete("/{token}")
def delete(token: str):
    conn = get_db()
    conn.execute("DELETE FROM shared_audits WHERE token=?", (token,))
    conn.commit()
    conn.close()
    return {"deleted": token}
