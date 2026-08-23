# VERDICT — Comprehensive Logging Service
# Dual storage: Rotating persistent disk files + SQLite queryable database table.
import json
import logging
from logging.handlers import RotatingFileHandler
import os
import time
import uuid

from ..db import get_db, new_id, now

LOGS_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "logs")
os.makedirs(LOGS_DIR, exist_ok=True)

APP_LOG_PATH = os.path.join(LOGS_DIR, "verdict.log")
ERROR_LOG_PATH = os.path.join(LOGS_DIR, "errors.log")

# Setup Python Standard File Handlers
logger = logging.getLogger("verdict")
logger.setLevel(logging.INFO)

if not logger.handlers:
    formatter = logging.Formatter(
        "[%(asctime)s] [%(levelname)s] [%(name)s] %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S"
    )

    # All logs handler (5MB, 3 backups)
    app_handler = RotatingFileHandler(APP_LOG_PATH, maxBytes=5 * 1024 * 1024, backupCount=3, encoding="utf-8")
    app_handler.setLevel(logging.INFO)
    app_handler.setFormatter(formatter)
    logger.addHandler(app_handler)

    # Errors only handler
    err_handler = RotatingFileHandler(ERROR_LOG_PATH, maxBytes=5 * 1024 * 1024, backupCount=3, encoding="utf-8")
    err_handler.setLevel(logging.ERROR)
    err_handler.setFormatter(formatter)
    logger.addHandler(err_handler)


