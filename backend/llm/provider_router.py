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
    "openai": {
        "label": "OpenAI",
        "base_url": "https://api.openai.com/v1",
        "api_key_env": "OPENAI_API_KEY",
        "models": ["gpt-4o-mini", "gpt-4o", "o3-mini", "gpt-3.5-turbo"],
        "default_model": "gpt-4o-mini",
    },
    "deepseek": {
        "label": "DeepSeek",
        "base_url": "https://api.deepseek.com/v1",
        "api_key_env": "DEEPSEEK_API_KEY",
        "models": ["deepseek-chat", "deepseek-reasoner"],
        "default_model": "deepseek-chat",
    },
    "groq": {
        "label": "Groq",
        "base_url": "https://api.groq.com/openai/v1",
        "api_key_env": "GROQ_API_KEY",
        "models": ["openai/gpt-oss-120b", "llama-3.3-70b-versatile", "qwen/qwen3.6-27b", "llama3-8b-8192"],
        "default_model": "openai/gpt-oss-120b",
    },
    "openrouter": {
        "label": "OpenRouter",
        "base_url": "https://openrouter.ai/api/v1",
        "api_key_env": "OPENROUTER_API_KEY",
        "models": ["meta-llama/llama-3.1-8b-instruct:free", "google/gemma-2-9b-it:free", "dots-studio/dots-3-note-preview:free", "qwen/qwen3.8-27b"],
        "default_model": "meta-llama/llama-3.1-8b-instruct:free",
    },
    "nvidia": {
        "label": "Nvidia NIM",
        "base_url": "https://integrate.api.nvidia.com/v1",
        "api_key_env": "NVIDIA_API_KEY",
        "models": ["meta/llama-3.3-70b-instruct", "deepseek-ai/deepseek-v4-flash-0731", "mistralai/mistral-large-2-instruct"],
        "default_model": "meta/llama-3.3-70b-instruct",
    },
    "google": {
        "label": "Google Gemini (OpenAI-compat)",
        "base_url": "https://generativelanguage.googleapis.com/v1beta/openai",
        "api_key_env": "GOOGLE_API_KEY",
        "models": ["gemini-2.0-flash", "gemini-2.0-flash-lite"],
        "default_model": "gemini-2.0-flash",
    },
    "together": {
        "label": "Together AI",
        "base_url": "https://api.together.xyz/v1",
        "api_key_env": "TOGETHER_API_KEY",
        "models": ["meta-llama/Meta-Llama-3.1-70B-Instruct-Turbo", "meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo"],
        "default_model": "meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo",
    },
    "mistral": {
        "label": "Mistral AI",
        "base_url": "https://api.mistral.ai/v1",
        "api_key_env": "MISTRAL_API_KEY",
        "models": ["mistral-small-latest", "mistral-large-latest", "open-mistral-7b"],
        "default_model": "mistral-small-latest",
    },
    "ollama": {
        "label": "Ollama Local (FREE)",
        "base_url": "http://localhost:11434/v1",
        "api_key_env": None,
        "models": ["llama3.2:3b", "mistral:7b", "qwen2.5:7b", "llama3.1:8b"],
        "default_model": "llama3.2:3b",
    },
    "custom": {
        "label": "Custom OpenAI-Compatible Endpoint",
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
    "extract": ["openai", "deepseek", "groq", "openrouter", "nvidia", "google", "together", "ollama", "custom"],
    "redteam": ["openai", "deepseek", "groq", "openrouter", "nvidia", "google", "together", "ollama", "custom"],
    "chat": ["openai", "deepseek", "groq", "openrouter", "google", "nvidia", "together", "ollama", "custom"],
}


def _stored_key(user_id: str, provider: str):
    conn = get_db()
    row = conn.execute(
        "SELECT * FROM user_api_keys WHERE user_id=? AND provider=? AND is_valid=1",
        (user_id, provider)).fetchone()
    conn.close()
    return row_to_dict(row)


def get_user_configured_providers(user_id: str) -> list[str]:
    """Return all providers for which the user has stored a valid BYOK key."""
    conn = get_db()
    rows = conn.execute(
        "SELECT provider FROM user_api_keys WHERE user_id=? AND is_valid=1 ORDER BY last_used_at DESC, created_at DESC",
        (user_id,)).fetchall()
    conn.close()
    return [r["provider"] for r in rows if r["provider"] in PROVIDERS]


