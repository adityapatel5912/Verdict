# VERDICT — Watchdog & Logging API Router
import os
from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import FileResponse
from pydantic import BaseModel

from ..services import logging_service, watchdog_service

router = APIRouter(prefix="/watchdog", tags=["watchdog"])


class ClientLogBody(BaseModel):
    level: str = "ERROR"
    source: str = "frontend"
    message: str
    endpoint: str | None = None
    stack: str | None = None
    details: dict | None = None


@router.get("/status")
def get_status():
    """Real-time system health and watchdog status."""
    return watchdog_service.get_system_health()


@router.get("/logs")
def get_logs(
    limit: int = Query(50, ge=1, le=500),
    offset: int = Query(0, ge=0),
    level: str | None = None,
    source: str | None = None,
    search: str | None = None,
    start_time: float | None = None,
    end_time: float | None = None,
):
    """Query logs with filtering, search, and pagination."""
    return logging_service.query_logs(
        limit=limit,
        offset=offset,
        level=level,
        source=source,
        search=search,
        start_time=start_time,
        end_time=end_time,
    )


@router.get("/stats")
def get_stats():
    """Aggregated logging & error telemetry statistics."""
    return logging_service.get_log_stats()


@router.post("/client-log")
def record_client_log(body: ClientLogBody):
    """Ingest frontend unhandled errors, network failures, and telemetry."""
    details = body.details or {}
    if body.stack:
        details["stack_trace"] = body.stack

    log_entry = logging_service.record_log(
        level=body.level,
        source=body.source,
        message=body.message,
        endpoint=body.endpoint,
        details=details,
    )
    return {"recorded": True, "log": log_entry}


@router.delete("/logs")
def clear_all_logs():
    """Clear database logs."""
    return logging_service.clear_logs()


@router.get("/download")
def download_log_file(kind: str = Query("all", pattern="^(all|errors)$")):
    """Download rotating log file from server disk."""
    path = logging_service.ERROR_LOG_PATH if kind == "errors" else logging_service.APP_LOG_PATH
    if not os.path.exists(path):
        with open(path, "w", encoding="utf-8") as f:
            f.write("# VERDICT Nano log file initialized\n")
    filename = "verdict_errors.log" if kind == "errors" else "verdict.log"
    return FileResponse(path, filename=filename, media_type="text/plain")


@router.post("/trigger-test-error")
def trigger_test_error(message: str = "Watchdog validation test error"):
    """Intentionally trigger an error to verify that the watchdog captures and records it."""
    logging_service.log_error(
        source="watchdog",
        message=f"Operator triggered test error: {message}",
        details={"test_trigger": True, "intentional": True},
    )
    return {
        "triggered": True,
        "message": f"Test error recorded: {message}. Check the Watchdog logs!",
    }
