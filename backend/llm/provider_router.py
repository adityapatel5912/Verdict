# VERDICT Nano — LLM provider router. OpenAI-compatible. BYOK (encrypted) > env fallback > custom URL.
import json
import os
import time
from pathlib import Path

import httpx
from dotenv import load_dotenv

from ..db import get_db, new_id, now, row_to_dict, rows_to_dicts
from ..security.encryption import decrypt_api_key, encrypt_api_key, mask_key

load_dotenv(Path(__file__).resolve().parent.parent.parent / ".env")

PROVIDERS = {
    "groq": {
        "label": "Groq",
        "base_url": "https://api.groq.com/openai/v1",
        "api_key_env": "GROQ_API_KEY",
        "models": ["openai/gpt-oss-120b", "qwen/qwen3.6-27b", "openai/gpt-oss-20b", "groq/compound-mini"],
        "default_model": "openai/gpt-oss-120b",
    },
    "nvidia": {
        "label": "Nvidia",
        "base_url": "https://integrate.api.nvidia.com/v1",
        "api_key_env": "NVIDIA_API_KEY",
        "models": ["meta/llama-3.3-70b-instruct", "deepseek-ai/deepseek-v4-flash-0731",
                   "mistralai/mistral-large-2-instruct", "meta/llama-3.1-8b-instruct"],
        "default_model": "meta/llama-3.3-70b-instruct",
    },
    "google": {
        "label": "Google",
        "base_url": "https://generativelanguage.googleapis.com/v1beta/openai",
        "api_key_env": "GOOGLE_API_KEY",
        "models": ["gemini-2.0-flash", "gemini-2.0-flash-lite"],
        "default_model": "gemini-2.0-flash",
    },
    "openrouter": {
        "label": "OpenRouter",
        "base_url": "https://openrouter.ai/api/v1",
        "api_key_env": "OPENROUTER_API_KEY",
        "models": ["dots-studio/dots-3-note-preview:free", "z-ai/glm-5.3",
                   "qwen/qwen3.8-27b"],
        "default_model": "dots-studio/dots-3-note-preview:free",
    },
    "custom": {
        "label": "Custom URL",
        "base_url": "http://localhost:11434/v1",
        "api_key_env": None,
        "models": [],
        "default_model": "",
    },
}

# circuit breaker: provider -> timestamp until which it is skipped after a failure
_BREAKER = {}


def _breaker_open(provider: str) -> bool:
    until = _BREAKER.get(provider, 0)
    return until > time.time()


def _trip_breaker(provider: str, seconds: int = 120):
    _BREAKER[provider] = time.time() + seconds


def reset_breakers():
    _BREAKER.clear()

# task -> preferred provider order
TASK_ROUTING = {
    "extract": ["groq", "nvidia", "openrouter", "google"],
    "redteam": ["groq", "nvidia", "openrouter", "google"],
    "chat": ["groq", "openrouter", "google", "nvidia"],
}


def _stored_key(user_id: str, provider: str):
    conn = get_db()
    row = conn.execute(
        "SELECT * FROM user_api_keys WHERE user_id=? AND provider=? AND is_valid=1",
        (user_id, provider)).fetchone()
    conn.close()
    return row_to_dict(row)


def resolve_credentials(user_id: str, provider: str, explicit: dict | None = None) -> dict | None:
    """Precedence: explicit request body > BYOK row (decrypted in memory) > system env > custom defaults."""
    if explicit and explicit.get("provider") == provider:
        return {
            "base_url": explicit.get("base_url") or PROVIDERS[provider]["base_url"],
            "api_key": explicit.get("api_key") or "",
            "model": explicit.get("model") or PROVIDERS[provider]["default_model"],
            "headers": explicit.get("custom_headers") or {},
            "source": "explicit",
        }
    row = _stored_key(user_id, provider)
    if row:
        key = decrypt_api_key(row["encrypted_key"])
        if key:
            return {
                "base_url": row.get("base_url") or PROVIDERS[provider]["base_url"],
                "api_key": key,
                "model": row.get("model") or PROVIDERS[provider]["default_model"],
                "headers": row.get("custom_headers") or {},
                "source": "byok",
            }
    env_name = PROVIDERS[provider]["api_key_env"]
    if env_name and os.environ.get(env_name):
        return {
            "base_url": PROVIDERS[provider]["base_url"],
            "api_key": os.environ[env_name],
            "model": PROVIDERS[provider]["default_model"],
            "headers": {},
            "source": "env",
        }
    if provider == "custom":
        base = os.environ.get("VERDICT_CUSTOM_BASE_URL", "http://localhost:11434/v1")
        return {
            "base_url": base,
            "api_key": os.environ.get("VERDICT_CUSTOM_API_KEY", "ollama"),
            "model": os.environ.get("VERDICT_CUSTOM_MODEL", "llama3.2"),
            "headers": {},
            "source": "custom_env",
        }
    return None


def touch_last_used(user_id: str, provider: str):
    conn = get_db()
    conn.execute("UPDATE user_api_keys SET last_used_at=? WHERE user_id=? AND provider=?",
                 (now(), user_id, provider))
    conn.commit()
    conn.close()


