# VERDICT Nano — SQLite data layer
import json
import os
import sqlite3
import time
import uuid

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "verdict.db")

SCHEMA = """
CREATE TABLE IF NOT EXISTS decisions (
  id TEXT PRIMARY KEY,
  question TEXT NOT NULL,
  created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS evidence (
  id TEXT PRIMARY KEY,
  decision_id TEXT NOT NULL,
  filename TEXT NOT NULL,
  type TEXT NOT NULL,
  size INTEGER NOT NULL,
  storage_path TEXT NOT NULL,
  pages INTEGER,
  sheets INTEGER,
  uploaded_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS claims (
  id TEXT PRIMARY KEY,
  decision_id TEXT NOT NULL,
  evidence_id TEXT NOT NULL,
  page INTEGER,
  sheet TEXT,
  text TEXT NOT NULL,
  numbers_json TEXT NOT NULL DEFAULT '[]',
  method TEXT NOT NULL DEFAULT 'regex',
  confidence REAL NOT NULL DEFAULT 0.5,
  created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS assumptions (
  id TEXT PRIMARY KEY,
  decision_id TEXT NOT NULL,
  statement TEXT NOT NULL,
  source_claim_id TEXT,
  variable TEXT,
  value REAL,
  status TEXT NOT NULL DEFAULT 'unverified',
  note TEXT,
  created_at REAL NOT NULL,
  updated_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS model_inputs (
  decision_id TEXT NOT NULL,
  variable TEXT NOT NULL,
  value REAL NOT NULL,
  updated_at REAL NOT NULL,
  PRIMARY KEY (decision_id, variable)
);
CREATE TABLE IF NOT EXISTS timeline_events (
  id TEXT PRIMARY KEY,
  decision_id TEXT NOT NULL,
  ts REAL NOT NULL,
  type TEXT NOT NULL,
  cause TEXT NOT NULL,
  from_robustness REAL,
  to_robustness REAL NOT NULL,
  source_id TEXT,
  assumption_id TEXT,
  meta_json TEXT
);
CREATE TABLE IF NOT EXISTS reality_checks (
  id TEXT PRIMARY KEY,
  decision_id TEXT NOT NULL,
  assumption_id TEXT NOT NULL,
  variable TEXT,
  old_value REAL,
  new_value REAL,
  source_note TEXT NOT NULL,
  created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS redteam_runs (
  id TEXT PRIMARY KEY,
  decision_id TEXT NOT NULL,
  critic TEXT NOT NULL,
  finding_json TEXT NOT NULL,
  method TEXT NOT NULL DEFAULT 'llm',
  created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS chat_messages (
  id TEXT PRIMARY KEY,
  decision_id TEXT NOT NULL,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  tool_calls_json TEXT,
  created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS user_api_keys (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL DEFAULT 'demo',
  provider TEXT NOT NULL,
  base_url TEXT,
  model TEXT,
  custom_headers_json TEXT,
  encrypted_key TEXT NOT NULL,
  key_mask TEXT NOT NULL,
  is_valid INTEGER NOT NULL DEFAULT 0,
  last_validated_at REAL,
  last_used_at REAL,
  created_at REAL NOT NULL,
  UNIQUE(user_id, provider)
);
CREATE TABLE IF NOT EXISTS decision_history (
  id TEXT PRIMARY KEY,
  decision_id TEXT NOT NULL,
  timestamp REAL NOT NULL,
  title TEXT NOT NULL,
  robustness_score INTEGER,
  coverage TEXT,
  decision_yes_no TEXT,
  timeline_events TEXT NOT NULL,
  assumptions TEXT NOT NULL,
  what_would_change_mind TEXT,
  hash TEXT NOT NULL,
  auto INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS branches (
  id TEXT PRIMARY KEY,
  decision_id TEXT NOT NULL,
  name TEXT NOT NULL,
  overrides_json TEXT NOT NULL,
  result_json TEXT,
  created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS evidence_gaps (
  id TEXT PRIMARY KEY,
  decision_id TEXT NOT NULL,
  question TEXT NOT NULL,
  assumption_id TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  tavily_query TEXT,
  tavily_result TEXT,
  verified_value REAL,
  source_url TEXT,
  created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS shared_audits (
  token TEXT PRIMARY KEY,
  decision_id TEXT NOT NULL,
  hash TEXT NOT NULL,
  snapshot TEXT NOT NULL,
  include_files INTEGER NOT NULL DEFAULT 0,
  expiry REAL,
  view_count INTEGER NOT NULL DEFAULT 0,
  created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS model_compare_runs (
  id TEXT PRIMARY KEY,
  decision_id TEXT NOT NULL,
  evidence_id TEXT,
  results_json TEXT NOT NULL,
  created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS system_logs (
  id TEXT PRIMARY KEY,
  timestamp REAL NOT NULL,
  level TEXT NOT NULL,
  source TEXT NOT NULL,
  message TEXT NOT NULL,
  endpoint TEXT,
  method TEXT,
  status_code INTEGER,
  duration_ms REAL,
  trace_id TEXT,
  details_json TEXT,
  created_at REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_logs_timestamp ON system_logs(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_logs_level ON system_logs(level);
"""


def get_db() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=30.0, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA busy_timeout=30000")
    conn.execute("PRAGMA synchronous=NORMAL")
    return conn


def init_db():
    conn = get_db()
    conn.executescript(SCHEMA)
    conn.commit()
    conn.close()


def new_id(prefix: str) -> str:
    return f"{prefix}_{uuid.uuid4().hex[:10]}"


def now() -> float:
    return time.time()


def row_to_dict(row) -> dict:
    if row is None:
        return None
    d = dict(row)
    for k in list(d.keys()):
        if k.endswith("_json") and d[k] is not None:
            d[k.replace("_json", "")] = json.loads(d[k])
    return d


def rows_to_dicts(rows) -> list:
    return [row_to_dict(r) for r in rows]
