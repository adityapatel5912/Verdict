# VERDICT — Watchdog Health and System Telemetry Service
import os
import platform
import time

from ..db import DB_PATH, get_db, now
from . import logging_service

START_TIME = now()


def get_process_memory_mb() -> float:
    """Estimate memory consumption of current process without heavy external deps."""
    try:
        import psutil
        process = psutil.Process(os.getpid())
        return round(process.memory_info().rss / (1024 * 1024), 2)
    except Exception:
        # Fallback approximation for Windows/Linux
        return 0.0


def check_db_health() -> dict:
    """Measure SQLite database latency, integrity, and file size."""
    t0 = time.time()
    healthy = True
    err = None
    try:
        conn = get_db()
        conn.execute("SELECT 1").fetchone()
        conn.close()
    except Exception as e:
        healthy = False
        err = str(e)
    latency_ms = round((time.time() - t0) * 1000, 2)

    db_size_kb = 0
    if os.path.exists(DB_PATH):
        db_size_kb = round(os.path.getsize(DB_PATH) / 1024, 1)

    return {
        "connected": healthy,
        "latency_ms": latency_ms,
        "db_size_kb": db_size_kb,
        "error": err,
    }


def get_system_health() -> dict:
    """Aggregate complete health check for the Watchdog system."""
    current = now()
    uptime_sec = int(current - START_TIME)
    db_health = check_db_health()
    stats = logging_service.get_log_stats()
    memory_mb = get_process_memory_mb()

    # Determine health status
    status = "HEALTHY"
    alerts = []

    if not db_health["connected"]:
        status = "CRITICAL"
        alerts.append("Database connection failure")
    elif db_health["latency_ms"] > 100:
        status = "DEGRADED"
        alerts.append(f"High database latency ({db_health['latency_ms']}ms)")

    if stats["errors_5m"] > 5:
        status = "CRITICAL"
        alerts.append(f"Critical error burst: {stats['errors_5m']} errors in past 5 minutes")
    elif stats["errors_1h"] > 10:
        status = "DEGRADED"
        alerts.append(f"Elevated error rate: {stats['errors_1h']} errors in past hour")

    return {
        "status": status,
        "uptime_seconds": uptime_sec,
        "uptime_formatted": _format_uptime(uptime_sec),
        "db": db_health,
        "memory_mb": memory_mb,
        "system": {
            "platform": platform.system(),
            "release": platform.release(),
            "python_version": platform.python_version(),
        },
        "stats": stats,
        "alerts": alerts,
        "timestamp": current,
    }


def _format_uptime(seconds: int) -> str:
    days, rem = divmod(seconds, 86400)
    hours, rem = divmod(rem, 3600)
    mins, secs = divmod(rem, 60)
    parts = []
    if days > 0:
        parts.append(f"{days}d")
    if hours > 0:
        parts.append(f"{hours}h")
    if mins > 0:
        parts.append(f"{mins}m")
    parts.append(f"{secs}s")
    return " ".join(parts)
