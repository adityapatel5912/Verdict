# VERDICT Nano — Tavily search service. Real web research for evidence gaps.
# API key from user_api_keys (provider=tavily, encrypted Fernet) or TAVILY_API_KEY env.
import os

import httpx

from ..db import get_db, row_to_dict
from ..security.encryption import decrypt_api_key

TAVILY_URL = "https://api.tavily.com/search"


def get_tavily_key(user_id: str = "demo") -> str | None:
    conn = get_db()
    row = conn.execute("SELECT * FROM user_api_keys WHERE user_id=? AND provider='tavily' AND is_valid=1",
                       (user_id,)).fetchone()
    conn.close()
    if row:
        key = decrypt_api_key(row_to_dict(row)["encrypted_key"])
        if key:
            return key
    return os.environ.get("TAVILY_API_KEY")


def search_tavily(query: str, api_key: str, max_results: int = 3) -> list[dict]:
    """Returns [{url, content, score}] — top results, advanced depth."""
    with httpx.Client(timeout=25) as client:
        resp = client.post(TAVILY_URL, json={
            "api_key": api_key,
            "query": query,
            "max_results": max_results,
            "search_depth": "advanced",
        })
        resp.raise_for_status()
        data = resp.json()
    return [{"url": r.get("url", ""), "content": (r.get("content") or "")[:1200],
             "score": r.get("score", 0)} for r in data.get("results", [])]
