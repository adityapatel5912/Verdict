# VERDICT — Free LLM Client & Fallback Chain
# Zero Cost, Free LLMs ONLY (OpenRouter :free models + Ollama local free).
import json
import os
import re
import httpx

FREE_MODELS = [
    {"provider": "openrouter", "model": "meta-llama/llama-3.1-8b-instruct:free", "url": "https://openrouter.ai/api/v1", "free": True, "max_tokens": 2000},
    {"provider": "openrouter", "model": "google/gemma-2-9b-it:free", "url": "https://openrouter.ai/api/v1", "free": True},
    {"provider": "openrouter", "model": "mistralai/mistral-7b-instruct:free", "url": "https://openrouter.ai/api/v1", "free": True},
    {"provider": "openrouter", "model": "qwen/qwen-2-7b-instruct:free", "url": "https://openrouter.ai/api/v1", "free": True},
    {"provider": "openrouter", "model": "huggingfaceh4/zephyr-7b-beta:free", "url": "https://openrouter.ai/api/v1", "free": True},
    {"provider": "ollama", "model": "llama3.2:3b", "url": "http://localhost:11434/v1", "free": True, "local": True},
    {"provider": "ollama", "model": "mistral:7b", "url": "http://localhost:11434/v1", "free": True, "local": True},
]


async def call_free_llm(
    messages: list[dict],
    temperature: float = 0.1,
    json_mode: bool = False,
    user_id: str = "demo"
) -> dict:
    """Call Free LLM with automatic fallback chain across OpenRouter :free and Ollama local."""
    from .provider_router import resolve_credentials
    from ..services.logging_service import log_info, log_warning

    # Check for OpenRouter or custom credentials in BYOK / env
    openrouter_creds = resolve_credentials(user_id, "openrouter")
    custom_creds = resolve_credentials(user_id, "custom")
    groq_creds = resolve_credentials(user_id, "groq")

    errors = []

    # 1. Try OpenRouter with available Free Models
    if openrouter_creds and openrouter_creds.get("api_key"):
        api_key = openrouter_creds["api_key"]
        base_url = openrouter_creds.get("base_url") or "https://openrouter.ai/api/v1"
        for m in FREE_MODELS:
            if m["provider"] != "openrouter":
                continue
            model_name = m["model"]
            try:
                async with httpx.AsyncClient(timeout=15) as client:
                    headers = {
                        "Authorization": f"Bearer {api_key}",
                        "HTTP-Referer": "https://verdict.local",
                        "X-Title": "Verdict Decision Lab",
                    }
                    body = {
                        "model": model_name,
                        "messages": messages,
                        "temperature": temperature,
                    }
                    if json_mode:
                        body["response_format"] = {"type": "json_object"}
                    resp = await client.post(f"{base_url.rstrip('/')}/chat/completions", json=body, headers=headers)
                    if resp.status_code == 200:
                        data = resp.json()
                        content = data["choices"][0]["message"].get("content") or ""
                        log_info("free_llm", f"Free LLM responded via {model_name}")
                        return {
                            "content": content,
                            "model": model_name,
                            "provider": "openrouter:free",
                            "free": True
                        }
                    else:
                        errors.append(f"OpenRouter {model_name}: HTTP {resp.status_code}")
            except Exception as e:
                errors.append(f"OpenRouter {model_name}: {type(e).__name__}")

    # 2. Try Groq Free tier if available
    if groq_creds and groq_creds.get("api_key"):
        try:
            async with httpx.AsyncClient(timeout=12) as client:
                headers = {"Authorization": f"Bearer {groq_creds['api_key']}"}
                body = {
                    "model": "llama-3.3-70b-versatile" if "groq" in groq_creds.get("model", "") else (groq_creds.get("model") or "llama3-8b-8192"),
                    "messages": messages,
                    "temperature": temperature,
                }
                if json_mode:
                    body["response_format"] = {"type": "json_object"}
                resp = await client.post(f"{groq_creds['base_url'].rstrip('/')}/chat/completions", json=body, headers=headers)
                if resp.status_code == 200:
                    data = resp.json()
                    content = data["choices"][0]["message"].get("content") or ""
                    return {
                        "content": content,
                        "model": body["model"],
                        "provider": "groq:free",
                        "free": True
                    }
        except Exception as e:
            errors.append(f"Groq: {type(e).__name__}")

    # 3. Try Ollama local FREE (http://localhost:11434/v1)
    ollama_url = (custom_creds.get("base_url") if custom_creds else "http://localhost:11434/v1").rstrip('/')
    for m in FREE_MODELS:
        if m["provider"] != "ollama":
            continue
        model_name = m["model"]
        try:
            async with httpx.AsyncClient(timeout=8) as client:
                body = {
                    "model": model_name,
                    "messages": messages,
                    "temperature": temperature,
                }
                if json_mode:
                    body["response_format"] = {"type": "json_object"}
                resp = await client.post(f"{ollama_url}/chat/completions", json=body)
                if resp.status_code == 200:
                    data = resp.json()
                    content = data["choices"][0]["message"].get("content") or ""
                    return {
                        "content": content,
                        "model": model_name,
                        "provider": "ollama:local_free",
                        "free": True
                    }
        except Exception:
            pass

    log_warning("free_llm", f"All Free LLMs failed ({'; '.join(errors)}). Falling back to deterministic analysis.")
    raise RuntimeError(f"Free LLM unavailable: {'; '.join(errors) if errors else 'no free endpoint reached'}")
