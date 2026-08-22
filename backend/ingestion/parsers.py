# VERDICT Nano — Ingestion. PDF (PyMuPDF), XLSX (openpyxl), CSV/MD (text). Magic bytes validation.
import csv
import io
import os
import tempfile

import pymupdf

MAX_SIZE = 10 * 1024 * 1024  # 10MB
MAX_FILES = 5
MAX_PDF_PAGES = 30

MAGIC = {
    b"%PDF": "pdf",
    b"PK\x03\x04": "xlsx",
}


def validate_magic(data: bytes, claimed_ext: str) -> bool:
    ext = claimed_ext.lower().lstrip(".")
    if ext == "pdf":
        return data[:4] == b"%PDF"
    if ext == "xlsx":
        return data[:4] == b"PK\x03\x04"
    if ext in ("md", "csv", "txt"):
        try:
            data[:4096].decode("utf-8")
            return True
        except UnicodeDecodeError:
            return False
    return False


def detect_type(filename: str, data: bytes) -> str | None:
    ext = os.path.splitext(filename)[1].lower().lstrip(".")
    if not validate_magic(data, ext):
        return None
    return ext if ext in ("pdf", "xlsx", "csv", "md", "txt") else None


def storage_root() -> str:
    return os.path.join(tempfile.gettempdir(), "verdict")


def decision_dir(decision_id: str) -> str:
    d = os.path.join(storage_root(), decision_id)
    os.makedirs(d, exist_ok=True)
    return d


def parse_pages(filepath: str, ftype: str) -> list[dict]:
    """Return [{page:int|None, sheet:str|None, text:str}] — every text unit with provenance."""
    pages = []
    if ftype == "pdf":
        with pymupdf.open(filepath) as doc:
            for i, page in enumerate(doc, start=1):
                if i > MAX_PDF_PAGES:
                    break
                pages.append({"page": i, "sheet": None, "text": page.get_text()})
    elif ftype == "md" or ftype == "txt":
        with open(filepath, "r", encoding="utf-8") as f:
            for i, chunk in enumerate(f.read().split("\n\n"), start=1):
                if chunk.strip():
                    pages.append({"page": i, "sheet": None, "text": chunk})
    elif ftype == "xlsx":
        import openpyxl
        wb = openpyxl.load_workbook(filepath, data_only=True)
        for ws in wb.worksheets:
            lines = []
            for row in ws.iter_rows(values_only=True):
                if any(c is not None for c in row):
                    lines.append(" | ".join("" if c is None else str(c) for c in row))
            pages.append({"page": None, "sheet": ws.title, "text": "\n".join(lines)})
        wb.close()
    elif ftype == "csv":
        with open(filepath, "r", encoding="utf-8", newline="") as f:
            rows = list(csv.reader(f))
        for i, row in enumerate(rows, start=1):
            if any(c.strip() for c in row):
                pages.append({"page": i, "sheet": None, "text": " | ".join(row)})
    return pages


def file_summary(filepath: str, ftype: str) -> dict:
    pages = parse_pages(filepath, ftype)
    return {
        "pages": len([p for p in pages if p["page"] is not None]) or None,
        "sheets": len([p for p in pages if p["sheet"] is not None]) or None,
        "pages_data": pages,
    }