def resolve_credentials(user_id: str, provider: str, explicit: dict | None = None) -> dict | None:
    """Precedence: explicit request body > BYOK row (decrypted in memory) > system env > custom defaults."""
    prov_cfg = PROVIDERS.get(provider, PROVIDERS["custom"])
    if explicit and explicit.get("provider") == provider:
        return {
            "base_url": explicit.get("base_url") or prov_cfg["base_url"],
            "api_key": explicit.get("api_key") or "",
            "model": explicit.get("model") or prov_cfg["default_model"],
            "headers": explicit.get("custom_headers") or {},
            "source": "explicit",
        }
    row = _stored_key(user_id, provider)
    if row:
        key = decrypt_api_key(row["encrypted_key"])
        if key:
            return {
                "base_url": row.get("base_url") or prov_cfg["base_url"],
                "api_key": key,
                "model": row.get("model") or prov_cfg["default_model"],
                "headers": json.loads(row.get("custom_headers_json") or "{}") if isinstance(row.get("custom_headers_json"), str) else (row.get("custom_headers") or {}),
                "source": "byok",
            }
    env_name = prov_cfg.get("api_key_env")
    if env_name and os.environ.get(env_name):
        return {
            "base_url": prov_cfg["base_url"],
            "api_key": os.environ[env_name],
            "model": prov_cfg["default_model"],
            "headers": {},
            "source": "env",
        }
    if provider in ("custom", "ollama") and os.environ.get("VERDICT_CUSTOM_BASE_URL"):
        return {
            "base_url": os.environ["VERDICT_CUSTOM_BASE_URL"],
            "api_key": os.environ.get("VERDICT_CUSTOM_API_KEY", "ollama"),
            "model": os.environ.get("VERDICT_CUSTOM_MODEL", prov_cfg["default_model"] or "llama3.2"),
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
    """Try providers in priority order: user BYOK keys FIRST > task fallback order.
    Returns {content, tool_calls, provider, model}. Falls back safely."""
    errors = []
    
    # Priority: User BYOK keys first, then standard routing
    byok_providers = get_user_configured_providers(user_id)
    standard_order = TASK_ROUTING.get(task, ["openai", "deepseek", "groq", "openrouter", "google"])
    
    # Ordered unique provider list
    provider_chain = []
    for p in byok_providers + standard_order:
        if p not in provider_chain and p in PROVIDERS:
            provider_chain.append(p)

    for provider in provider_chain:
        if _breaker_open(provider):
            errors.append(f"{provider}: circuit breaker open")
            continue
        creds = resolve_credentials(user_id, provider)
        if not creds or not creds.get("model"):
            continue
        try:
            async with httpx.AsyncClient(timeout=25) as client:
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
                    _trip_breaker(provider, seconds=30)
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
            _trip_breaker(provider, seconds=30)

    # Fallback to Free LLMs module
    from .free_llms import call_free_llm
    try:
        free_res = await call_free_llm(messages, temperature=temperature, json_mode=json_mode, user_id=user_id)
        if free_res.get("content"):
            return {
                "content": free_res["content"],
                "tool_calls": [],
                "provider": free_res.get("provider", "free_llm"),
                "model": free_res.get("model", "free_model"),
            }
    except Exception as e:
        errors.append(f"FreeLLM: {type(e).__name__}")

    raise RuntimeError(f"No LLM provider available. Tried: {'; '.join(errors) if errors else 'no credentials configured'}")


async def test_connection(base_url: str, api_key: str, custom_headers: dict | None = None, model: str | None = None) -> dict:
    """Test connection with GET /models, Ollama /api/tags, and fallback to POST /chat/completions ping."""
    clean_url = (base_url or "https://api.openai.com/v1").rstrip('/')
    effective_key = api_key or ("ollama" if "localhost" in clean_url or "127.0.0.1" in clean_url else "")
    headers = {"Authorization": f"Bearer {effective_key}", **(custom_headers or {})}
    
    # 1. Try standard OpenAI-compatible GET /models
    try:
        async with httpx.AsyncClient(timeout=8) as client:
            resp = await client.get(f"{clean_url}/models", headers=headers)
            if resp.status_code == 200:
                data = resp.json()
                models = [m.get("id") for m in data.get("data", []) if isinstance(m, dict) and m.get("id")][:40]
                if models:
                    return {"is_valid": True, "models": models}
    except Exception:
        pass

    # 1b. If Ollama local, try native Ollama /api/tags
    if "localhost" in clean_url or "127.0.0.1" in clean_url or "11434" in clean_url:
        try:
            root_url = clean_url.replace("/v1", "")
            async with httpx.AsyncClient(timeout=5) as client:
                resp = await client.get(f"{root_url}/api/tags")
                if resp.status_code == 200:
                    data = resp.json()
                    models = [m.get("name") for m in data.get("models", []) if isinstance(m, dict) and m.get("name")][:40]
                    if models:
                        return {"is_valid": True, "models": models}
        except Exception:
            pass

    # 2. Try minimal POST /chat/completions ping
    test_model = model or ("llama3.2:3b" if "11434" in clean_url or "localhost" in clean_url else "gpt-4o-mini")
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.post(
                f"{clean_url}/chat/completions",
                headers=headers,
                json={
                    "model": test_model,
                    "messages": [{"role": "user", "content": "ping"}],
                    "max_tokens": 1
                }
            )
            if resp.status_code in (200, 201):
                return {"is_valid": True, "models": [test_model]}
            elif resp.status_code == 401:
                return {"is_valid": False, "error": "Invalid API Key (HTTP 401 Unauthorized)"}
            elif resp.status_code == 404:
                return {"is_valid": False, "error": f"Endpoint not found: {clean_url}/chat/completions (HTTP 404)"}
            else:
                return {"is_valid": False, "error": f"HTTP {resp.status_code}: {resp.text[:120]}"}
    except Exception as e:
        return {"is_valid": False, "error": f"Connection error: {type(e).__name__}"}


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
