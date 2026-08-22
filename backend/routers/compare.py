# VERDICT Nano — Model Performance Compare. Same extraction task across configured BYOK/env
# providers in parallel (asyncio.gather). Measures latency, claim count, provenance accuracy.
import asyncio
import json
import re
import time

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from ..db import get_db, new_id, now, row_to_dict
from ..ingestion.parsers import parse_pages
from ..llm import system_prompts as sp
from ..llm.provider_router import PROVIDERS, resolve_credentials

router = APIRouter(prefix="/compare", tags=["compare"])


class CompareBody(BaseModel):
    decision_id: str
    evidence_id: str


# indicative per-1M-token pricing (USD) for cost estimation — honest approximation, labeled as such
PRICING = {"groq": 0.6, "nvidia": 0.6, "google": 0.15, "openrouter": 0.0, "custom": 0.0}


async def run_one(decision_id: str, evidence_id: str, provider: str) -> dict:
    creds = resolve_credentials("demo", provider)
    if not creds or not creds.get("model"):
        return None
    conn = get_db()
    ev = conn.execute("SELECT * FROM evidence WHERE id=? AND decision_id=?",
                      (evidence_id, decision_id)).fetchone()
    conn.close()
    if not ev:
        raise HTTPException(404, "evidence not found")
    pages = parse_pages(ev["storage_path"], ev["type"])
    excerpt = "\n".join((f"[p.{p['page'] or p['sheet']}]" + p["text"][:600]) for p in pages[:8])[:4000]
    messages = [
        {"role": "system", "content": sp.GLOBAL_ANTI_FAKING + "\n\n" + sp.EXTRACTION_PROMPT},
        {"role": "user", "content": sp.wrap_evidence_as_data(excerpt)},
    ]
    t0 = time.perf_counter()
    error = None
    claims = []
    try:
        import httpx
        async with httpx.AsyncClient(timeout=10) as client:
            headers = {"Authorization": f"Bearer {creds['api_key']}", **(creds.get("headers") or {})}
            resp = await client.post(
                f"{creds['base_url'].rstrip('/')}/chat/completions", headers=headers,
                json={"model": creds["model"], "messages": messages, "temperature": 0.1,
                      "response_format": {"type": "json_object"}})
            if resp.status_code == 200:
                data = resp.json()
                content = data["choices"][0]["message"].get("content") or "[]"
                usage = data.get("usage", {})
                parsed = json.loads(re.sub(r"^```(json)?|```$", "", content.strip(),
                                           flags=re.MULTILINE))
                if isinstance(parsed, dict):
                    parsed = parsed.get("claims") or parsed.get("data") or []
                claims = [c for c in parsed if isinstance(c, dict) and c.get("text")]
                tokens = (usage.get("completion_tokens") or 0) + (usage.get("prompt_tokens") or 0)
            else:
                error, tokens = f"HTTP {resp.status_code}", 0
    except Exception as e:  # noqa: BLE001
        error, tokens = type(e).__name__, 0
    elapsed_ms = round((time.perf_counter() - t0) * 1000)
    with_page = sum(1 for c in claims if c.get("page") or c.get("sheet"))
    accuracy = round(with_page / len(claims) * 100, 1) if claims else 0.0
    cost = round(tokens / 1_000_000 * PRICING.get(provider, 0.0), 5)
    return {
        "provider": provider,
        "label": PROVIDERS[provider]["label"],
        "model": creds["model"],
        "response_time_ms": elapsed_ms,
        "claims_extracted": len(claims),
        "assumptions_generated": sum(1 for c in claims if re.search(
            r"(?i)cost|rate|kwh|yield|payback|maintenance|lifespan", str(c.get("text")))),
        "tokens": tokens,
        "cost_usd": cost,
        "accuracy_pct": accuracy,
        "error": error,
    }


@router.post("/run")
async def run(body: CompareBody):
    providers = ["groq", "nvidia", "google", "openrouter"]
    tasks = [run_one(body.decision_id, body.evidence_id, p) for p in providers]
    results = [r for r in await asyncio.gather(*tasks, return_exceptions=False) if r]
    if not results:
        raise HTTPException(400, "No providers configured — add a key in Settings (BYOK).")
    ok = [r for r in results if not r["error"]]
    fastest = min(ok, key=lambda r: r["response_time_ms"]) if ok else None
    accurate = max(ok, key=lambda r: (r["accuracy_pct"], r["claims_extracted"])) if ok else None
    out = {
        "results": results,
        "winner_fastest": ({"model": fastest["model"], "label": fastest["label"],
                            "ms": fastest["response_time_ms"]} if fastest else None),
        "winner_accurate": ({"model": accurate["model"], "label": accurate["label"],
                             "accuracy": accurate["accuracy_pct"]} if accurate else None),
        "note": "Same extraction prompt + document across providers in parallel (asyncio.gather). "
                "Cost is estimated from token usage × indicative pricing.",
    }
    conn = get_db()
    conn.execute(
        "INSERT INTO model_compare_runs (id,decision_id,evidence_id,results_json,created_at)"
        " VALUES (?,?,?,?,?)",
        (new_id("cmp"), body.decision_id, body.evidence_id, json.dumps(out), now()))
    conn.commit()
    conn.close()
    return out