def record_log(
    level: str,
    source: str,
    message: str,
    endpoint: str | None = None,
    method: str | None = None,
    status_code: int | None = None,
    duration_ms: float | None = None,
    trace_id: str | None = None,
    details: dict | None = None,
) -> dict:
    """Record a structured log event into SQLite and persistent rotating log files."""
    log_id = new_id("log")
    ts = now()
    level_upper = level.upper()
    trace_id = trace_id or f"tr_{uuid.uuid4().hex[:8]}"

    # Write to standard logger file
    log_msg = f"[{source}] [{trace_id}] {message}"
    if endpoint:
        log_msg += f" ({method or 'GET'} {endpoint} -> {status_code or 200} in {duration_ms or 0:.1f}ms)"
    
    if level_upper in ("ERROR", "CRITICAL"):
        logger.error(log_msg)
    elif level_upper == "WARNING":
        logger.warning(log_msg)
    else:
        logger.info(log_msg)

    # Persist to SQLite
    details_str = json.dumps(details) if details else None
    conn = None
    try:
        conn = get_db()
        conn.execute(
            """INSERT INTO system_logs (id, timestamp, level, source, message, endpoint, method,
               status_code, duration_ms, trace_id, details_json, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                log_id, ts, level_upper, source, message, endpoint, method,
                status_code, duration_ms, trace_id, details_str, ts
            )
        )
        conn.commit()
    except Exception as e:
        logger.error(f"Failed to persist log to SQLite: {e}")
    finally:
        if conn:
            try:
                conn.close()
            except Exception:
                pass

    return {
        "id": log_id,
        "timestamp": ts,
        "level": level_upper,
        "source": source,
        "message": message,
        "endpoint": endpoint,
        "method": method,
        "status_code": status_code,
        "duration_ms": duration_ms,
        "trace_id": trace_id,
        "details": details or {},
        "created_at": ts,
    }


def log_info(source: str, message: str, **kwargs) -> dict:
    return record_log("INFO", source, message, **kwargs)


def log_warning(source: str, message: str, **kwargs) -> dict:
    return record_log("WARNING", source, message, **kwargs)


def log_error(source: str, message: str, **kwargs) -> dict:
    return record_log("ERROR", source, message, **kwargs)


def log_audit(source: str, message: str, **kwargs) -> dict:
    return record_log("AUDIT", source, message, **kwargs)


def query_logs(
    limit: int = 100,
    offset: int = 0,
    level: str | None = None,
    source: str | None = None,
    search: str | None = None,
    start_time: float | None = None,
    end_time: float | None = None,
) -> dict:
    """Query logs with filters and pagination."""
    conn = get_db()
    where_clauses = []
    params = []

    if level and level.upper() != "ALL":
        where_clauses.append("level = ?")
        params.append(level.upper())

    if source and source.lower() != "all":
        where_clauses.append("source = ?")
        params.append(source.lower())

    if start_time:
        where_clauses.append("timestamp >= ?")
        params.append(start_time)

    if end_time:
        where_clauses.append("timestamp <= ?")
        params.append(end_time)

    if search:
        where_clauses.append("(message LIKE ? OR endpoint LIKE ? OR trace_id LIKE ? OR details_json LIKE ?)")
        term = f"%{search}%"
        params.extend([term, term, term, term])

    where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""

    # Total count
    count_row = conn.execute(f"SELECT COUNT(*) AS total FROM system_logs {where_sql}", params).fetchone()
    total = count_row["total"] if count_row else 0

    # Paginated rows
    query = f"""
        SELECT * FROM system_logs
        {where_sql}
        ORDER BY timestamp DESC
        LIMIT ? OFFSET ?
    """
    rows = conn.execute(query, [*params, limit, offset]).fetchall()
    conn.close()

    logs = []
    for r in rows:
        d = dict(r)
        if d.get("details_json"):
            try:
                d["details"] = json.loads(d["details_json"])
            except Exception:
                d["details"] = {}
        else:
            d["details"] = {}
        logs.append(d)

    return {
        "logs": logs,
        "total": total,
        "limit": limit,
        "offset": offset,
    }


def get_log_stats() -> dict:
    """Aggregate statistics for watchdog monitoring."""
    conn = get_db()
    current_ts = now()
    ts_5m = current_ts - 300
    ts_1h = current_ts - 3600
    ts_24h = current_ts - 86400

    total_logs = conn.execute("SELECT COUNT(*) as c FROM system_logs").fetchone()["c"]
    errors_5m = conn.execute("SELECT COUNT(*) as c FROM system_logs WHERE level IN ('ERROR','CRITICAL') AND timestamp >= ?", (ts_5m,)).fetchone()["c"]
    errors_1h = conn.execute("SELECT COUNT(*) as c FROM system_logs WHERE level IN ('ERROR','CRITICAL') AND timestamp >= ?", (ts_1h,)).fetchone()["c"]
    errors_24h = conn.execute("SELECT COUNT(*) as c FROM system_logs WHERE level IN ('ERROR','CRITICAL') AND timestamp >= ?", (ts_24h,)).fetchone()["c"]
    
    total_requests = conn.execute("SELECT COUNT(*) as c FROM system_logs WHERE endpoint IS NOT NULL").fetchone()["c"]
    avg_latency_row = conn.execute("SELECT AVG(duration_ms) as avg_ms FROM system_logs WHERE duration_ms IS NOT NULL AND timestamp >= ?", (ts_1h,)).fetchone()
    avg_latency = round(avg_latency_row["avg_ms"] or 0, 2) if avg_latency_row else 0.0

    by_level_rows = conn.execute("SELECT level, COUNT(*) as c FROM system_logs GROUP BY level").fetchall()
    by_level = {r["level"]: r["c"] for r in by_level_rows}

    by_source_rows = conn.execute("SELECT source, COUNT(*) as c FROM system_logs GROUP BY source").fetchall()
    by_source = {r["source"]: r["c"] for r in by_source_rows}

    conn.close()

    error_rate = round((errors_24h / max(total_requests, 1)) * 100, 2)

    return {
        "total_logs": total_logs,
        "total_requests": total_requests,
        "errors_5m": errors_5m,
        "errors_1h": errors_1h,
        "errors_24h": errors_24h,
        "error_rate_pct": error_rate,
        "avg_latency_ms": avg_latency,
        "by_level": by_level,
        "by_source": by_source,
    }


def clear_logs() -> dict:
    """Clear all system logs from database and record an audit entry."""
    conn = get_db()
    conn.execute("DELETE FROM system_logs")
    conn.commit()
    conn.close()
    
    # Record clear action
    log_audit("watchdog", "System logs were cleared by operator")
    return {"cleared": True, "timestamp": now()}
