# Verdict — Decision Lab. Deterministic Python engine. Anti-faking LLM. BYOK Fernet.
import json
import os
import secrets
import shutil
import time
import traceback

from fastapi import Body, FastAPI, File, HTTPException, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, PlainTextResponse
from pydantic import BaseModel

from . import state as state_svc
from .chat import handler as chat_handler
from .db import get_db, init_db, new_id, now, row_to_dict, rows_to_dicts
from .engine import decision_model as dm
from .extraction import claim_extractor
from .export import exporters
from .ingestion import parsers
from .llm import provider_router
from .redteam import orchestrator as redteam
from .routers import branches, classifier, compare, gaps, heatmap, history, reality_check, share, watchdog
from .services import logging_service
from .testdata import generator

app = FastAPI(title="Verdict", version="2.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


@app.middleware("http")
async def watchdog_logging_middleware(request, call_next):
    if request.scope.get("type") == "http" and request.url.path.startswith("/api/"):
        request.scope["path"] = request.url.path[4:]  # strip /api prefix

    t0 = time.time()
    path = request.url.path
    method = request.method
    trace_id = f"tr_{secrets.token_hex(4)}"

    try:
        response = await call_next(request)
        duration_ms = round((time.time() - t0) * 1000, 2)
        if not path.startswith("/assets") and path not in ("/", "/favicon.ico"):
            level = "WARNING" if response.status_code >= 400 else ("WARNING" if duration_ms > 1000 else "INFO")
            logging_service.record_log(
                level=level,
                source="backend",
                message=f"{method} {path} -> {response.status_code}",
                endpoint=path,
                method=method,
                status_code=response.status_code,
                duration_ms=duration_ms,
                trace_id=trace_id,
            )
        return response
    except Exception as exc:
        duration_ms = round((time.time() - t0) * 1000, 2)
        stack_str = traceback.format_exc()
        logging_service.record_log(
            level="ERROR",
            source="backend",
            message=f"Unhandled exception in {method} {path}: {exc}",
            endpoint=path,
            method=method,
            status_code=500,
            duration_ms=duration_ms,
            trace_id=trace_id,
            details={"error": str(exc), "stack_trace": stack_str},
        )
        raise exc


app.include_router(history.router)
app.include_router(reality_check.router)
app.include_router(branches.router)
app.include_router(gaps.router)
app.include_router(share.router)
app.include_router(heatmap.router)
app.include_router(compare.router)
app.include_router(watchdog.router)
app.include_router(classifier.router)


@app.on_event("startup")
def startup():
    init_db()


# ---------------- Decisions ----------------

@app.post("/decisions")
def create_decision(question: str = "Should Balasar Primary School install solar?"):
    did = new_id("dec")
    conn = get_db()
    conn.execute("INSERT INTO decisions (id,question,created_at) VALUES (?,?,?)",
                 (did, question, now()))
    for var, val in dm.DEFAULT_INPUTS.items():
        conn.execute("INSERT INTO model_inputs (decision_id,variable,value,updated_at) VALUES (?,?,?,?)",
                     (did, var, val, now()))
    conn.commit()
    conn.close()
    state_svc.add_timeline_event(did, "evidence_added", "decision created — initial state",
                                 meta={"seed": True})
    return {"decision_id": did, "question": question}


@app.get("/decisions")
def list_decisions():
    conn = get_db()
    rows = conn.execute("SELECT * FROM decisions ORDER BY created_at DESC").fetchall()
    conn.close()
    return [{"id": r["id"], "question": r["question"], "created_at": r["created_at"]}
            for r in rows]


@app.delete("/decisions/{did}")
def delete_decision(did: str):
    conn = get_db()
    conn.execute("DELETE FROM decisions WHERE id=?", (did,))
    conn.execute("DELETE FROM evidence WHERE decision_id=?", (did,))
    conn.execute("DELETE FROM claims WHERE decision_id=?", (did,))
    conn.execute("DELETE FROM assumptions WHERE decision_id=?", (did,))
    conn.execute("DELETE FROM model_inputs WHERE decision_id=?", (did,))
    conn.execute("DELETE FROM timeline_events WHERE decision_id=?", (did,))
    conn.execute("DELETE FROM reality_checks WHERE decision_id=?", (did,))
    conn.execute("DELETE FROM redteam_runs WHERE decision_id=?", (did,))
    conn.execute("DELETE FROM chat_messages WHERE decision_id=?", (did,))
    conn.execute("DELETE FROM decision_history WHERE decision_id=?", (did,))
    conn.execute("DELETE FROM branches WHERE decision_id=?", (did,))
    conn.commit()
    conn.close()
    return {"deleted": did}


@app.post("/decisions/reset")
async def reset_all_decisions():
    """Wipes all test data and sets up a clean canonical decision ready for demonstration."""
    conn = get_db()
    tables = [
        "decisions", "evidence", "claims", "assumptions", "model_inputs",
        "timeline_events", "reality_checks", "redteam_runs", "chat_messages",
        "decision_history", "branches"
    ]
    for tbl in tables:
        conn.execute(f"DELETE FROM {tbl}")
    conn.commit()
    conn.close()
    
    # Create clean canonical demo decision
    created = create_decision("Should Balasar Primary School install solar?")
    did = created["decision_id"]
    await seed_demo(did)
    return {"reset": True, "decision_id": did}


@app.get("/decisions/{did}")
def get_decision(did: str):
    st = state_svc.build_state(did)
    if st is None:
        raise HTTPException(404, "decision not found")
    conn = get_db()
    rt = rows_to_dicts(conn.execute(
        "SELECT * FROM redteam_runs WHERE decision_id=? ORDER BY created_at DESC LIMIT 12",
        (did,)).fetchall())
    chat = rows_to_dicts(conn.execute(
        "SELECT * FROM chat_messages WHERE decision_id=? ORDER BY created_at DESC LIMIT 30",
        (did,)).fetchall())
    conn.close()
    st["redteam"] = [json.loads(r["finding_json"]) | {"_id": r["id"], "_ts": r["created_at"],
                                                      "_critic_key": r["critic"]} for r in rt]
    st["chat"] = list(reversed(chat))
    return st


# ---------------- Evidence: upload / download / create ----------------

@app.post("/decisions/{did}/evidence")
async def upload_evidence(did: str, files: list[UploadFile] = File(...)):
    existing = state_svc.list_evidence(did)
    if len(existing) + len(files) > parsers.MAX_FILES:
        raise HTTPException(400, f"Max {parsers.MAX_FILES} files per decision")
    out = []
    for f in files:
        data = await f.read()
        if len(data) > parsers.MAX_SIZE:
            raise HTTPException(400, f"{f.filename} exceeds 10MB")
        ext = os.path.splitext(f.filename)[1].lower().lstrip(".")
        if ext in parsers.SECURITY_BLACKLIST:
            raise HTTPException(400, f"File type .{ext} not allowed for security. Please upload PDF, XLSX, CSV, DOCX, JPG, etc.")
        ftype = parsers.detect_type(f.filename, data)
        if not ftype:
            raise HTTPException(400, f"{f.filename}: unsupported file type or corrupted magic bytes (allowed: PDF, DOCX, XLSX, CSV, JPG, PNG, JSON, TXT, MD)")
        d = parsers.decision_dir(did)
        safe_name = secrets.token_urlsafe(4) + "_" + os.path.basename(f.filename).replace("..", "_")
        path = os.path.join(d, safe_name)
        with open(path, "wb") as fh:
            fh.write(data)
        summary = parsers.file_summary(path, ftype)
        ev = {"id": new_id("ev"), "decision_id": did, "filename": f.filename, "type": ftype,
              "size": len(data), "storage_path": path, "pages": summary["pages"],
              "sheets": summary["sheets"], "uploaded_at": now()}
        conn = get_db()
        conn.execute(
            """INSERT INTO evidence (id,decision_id,filename,type,size,storage_path,pages,sheets,uploaded_at)
               VALUES (?,?,?,?,?,?,?,?,?)""",
            (ev["id"], did, ev["filename"], ev["type"], ev["size"], ev["storage_path"],
             ev["pages"], ev["sheets"], ev["uploaded_at"]))
        conn.commit()
        conn.close()
        state_svc.add_timeline_event(did, "evidence_added", f"uploaded {f.filename}",
                                     source_id=ev["id"])
        out.append({k: v for k, v in ev.items() if k != "pages_data"})
    return {"uploaded": out}


@app.delete("/decisions/{did}/evidence/{eid}")
def delete_evidence(did: str, eid: str):
    conn = get_db()
    row = conn.execute("SELECT * FROM evidence WHERE id=? AND decision_id=?",
                       (eid, did)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(404, "evidence not found")
    try:
        os.remove(row["storage_path"])
    except OSError:
        pass
    conn.execute("DELETE FROM claims WHERE evidence_id=?", (eid,))
    conn.execute("DELETE FROM evidence WHERE id=?", (eid,))
    conn.commit()
    conn.close()
    state_svc.add_timeline_event(did, "evidence_removed", f"deleted {row['filename']}")
    return {"deleted": eid}


@app.get("/decisions/{did}/download/{eid}")
def download_evidence(did: str, eid: str):
    conn = get_db()
    row = conn.execute("SELECT * FROM evidence WHERE id=? AND decision_id=?",
                       (eid, did)).fetchone()
    conn.close()
    if not row:
        raise HTTPException(404, "evidence not found")
    return FileResponse(row["storage_path"], filename=row["filename"])


@app.post("/decisions/{did}/create/{kind}")
def create_test_file(did: str, kind: str):
    """Create test data: md | csv | xlsx | pdf | maintenance (reportlab/openpyxl generated)."""
    if kind not in generator.GENERATORS:
        raise HTTPException(400, f"kind must be one of {list(generator.GENERATORS)}")
    
    conn = get_db()
    dec_row = conn.execute("SELECT * FROM decisions WHERE id=?", (did,)).fetchone()
    conn.close()
    question = dec_row["question"] if dec_row else "Decision Proposal"
    inputs = state_svc.get_inputs(did)

    path, filename = generator.generate_for_decision(kind, parsers.decision_dir(did), question, inputs)
    existing = state_svc.list_evidence(did)
    if any(e["filename"] == filename for e in existing):
        eid = next(e["id"] for e in existing if e["filename"] == filename)
        download = f"/decisions/{did}/download/{eid}"
        return {"evidence_id": eid, "filename": filename, "already_existed": True,
                "download_url": download}
    with open(path, "rb") as f:
        data = f.read()
    summary = parsers.file_summary(path, filename.split(".")[-1])
    ev = {"id": new_id("ev"), "decision_id": did, "filename": os.path.basename(path),
          "type": kind if kind in ("md", "csv", "xlsx", "pdf") else "csv",
          "size": len(data), "storage_path": path, "pages": summary["pages"],
          "sheets": summary["sheets"], "uploaded_at": now()}
    conn = get_db()
    conn.execute(
        """INSERT INTO evidence (id,decision_id,filename,type,size,storage_path,pages,sheets,uploaded_at)
           VALUES (?,?,?,?,?,?,?,?,?)""",
        (ev["id"], did, ev["filename"], ev["type"], ev["size"], ev["storage_path"],
         ev["pages"], ev["sheets"], ev["uploaded_at"]))
    conn.commit()
    conn.close()
    state_svc.add_timeline_event(did, "evidence_added", f"created {ev['filename']} (Python generator)",
                                 source_id=ev["id"])
    return {"evidence_id": ev["id"], "filename": ev["filename"],
            "download_url": f"/decisions/{did}/download/{ev['id']}"}


# ---------------- Extract ----------------

@app.post("/decisions/{did}/extract")
async def extract(did: str, use_llm: bool = True):
    evidence = state_svc.list_evidence(did)
    if not evidence:
        raise HTTPException(400, "no evidence uploaded")
    conn = get_db()
    conn.execute("DELETE FROM claims WHERE decision_id=?", (did,))
    conn.execute("DELETE FROM assumptions WHERE decision_id=?", (did,))
    conn.commit()
    conn.close()
    claims = claim_extractor.extract_regex(did, evidence)
    method_note = "regex"
    if use_llm:
        try:
            llm_claims, model = await claim_extractor.extract_llm(did, evidence)
            if llm_claims:
                claims = claims + llm_claims
                method_note = f"regex + llm ({model})"
        except Exception:  # noqa: BLE001 — regex provenance always stands alone
            method_note = "regex (llm unavailable)"
    claim_extractor.persist_claims(claims)
    assumptions = claim_extractor.build_assumptions(did, claims)
    claim_extractor.persist_assumptions(assumptions)
    state_svc.add_timeline_event(did, "evidence_added",
                                 f"extraction: {len(claims)} claims, {len(assumptions)} assumptions ({method_note})")
    return {"claims": len(claims), "assumptions": len(assumptions), "method": method_note}


# ---------------- Model / scenarios / assumptions ----------------

@app.post("/decisions/{did}/calculate")
def calculate(did: str):
    return dm.run_with(state_svc.get_inputs(did))


class ScenarioBody(BaseModel):
    variable: str
    value: float
    cause: str | None = None


class AssumptionPatch(BaseModel):
    value: float | None = None
    status: str | None = None
    statement: str | None = None


class RealityCheckBody(BaseModel):
    assumption_id: str
    new_value: float
    source_note: str


class ChatBody(BaseModel):
    message: str


@app.post("/decisions/{did}/scenario")
def scenario(did: str, body: ScenarioBody):
    if body.variable not in dm.DEFAULT_INPUTS:
        raise HTTPException(400, f"unknown variable {body.variable}")
    return state_svc.apply_scenario(did, body.variable, body.value, body.cause)


@app.patch("/decisions/{did}/assumptions/{aid}")
def edit_assumption(did: str, aid: str, body: AssumptionPatch = Body(...)):
    value, status, statement = body.value, body.status, body.statement
    conn = get_db()
    row = conn.execute("SELECT * FROM assumptions WHERE id=? AND decision_id=?",
                       (aid, did)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(404, "assumption not found")
    updates, params = [], []
    if value is not None:
        updates += ["value=?", "updated_at=?"]
        params += [value, now()]
    if status is not None:
        if status not in ("verified", "unverified", "challenged"):
            conn.close()
            raise HTTPException(400, "status must be verified|unverified|challenged")
        updates += ["status=?"]
        params += [status]
    if statement is not None:
        updates += ["statement=?"]
        params += [statement]
    params += [aid]
    conn.execute(f"UPDATE assumptions SET {', '.join(updates)} WHERE id=?", params)
    conn.commit()
    conn.close()
    if value is not None and row["variable"] in dm.DEFAULT_INPUTS:
        state_svc.set_input(did, row["variable"], value)
    changed = []
    if value is not None:
        changed.append(f"value {row['value']} -> {value}")
    if status is not None:
        changed.append(f"status {row['status']} -> {status}")
    state_svc.add_timeline_event(did, "assumption_verified" if status == "verified" else "assumption_edited",
                                 f"assumption {row['variable'] or aid}: {', '.join(changed)}",
                                 assumption_id=aid)
    return state_svc.list_assumptions(did)


@app.post("/decisions/{did}/reality-check")
def reality_check(did: str, body: RealityCheckBody):
    try:
        return state_svc.apply_reality_check(did, body.assumption_id, body.new_value, body.source_note)
    except ValueError as e:
        raise HTTPException(404, str(e))


@app.get("/decisions/{did}/timeline")
def timeline(did: str):
    return state_svc.list_timeline(did)


@app.get("/decisions/{did}/what-would-change-mind")
def wwm(did: str):
    return dm.what_would_change_mind(state_svc.get_inputs(did))


# ---------------- Demo seed ----------------

DEMO_TIMELINE = [
    ("evidence_added", 84, "initial evidence base — 5 files, claims extracted with page refs"),
    ("assumption_verified", 88, "vendor quote cross-checked: install $38k [Quote p.2], consumption 198,150 kWh [Bills p.1]"),
    ("reality_check", 79, "maintenance reality: $200 assumed -> $1,140/y (Maintenance_Log.csv, 5 events)"),
    ("scenario_run", 71, "scenario: rate $0.14 -> $0.10 (tariff risk) — payback 7.5y -> 10.5y, restored pending verification"),
    ("red_team", 64, "red team: Skeptic flagged lifespan 25y + yield 37,500 kWh as vendor-only (no independent source)"),
    ("reality_check", 48, "reality: dust loss 0% -> 18% (Balasar climate; cleaning not budgeted)"),
    ("assumption_verified", 62, "net metering policy partially verified: ~70% export credit (GUVNL), not 100%"),
]


@app.post("/decisions/{did}/demo")
async def seed_demo(did: str):
    """Rebuild domain-aware demo history: 5 test files matching the decision, extraction,
    calibrated assumption statuses, and domain-specific confidence timeline."""
    conn = get_db()
    dec = conn.execute("SELECT * FROM decisions WHERE id=?", (did,)).fetchone()
    if not dec:
        conn.close()
        raise HTTPException(404, "decision not found")
    
    question = dec["question"]
    domain = generator.detect_generator_domain(question)
    
    # Wipe old evidence files and records for this decision
    conn.execute("DELETE FROM evidence WHERE decision_id=?", (did,))
    conn.execute("DELETE FROM claims WHERE decision_id=?", (did,))
    conn.execute("DELETE FROM assumptions WHERE decision_id=?", (did,))
    conn.execute("DELETE FROM timeline_events WHERE decision_id=?", (did,))
    conn.execute("DELETE FROM redteam_runs WHERE decision_id=?", (did,))
    conn.execute("DELETE FROM chat_messages WHERE decision_id=?", (did,))
    conn.execute("DELETE FROM reality_checks WHERE decision_id=?", (did,))
    conn.execute("DELETE FROM model_inputs WHERE decision_id=?", (did,))
    
    # Wipe disk evidence directory for this decision
    edir = parsers.decision_dir(did)
    if os.path.exists(edir):
        import shutil
        shutil.rmtree(edir, ignore_errors=True)
    os.makedirs(edir, exist_ok=True)
    
    for var, val in dm.DEFAULT_INPUTS.items():
        conn.execute("INSERT INTO model_inputs (decision_id,variable,value,updated_at) VALUES (?,?,?,?)",
                     (did, var, val, now()))
    conn.commit()
    conn.close()
    
    for kind in ("md", "csv", "xlsx", "pdf", "maintenance"):
        create_test_file(did, kind)
    await extract(did, use_llm=False)
    
    domain_timelines = {
        "solar": [
            ("evidence_added", 84, "initial evidence base — 5 files, claims extracted with page refs"),
            ("assumption_verified", 88, "vendor quote cross-checked: install $38k [Quote p.2], consumption 198,150 kWh [Bills p.1]"),
            ("reality_check", 79, "maintenance reality: $200 assumed -> $1,140/y (Maintenance_Log.csv, 5 events)"),
            ("scenario_run", 71, "scenario: rate $0.14 -> $0.10 (tariff risk) — payback 7.5y -> 10.5y, restored pending verification"),
            ("red_team", 64, "red team: Skeptic flagged lifespan 25y + yield 37,500 kWh as vendor-only (no independent source)"),
            ("reality_check", 48, "reality: dust loss 0% -> 18% (Balasar climate; cleaning not budgeted)"),
            ("assumption_verified", 62, "net metering policy partially verified: ~70% export credit (GUVNL), not 100%"),
        ],
        "business_loan": [
            ("evidence_added", 82, "initial loan proposal — 5 files, sales records & loan sanction letter"),
            ("assumption_verified", 86, "audited GST sales cross-checked: Rs 2.2L/month average revenue verified [Bank Audit p.1]"),
            ("reality_check", 74, "overhead reality: fixed rent & staff overhead Rs 43,000/month confirmed from Expense Log"),
            ("scenario_run", 65, "scenario: gross margin 12% -> 9% (cost inflation risk) — DSCR buffer drops below 1.25"),
            ("red_team", 52, "red team: Skeptic flagged 18% sales growth projection as uncorroborated by local footfall"),
            ("reality_check", 45, "reality: interest rate 13.5% p.a. vs 10.5% quoted (processing & NBFC premium)"),
            ("assumption_verified", 58, "repayment buffer confirmed: Rs 15,000/mo net operating surplus with current 5y tenure"),
        ],
        "software": [
            ("evidence_added", 85, "initial procurement proposal — 5 files, vendor quote & system usage logs"),
            ("assumption_verified", 89, "seat usage verified: 120 active licensed users confirmed from License CSV [Usage Log]"),
            ("reality_check", 76, "cloud support reality: $6,000/yr enterprise SLA mandatory vs $1,000 basic assumed"),
            ("scenario_run", 68, "scenario: implementation delay 6 months — upfront payback horizon extends by 1.8 years"),
            ("red_team", 55, "red team: Skeptic flagged $450/user productivity benefit as subjective survey metric"),
            ("reality_check", 48, "reality: annual cloud data egress fees $4,200/yr discovered in IT Audit"),
            ("assumption_verified", 60, "legacy license decommissioning savings of $28,000/yr verified by IT finance"),
        ],
        "fleet": [
            ("evidence_added", 80, "initial fleet transition proposal — 5 files, vehicle telemetry & quote"),
            ("assumption_verified", 85, "annual fleet mileage verified: 28,000 miles/van cross-checked against telematics"),
            ("reality_check", 72, "depot power reality: $120,000 transformer upgrade required for 20 Level-2 fast chargers"),
            ("scenario_run", 62, "scenario: diesel price drop to $2.90/gal — EV fuel savings margin compresses by 24%"),
            ("red_team", 50, "red team: Skeptic flagged 7-year battery warranty as non-transferrable under commercial use"),
            ("reality_check", 44, "reality: winter battery range loss 22% requires 2 auxiliary reserve vans"),
            ("assumption_verified", 59, "commercial EV charging tariff locked at $0.12/kWh off-peak with local utility"),
        ],
        "general": [
            ("evidence_added", 80, "initial business case proposal — 5 evidence files ingested"),
            ("assumption_verified", 85, "capital expenditure quote cross-checked against vendor agreement"),
            ("reality_check", 70, "operating expenses reality: actual overhead $1,500/mo vs $200 budgeted"),
            ("scenario_run", 60, "scenario: demand compression -15% — NPV margin drops"),
            ("red_team", 50, "red team: Skeptic identified unhedged operational risk"),
            ("reality_check", 45, "reality: inflation factor 4.5%/yr applied to recurring maintenance"),
            ("assumption_verified", 55, "baseline ROI verified with 5-year operating horizon"),
        ],
    }
    
    timeline_pts = domain_timelines.get(domain, domain_timelines["general"])
    
    claims = state_svc.list_claims(did)
    conn = get_db()
    conn.execute("DELETE FROM timeline_events WHERE decision_id=?", (did,))
    t = now() - len(timeline_pts) * 120
    prev = timeline_pts[0][1]
    for i, (etype, to_r, cause) in enumerate(timeline_pts):
        conn.execute(
            """INSERT INTO timeline_events (id,decision_id,ts,type,cause,from_robustness,
               to_robustness,source_id,assumption_id,meta_json) VALUES (?,?,?,?,?,?,?,?,?,?)""",
            (new_id("evt"), did, t + i * 120, etype, cause, prev if i else 80, to_r,
             claims[0]["evidence_id"] if claims else None, None,
             json.dumps({"seed": True, "domain": domain})))
        prev = to_r
    conn.commit()
    conn.close()
    return {"seeded": True, "domain": domain, "files": 5, "timeline_points": [p[1] for p in timeline_pts]}


# ---------------- Red Team ----------------

@app.post("/decisions/{did}/redteam")
async def red_team(did: str):
    results = await redteam.run_redteam(did)
    drop = None
    if results:
        ev = state_svc.add_timeline_event(
            did, "red_team",
            f"red team: {sum(len(r.get('findings', [])) for r in results)} findings "
            f"({', '.join(r['critic'] for r in results)})")
        drop = ev
        from .services.history_service import maybe_autosave
        maybe_autosave(did, ev)
    return {"critics": results, "event": drop}


# ---------------- Chat ----------------

@app.post("/decisions/{did}/chat")
async def chat(did: str, body: ChatBody):
    try:
        return await chat_handler.chat(did, body.message)
    except ValueError as e:
        raise HTTPException(404, str(e))


@app.delete("/decisions/{did}/chat")
def clear_chat(did: str):
    conn = get_db()
    conn.execute("DELETE FROM chat_messages WHERE decision_id=?", (did,))
    conn.commit()
    conn.close()
    return {"cleared": True}


# ---------------- Exports ----------------

@app.get("/decisions/{did}/export/pdf")
def export_pdf(did: str):
    st = state_svc.build_state(did)
    if st is None:
        raise HTTPException(404, "decision not found")
    return FileResponse(exporters.export_pdf(st), filename="VERDICT_Decision_Audit.pdf",
                        media_type="application/pdf")


@app.get("/decisions/{did}/export/xlsx")
def export_xlsx(did: str):
    st = state_svc.build_state(did)
    if st is None:
        raise HTTPException(404, "decision not found")
    return FileResponse(exporters.export_xlsx(st), filename="VERDICT_Decision_Audit.xlsx",
                        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")


@app.get("/decisions/{did}/export/md")
def export_md(did: str, response_class=PlainTextResponse):
    st = state_svc.build_state(did)
    if st is None:
        raise HTTPException(404, "decision not found")
    return PlainTextResponse(exporters.export_md(st), media_type="text/markdown",
                             headers={"Content-Disposition": "attachment; filename=VERDICT_Audit.md"})


@app.get("/decisions/{did}/export/csv")
def export_csv(did: str):
    st = state_svc.build_state(did)
    if st is None:
        raise HTTPException(404, "decision not found")
    return PlainTextResponse(exporters.export_csv(st), media_type="text/csv",
                             headers={"Content-Disposition": "attachment; filename=VERDICT_Audit.csv"})


# ---------------- BYOK settings ----------------

@app.get("/settings/providers")
def providers():
    return provider_router.get_provider_status()


@app.get("/settings/keys")
def keys():
    return provider_router.list_api_keys()


@app.post("/settings/keys")
async def save_key(provider: str, api_key: str, base_url: str = None, model: str = None,
                   custom_headers: dict = None):
    if provider not in provider_router.PROVIDERS:
        raise HTTPException(400, "unknown provider")
    base = base_url or provider_router.PROVIDERS[provider]["base_url"]
    test = await provider_router.test_connection(base, api_key, custom_headers)
    saved = provider_router.save_api_key("demo", provider, api_key, base_url or
                                         (None if provider != "custom" else base), model, custom_headers,
                                         test["is_valid"])
    return {"saved": saved, "test": {**test, "models": (test.get("models") or [])[:20]}}
    # plain key never returned; stored Fernet-encrypted


@app.delete("/settings/keys/{key_id}")
def delete_key(key_id: str):
    provider_router.delete_api_key("demo", key_id)
    return {"deleted": key_id}


@app.post("/settings/test")
async def test_settings(base_url: str, api_key: str, custom_headers: dict = None):
    return await provider_router.test_connection(base_url, api_key, custom_headers)


# ---------------- System Endpoints ----------------

# Root ping endpoint
@app.get("/", status_code=status.HTTP_200_OK, tags=["System"])
async def root_ping():
    return JSONResponse(
        status_code=status.HTTP_200_OK,
        content={
            "status": "healthy",
            "service": "Verdict API",
            "message": "Service is active and responsive"
        }
    )


# Explicit health check endpoint
@app.get("/health", status_code=status.HTTP_200_OK, tags=["System"])
async def health_check():
    return JSONResponse(
        status_code=status.HTTP_200_OK,
        content={"status": "ok"}
    )


# ---------------- Static SPA Serving (Production) ----------------
from fastapi.staticfiles import StaticFiles

_FRONTEND_DIST = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "frontend", "dist")

if os.path.exists(_FRONTEND_DIST):
    _assets_dir = os.path.join(_FRONTEND_DIST, "assets")
    if os.path.exists(_assets_dir):
        app.mount("/assets", StaticFiles(directory=_assets_dir), name="assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        if full_path in ("docs", "openapi.json", "redoc") or full_path.startswith("api/"):
            raise HTTPException(404, "Not found")
        file_path = os.path.join(_FRONTEND_DIST, full_path)
        if os.path.isfile(file_path):
            return FileResponse(file_path)
        return FileResponse(os.path.join(_FRONTEND_DIST, "index.html"))

