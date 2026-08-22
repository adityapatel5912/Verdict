# VERDICT Nano — BYOK encryption. cryptography.fernet. Never log plain keys. Never return plain keys.
import os
import re
import stat
from cryptography.fernet import Fernet, InvalidToken

_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_KEY_FILE = os.path.join(_ROOT, "..", ".verdict_master.key")

KEY_PREFIXES = ("gsk_", "sk-or-", "nvapi-", "AIza", "sk-")  # filtered from all logs


def _load_master_key() -> bytes:
    env = os.environ.get("VERDICT_MASTER_KEY")
    if env:
        return env.encode()
    if os.path.exists(_KEY_FILE):
        with open(_KEY_FILE, "rb") as f:
            return f.read().strip()
    key = Fernet.generate_key()
    with open(_KEY_FILE, "wb") as f:
        f.write(key)
    try:
        os.chmod(_KEY_FILE, stat.S_IRUSR | stat.S_IWUSR)  # 600
    except OSError:
        pass
    return key


_fernet = Fernet(_load_master_key())


def encrypt_api_key(plain: str) -> str:
    return _fernet.encrypt(plain.encode()).decode()


def decrypt_api_key(token: str) -> str | None:
    try:
        return _fernet.decrypt(token.encode()).decode()
    except InvalidToken:
        return None


def mask_key(plain: str) -> str:
    if len(plain) <= 8:
        return plain[:2] + "****"
    return f"{plain[:7]}...{plain[-4:]}"


def scrub_secrets(text: str) -> str:
    """Strip anything resembling an API key before logging/returning."""
    out = text
    for prefix in KEY_PREFIXES:
        out = re.sub(re.escape(prefix) + r"[A-Za-z0-9_\-]{6,}", prefix + "***SCRUBBED***", out)
    return out