async def call_llm(task: str, messages: list, json_mode: bool = False, tools: list | None = None,
                   user_id: str = "demo", temperature: float = 0.2) -> dict:
    """Try providers in task order (circuit breaker skips recently-failed ones).
    Returns {content, tool_calls, provider, model}. Raises RuntimeError if none."""
    errors = []
    for provider in TASK_ROUTING.get(task, ["groq", "nvidia", "openrouter", "google"]):
        if _breaker_open(provider):
            errors.append(f"{provider}: circuit breaker open")
            continue
        creds = resolve_credentials(user_id, provider)
        if not creds or not creds.get("model"):
            continue
        try:
            async with httpx.AsyncClient(timeout=30) as client:
                headers = {"Authorization": f"Bearer {creds['api_key']}", **(creds.get("headers") or {})}
                body = {"model": creds["model"], "messages": messages, "temperature": temperature}
                if json_mode:
                    body["response_format"] = {"type": "json_object"}
                if tools:
                    body["tools"] = tools
                    body["tool_choice"] = "auto"
                resp = await client.post(f"{creds['base_url'].rstrip('/')}/chat/completions",
                                         headers=headers, json=body)
                if resp.status_code != 200:
                    errors.append(f"{provider}: HTTP {resp.status_code}")
                    _trip_breaker(provider)
                    continue
                data = resp.json()
                choice = data["choices"][0]["message"]
                if creds["source"] == "byok":
                    touch_last_used(user_id, provider)
                return {
                    "content": choice.get("content") or "",
                    "tool_calls": choice.get("tool_calls") or [],
                    "provider": provider,
                    "model": creds["model"],
                }
        except Exception as e:  # noqa: BLE001 — provider fallback chain
            errors.append(f"{provider}: {type(e).__name__}")
            _trip_breaker(provider)
    raise RuntimeError(f"No LLM provider available. Tried: {'; '.join(errors) if errors else 'no credentials configured'}")


async def test_connection(base_url: str, api_key: str, custom_headers: dict | None = None) -> dict:
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            headers = {"Authorization": f"Bearer {api_key}", **(custom_headers or {})}
            resp = await client.get(f"{base_url.rstrip('/')}/models", headers=headers)
            if resp.status_code == 200:
                models = [m.get("id") for m in resp.json().get("data", [])][:40]
                return {"is_valid": True, "models": models}
            return {"is_valid": False, "error": f"HTTP {resp.status_code}"}
    except Exception as e:  # noqa: BLE001
        return {"is_valid": False, "error": str(type(e).__name__)}


def save_api_key(user_id: str, provider: str, api_key: str, base_url: str | None,
                 model: str | None, custom_headers: dict | None, is_valid: bool) -> dict:
    conn = get_db()
    kid = new_id("key")
    conn.execute(
        """INSERT INTO user_api_keys (id,user_id,provider,base_url,model,custom_headers_json,
           encrypted_key,key_mask,is_valid,last_validated_at,created_at)
           VALUES (?,?,?,?,?,?,?,?,?,1,?)
           ON CONFLICT(user_id,provider) DO UPDATE SET
             base_url=excluded.base_url, model=excluded.model,
             custom_headers_json=excluded.custom_headers_json,
             encrypted_key=excluded.encrypted_key, key_mask=excluded.key_mask,
             is_valid=excluded.is_valid, last_validated_at=excluded.last_validated_at""",
        (kid, user_id, provider, base_url, model,
         json.dumps(custom_headers or {}), encrypt_api_key(api_key), mask_key(api_key),
         is_valid, now()))
    conn.commit()
    conn.close()
    return list_api_keys(user_id, provider)[0]


def list_api_keys(user_id: str = "demo", provider: str | None = None):
    conn = get_db()
    if provider:
        rows = conn.execute("SELECT * FROM user_api_keys WHERE user_id=? AND provider=? ORDER BY created_at",
                            (user_id, provider)).fetchall()
    else:
        rows = conn.execute("SELECT * FROM user_api_keys WHERE user_id=? ORDER BY created_at",
                            (user_id,)).fetchall()
    conn.close()
    out = []
    for r in rows_to_dicts(rows):
        out.append({
            "id": r["id"], "provider": r["provider"], "base_url": r["base_url"],
            "model": r["model"], "custom_headers": r.get("custom_headers") or {},
            "key_mask": r["key_mask"], "is_valid": bool(r["is_valid"]),
            "last_validated_at": r.get("last_validated_at"), "last_used_at": r.get("last_used_at"),
            "encrypted_at_rest": True,
        })
    return out


def delete_api_key(user_id: str, key_id: str):
    conn = get_db()
    conn.execute("DELETE FROM user_api_keys WHERE user_id=? AND id=?", (user_id, key_id))
    conn.commit()
    conn.close()


def get_provider_status(user_id: str = "demo") -> dict:
    """Which providers have working credentials (BYOK or env). Never exposes keys."""
    status = {}
    for pid, p in PROVIDERS.items():
        creds = resolve_credentials(user_id, pid)
        row = _stored_key(user_id, pid)
        status[pid] = {
            "label": p["label"], "base_url": p["base_url"], "models": p["models"],
            "default_model": p["default_model"],
            "has_byok": row is not None,
            "has_env": bool(p["api_key_env"] and os.environ.get(p["api_key_env"])),
            "key_mask": row["key_mask"] if row else (mask_key(os.environ[p["api_key_env"]]) if p.get("api_key_env") and os.environ.get(p["api_key_env"]) else None),
            "available": creds is not None,
        }
    return status
