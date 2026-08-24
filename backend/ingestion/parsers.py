# VERDICT — Universal Ingestion & Parsers
# PDF (PyMuPDF), DOCX (python-docx), XLSX (openpyxl), CSV/TSV, JSON/YAML/XML, Images (PyMuPDF/OCR)
import csv
import io
import json
import os
import tempfile
import pymupdf

MAX_SIZE = 10 * 1024 * 1024  # 10MB
MAX_FILES = 10
MAX_PDF_PAGES = 30

SECURITY_BLACKLIST = {
    "exe", "bat", "sh", "dll", "com", "msi", "app", "dmg",
    "js", "jsx", "ts", "tsx", "py", "php", "pl", "rb",
    "bin", "iso", "img", "vbs", "ps1", "cmd", "jar", "apk"
}

ALLOWED_EXTENSIONS = {
    # Documents
    "pdf", "docx", "doc", "txt", "md", "rtf", "odt",
    # Spreadsheets
    "xlsx", "xls", "csv", "ods", "tsv",
    # Images
    "jpg", "jpeg", "png", "webp", "heic",
    # Data
    "json", "xml", "yaml", "yml"
}


def validate_magic(data: bytes, claimed_ext: str) -> bool:
    ext = claimed_ext.lower().lstrip(".")
    if ext in SECURITY_BLACKLIST:
        return False

    if ext == "pdf":
        return data[:4] == b"%PDF"
    if ext in ("xlsx", "docx", "odt", "ods"):
        return data[:4] == b"PK\x03\x04" or data[:2] == b"PK"
    if ext in ("jpg", "jpeg"):
        return data[:3] == b"\xff\xd8\xff"
    if ext == "png":
        return data[:8] == b"\x89PNG\r\n\x1a\n"
    if ext == "webp":
        return data[:4] == b"RIFF" and data[8:12] == b"WEBP"
    if ext in ("md", "csv", "tsv", "txt", "json", "xml", "yaml", "yml", "rtf", "doc", "xls"):
        try:
            data[:4096].decode("utf-8", errors="ignore")
            return True
        except Exception:
            return False
    return False


def detect_type(filename: str, data: bytes) -> str | None:
    ext = os.path.splitext(filename)[1].lower().lstrip(".")
    if ext in SECURITY_BLACKLIST:
        return None
    if not validate_magic(data, ext):
        return None
    return ext if ext in ALLOWED_EXTENSIONS else None


def storage_root() -> str:
    return os.path.join(tempfile.gettempdir(), "verdict")


def decision_dir(decision_id: str) -> str:
    d = os.path.join(storage_root(), decision_id)
    os.makedirs(d, exist_ok=True)
    return d


def parse_pages(filepath: str, ftype: str) -> list[dict]:
    """Return [{page:int|None, sheet:str|None, text:str}] — every text unit with provenance."""
    pages = []
    ftype = ftype.lower()

    if ftype == "pdf":
        try:
            with pymupdf.open(filepath) as doc:
                for i, page in enumerate(doc, start=1):
                    if i > MAX_PDF_PAGES:
                        break
                    txt = page.get_text()
                    if not txt.strip():
                        # Try OCR or extract text from images if scanned PDF
                        try:
                            pix = page.get_pixmap()
                            ocr_pdf = pymupdf.open("pdf", pix.pdfocr_tobytes())
                            txt = ocr_pdf[0].get_text()
                            ocr_pdf.close()
                        except Exception:
                            pass
                    pages.append({"page": i, "sheet": None, "text": txt})
        except Exception as e:
            pages.append({"page": 1, "sheet": None, "text": f"PDF parse fallback: {e}"})

    elif ftype == "docx":
        try:
            import docx
            doc = docx.Document(filepath)
            full_text = []
            for para in doc.paragraphs:
                if para.text.strip():
                    full_text.append(para.text.strip())
            for table in doc.tables:
                for row in table.rows:
                    row_txt = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                    if row_txt:
                        full_text.append(row_txt)
            for i, chunk in enumerate("\n".join(full_text).split("\n\n"), start=1):
                if chunk.strip():
                    pages.append({"page": i, "sheet": None, "text": chunk})
        except Exception:
            # Fallback docx text extraction
            with open(filepath, "rb") as f:
                raw = f.read().decode("utf-8", errors="ignore")
                pages.append({"page": 1, "sheet": None, "text": raw[:4000]})

    elif ftype in ("jpg", "jpeg", "png", "webp", "heic"):
        try:
            with pymupdf.open(filepath) as doc:
                for i, page in enumerate(doc, start=1):
                    txt = page.get_text()
                    pages.append({"page": i, "sheet": None, "text": txt or f"Image source: {os.path.basename(filepath)}"})
        except Exception:
            pages.append({"page": 1, "sheet": None, "text": f"Image file: {os.path.basename(filepath)}"})

    elif ftype == "xlsx" or ftype == "xls":
        try:
            import openpyxl
            wb = openpyxl.load_workbook(filepath, data_only=True)
            for ws in wb.worksheets:
                lines = []
                for row in ws.iter_rows(values_only=True):
                    if any(c is not None for c in row):
                        lines.append(" | ".join("" if c is None else str(c) for c in row))
                pages.append({"page": None, "sheet": ws.title, "text": "\n".join(lines)})
            wb.close()
        except Exception:
            # CSV fallback
            with open(filepath, "r", encoding="utf-8", errors="ignore") as f:
                pages.append({"page": None, "sheet": "Sheet1", "text": f.read()})

    elif ftype in ("csv", "tsv"):
        delimiter = "\t" if ftype == "tsv" else ","
        try:
            with open(filepath, "r", encoding="utf-8", newline="", errors="ignore") as f:
                rows = list(csv.reader(f, delimiter=delimiter))
            for i, row in enumerate(rows, start=1):
                if any(c.strip() for c in row):
                    pages.append({"page": i, "sheet": None, "text": " | ".join(row)})
        except Exception:
            with open(filepath, "r", encoding="utf-8", errors="ignore") as f:
                pages.append({"page": 1, "sheet": None, "text": f.read()})

    elif ftype in ("json", "yaml", "yml"):
        try:
            with open(filepath, "r", encoding="utf-8", errors="ignore") as f:
                content = f.read()
            if ftype == "json":
                parsed = json.loads(content)
                text = json.dumps(parsed, indent=2)
            else:
                import yaml
                parsed = yaml.safe_load(content)
                text = yaml.dump(parsed)
            for i, chunk in enumerate(text.split("\n\n"), start=1):
                if chunk.strip():
                    pages.append({"page": i, "sheet": None, "text": chunk})
        except Exception:
            with open(filepath, "r", encoding="utf-8", errors="ignore") as f:
                pages.append({"page": 1, "sheet": None, "text": f.read()})

    elif ftype in ("md", "txt", "rtf", "odt", "xml", "doc"):
        with open(filepath, "r", encoding="utf-8", errors="ignore") as f:
            chunks = f.read().split("\n\n")
        for i, chunk in enumerate(chunks, start=1):
            if chunk.strip():
                pages.append({"page": i, "sheet": None, "text": chunk})

    return pages


def file_summary(filepath: str, ftype: str) -> dict:
    pages = parse_pages(filepath, ftype)
    return {
        "pages": len([p for p in pages if p["page"] is not None]) or None,
        "sheets": len([p for p in pages if p["sheet"] is not None]) or None,
        "pages_data": pages,
    }
