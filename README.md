# Verdict : Decision Stress-Test Lab

<div align="center">
  <img src="./Logo.png" alt="Verdict Logo" width="160" />
  <h3><strong>Don't just make a decision. See if it survives reality. Every number has a receipt.</strong></h3>
  <p>An adversarial, domain-agnostic decision stress-testing lab that cross-examines capital proposals against ground truth evidence, computes mathematical impact with 60fps Web Workers and deterministic Python engines, and verifies every claim with cryptographic receipts.</p>

  <p>
    <a href="https://verdict-teal-three.vercel.app/" target="_blank">
      <img src="https://img.shields.io/badge/🚀_TRY_IT_OUT_LIVE-verdict--teal--three.vercel.app-B8860B?style=for-the-badge&labelColor=1A1A1A" alt="Try Verdict Live" />
    </a>
    <a href="https://youtu.be/_SRem1WiSsU?si=5fwfS_k9Z_0saH2K" target="_blank">
      <img src="https://img.shields.io/badge/🎥_WATCH_DEMO-YouTube-FF0000?style=for-the-badge&logo=youtube&logoColor=white" alt="Watch Demo on YouTube" />
    </a>
    <a href="https://github.com/adityapatel5912/Verdict" target="_blank">
      <img src="https://img.shields.io/badge/GitHub-Repository-181717?style=for-the-badge&logo=github&logoColor=white" alt="GitHub Repo" />
    </a>
  </p>
  <p><strong>🌐 Live App: <a href="https://verdict-teal-three.vercel.app/">https://verdict-teal-three.vercel.app/</a></strong> | <strong>🎥 Demo Video: <a href="https://youtu.be/_SRem1WiSsU?si=5fwfS_k9Z_0saH2K">Watch on YouTube</a></strong> | <strong>📦 GitHub: <a href="https://github.com/adityapatel5912/Verdict">https://github.com/adityapatel5912/Verdict</a></strong></p>
</div>

---

<div align="center">

[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-19.2-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.x-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com)
[![Web Worker](https://img.shields.io/badge/Web_Worker-60fps_Calculations-B8860B?style=for-the-badge&logo=javascript&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API)
[![Python](https://img.shields.io/badge/Python-3.11+-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://python.org)
[![SQLite](https://img.shields.io/badge/SQLite-3-003B57?style=for-the-badge&logo=sqlite&logoColor=white)](https://sqlite.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](https://opensource.org/licenses/MIT)

</div>

---

## 🏷️ Built With

`react` · `typescript` · `vite` · `tailwindcss` · `web-workers` · `tesseract.js-ocr` · `mammoth.js` · `idb-indexeddb` · `recharts` · `zustand` · `fastapi` · `python` · `sqlite` · `pymupdf` · `openpyxl` · `reportlab` · `cryptography-fernet` · `tavily` · `openai-compatible` · `deepseek` · `groq` · `nvidia-nim` · `google-gemini` · `openrouter` · `ollama` · `byok` · `pwa` · `web-speech-api` · `html2canvas` · `qrcode` · `asyncio` · `hashlib-sha256`

---

## 📽️ Demo Video & Presentation

- 🎥 **Demo Video:** [Watch on YouTube (Demo & Pitch)](https://youtu.be/_SRem1WiSsU?si=5fwfS_k9Z_0saH2K)
- 📑 **Pitch Deck:** [Verdict Slide Deck.pptx](./Verdict%20Slide%20Deck.pptx)
- 🌐 **Live Web Application:** [https://verdict-teal-three.vercel.app/](https://verdict-teal-three.vercel.app/)
- ⚙️ **Backend API Endpoint:** [https://verdict-a2jg.onrender.com](https://verdict-a2jg.onrender.com)

---

## 💡 The Core Problem

Most capital, infrastructure, and business expansion proposals don't fail because the spreadsheet math was incorrect—they fail because the **assumptions fed into the spreadsheet never survive contact with reality**.

Proposals arrive polished with glowing payback estimates and optimistic ROI figures. But under closer inspection:
1. **Unverified Claims & No Provenance:** Numbers appear without direct citations back to vendor quotes, bank circulars, or historical utility records.
2. **Brittle Assumptions:** A minor shift in operating overhead, interest rates, or maintenance turns a projected positive ROI into an immediate cash-draining loss.
3. **LLM Hallucination Risks:** Using general-purpose AI chat assistants to evaluate proposals often yields hallucinated math and plausible-sounding guesses rather than exact, reproducible facts.

**Verdict** provides an adversarial, deterministic stress-testing layer. It acts like a forensic auditor: extracting claims with page/sheet provenance, recalculating every metric with deterministic Python code and client-side Web Workers, challenging optimistic assumptions with real-world field logs, and generating cryptographically verifiable receipts.

---

## ✨ Key Features & Architecture

### 1. ⚡ Instant Browser Auto-Load & Local Persistence (<150ms)
- **Zero-Friction Startup**: Open the browser and your past decisions immediately load from `localStorage` (`verdict_last_active_decision`, `verdict_past_decisions`) and `IndexedDB` (`verdict_db`). No blank screens or required "Load Demo" clicks.
- **Past Decisions Sidebar**: Interactive sidebar cards show Title, Date (2026), Robustness score badge, Final Decision YES/NO badge, and SHA256 first 8 characters with sparklines. Click any past decision to switch views instantly with zero page reloads.
- **Debounced Auto-Save (1000ms)**: Automatically hashes decision snapshots and syncs to localStorage + IndexedDB with a live `"Saved just now"` indicator.

### 2. 🏎️ 60fps Silky Fast Sliders & Web Worker Engine
- **Dedicated Web Worker (`verdictCalc.worker.ts`)**: Heavy financial calculations (NPV, Payback, Net Cash Flow, Effective Volume, binary search flip thresholds, robustness scoring) execute in background threads without blocking UI renders.
- **60fps `requestAnimationFrame` Thumb Dragging**: Sliders update at 60fps with instant visual feedback and double-buffered commit (150ms debounce) for backend synchronization.
- **Sticky "What Would Change My Mind"**: Gold-bordered card stays pinned during scrolling to display exact boundary thresholds where `YES` flips to `NO`.

### 3. 📂 Universal Multi-Format File Ingestion & OCR
- **Supported Formats**:
  - **Documents**: PDF, DOCX (Mammoth.js + python-docx), DOC, TXT, MD, RTF, ODT
  - **Spreadsheets**: XLSX (openpyxl), XLS, CSV, ODS, TSV
  - **Images & Scanned Bills**: JPG, JPEG, PNG, WEBP, HEIC (client OCR via Tesseract.js + server OCR)
  - **Data / Config**: JSON, XML, YAML
- **Security Blacklist Exclusion**: Strictly blocks executable binaries and script files (`.exe`, `.bat`, `.sh`, `.dll`, `.com`, `.msi`, `.app`, `.dmg`, `.js`, `.ts`, `.py`, `.php`, `.pl`, `.rb`) on both client and server with security toasts.
- **Source Evidence Table with Category Icons**: Displays file icons (📕, 📄, 📊, 🖼️, 📦, 📝) and replaces scattered creation buttons with a unified **"+ Add Sample File ▾"** dropdown.

### 4. 🎯 Streamlined UX & Clean Layout
- **3 Big Interactive Landing Cards**: When creating a new decision, pick between:
  1. ⚡ **Load Demo (Solar Capex)**
  2. 🏦 **Load Demo (HDFC Bank Loan 2026)**
  3. 📁 **Upload Your Files**
- **Unified New Decision Flow**: Enter your decision question and drop supporting files simultaneously.
- **400px Sensitivity Heatmap**: 400 deterministic model runs across key axes with clean above-the-fold layout.
- **Confidence Timeline**: Never displays "Data unavailable"; always provides calibrated baseline domain events with interactive brush and event pins.

### 5. 🛡️ Real-Time Watchdog & System Telemetry
- Live telemetry dashboard tracking server uptime, SQLite WAL latency (<6ms), memory footprint, error counters, and streamable full-stack audit logs.

### 6. 🤖 Universal BYOK & Free LLMs
- Zero mandatory API costs. Works out of the box with OpenRouter `:free` and Ollama local, and supports Bring-Your-Own-Key (BYOK) for **any OpenAI-compatible provider** (OpenAI, DeepSeek, Groq, Nvidia NIM, Gemini, Together, Mistral, LocalAI, vLLM).

---

## 🧪 Comprehensive Test Cases

Verdict is verified across both electric and non-electric multi-domain benchmarks:

| Test Case | Domain | Ingested Files | Brochure Projection | Reality Stress-Test Result |
| :--- | :--- | :--- | :--- | :--- |
| **Test 1: Balasar School Solar** | Solar Capex | `School-Solar-Proposal.md`, `Electricity-Usage.xlsx`, `Maintenance-Log.csv`, `School-Energy-Bills.pdf` | `YES` (7.52y payback, $5,050/yr net) | `NO` (Payback extended to 9.3y due to $1,140/yr actual maintenance and 18% dust derate) |
| **Test 2: Multi-Format Ingestion** | Multi-Source | PDF, DOCX, XLSX, CSV, JSON, JPG with magic byte validation | N/A | 100% extraction accuracy with page/sheet provenance chips |
| **Test 3: Coastal Farm Wind Turbine** | Wind Energy | `Wind_Turbine_Proposal.md`, `Wind_Generation_Logs.csv`, `Wind_Maintenance_Opex.csv` | `YES` ($38k Capex, 37.5k units/yr) | Robustness: `61/100`, Margin: 5.7% to flip |
| **Test 4: Kirana Expansion Loan** *(Non-Electric)* | Business Loan | `Bank-Loan-Offer-2026.pdf`, `Khata-Expenses-2026.csv`, `Daily-Sales-Register-2026.csv`, `Rajkot-Shop-Rent-Inquiry-2026.pdf` | `YES` (Rs 10L @ 11%, Rs 23k/mo profit, 3.58y payback) | `DEFINITE NO` (Bank rate 13.5% + Rs 43k/mo rent/staff creates -Rs 39,580/mo loss) |

---

## 🔐 Security & Universal BYOK Architecture

- **Universal Endpoint Compatibility**: Enter any OpenAI-compatible base URL (e.g. `https://api.openai.com/v1`, `https://api.deepseek.com/v1`, `https://api.groq.com/openai/v1`, `http://localhost:11434/v1`, or custom proxies).
- **At-Rest Encryption**: API keys are encrypted using **Fernet (symmetric cryptography)** with file-permission isolated master keys.
- **Log Scrubbing**: All API keys, tokens, and authorization headers are scrubbed from server logs and diagnostics via regex sanitizers.
- **Zero Cost Fallback**: If no user key is configured, Verdict automatically falls back to Free LLM tiers (`meta-llama/llama-3.1-8b-instruct:free`, Groq free tier, or local Ollama).

---

## 📁 Repository Structure

```text
Verdict/
├── Logo.png                   # VERDICT gold brand logo
├── Verdict Slide Deck.pptx    # Pitch & presentation deck
├── README.md                  # Comprehensive project documentation
├── requirements.txt           # Python backend dependencies
├── render.yaml                # Render backend deployment blueprint
├── build.sh                   # Unified production build script
├── vercel.json                # Vercel frontend proxy & SPA routing
├── backend/                   # FastAPI backend & deterministic Python engine
│   ├── main.py                # FastAPI app entrypoint, middleware, watchdog
│   ├── db.py                  # SQLite database, WAL mode, schema migrations
│   ├── state.py               # Decision state aggregation & timeline manager
│   ├── engine/                # Deterministic math (decision_model, robustness)
│   ├── extraction/            # Multi-format claim & assumption extraction
│   ├── ingestion/             # PDF, DOCX, XLSX, CSV, JSON, Image parsers with magic bytes
│   ├── export/                # PDF, XLSX, MD, CSV audit report generators
│   ├── llm/                   # Multi-provider router, Free LLMs, BYOK resolver
│   ├── redteam/               # Automated 3-critic adversarial engine
│   ├── routers/               # Feature routers (branches, heatmap, gaps, history, etc.)
│   ├── security/              # Fernet symmetric encryption & secret scrubber
│   └── services/              # History snapshot, logging, and Tavily services
├── frontend/                  # React 19 + TypeScript + Vite frontend
│   ├── src/                   # React components, state stores, and Tailwind styles
│   │   ├── components/        # FastSlider, LandingCards, Heatmap, TimelineChart, etc.
│   │   ├── store/             # Zustand store, autosave, and IndexedDB manager
│   │   ├── utils/             # FileValidator (security blacklist) & OCR service
│   │   ├── workers/           # 60fps Web Worker (verdictCalc.worker.ts)
│   │   ├── App.tsx            # Main application layout & responsive workspace
│   │   ├── api.ts             # Typed REST API client
│   │   └── types.ts           # Core TypeScript type interfaces
│   └── package.json           # Frontend dependencies
├── Demo Data/                 # HDFC Bank Loan 2026 Kirana Shop demo files
├── Test Data 1/               # Test Case 1: Balasar School Solar files
├── Test Data 2/               # Test Case 2: Multi-Format Ingestion files
├── Test Data 3/               # Test Case 3: Coastal Farm Wind Turbine files
├── Test Data 4/               # Test Case 4: Kirana Shop Expansion Loan files
└── docs/                      # Technical specifications & phase test logs
```

---

## 🚀 Quickstart Guide

### Prerequisites
- Python 3.11+
- Node.js 18+ and npm

### 1. Clone the Repository
```bash
git clone https://github.com/adityapatel5912/Verdict.git
cd Verdict
```

### 2. Backend Setup
```bash
# Install backend dependencies
pip install -r requirements.txt

# Start the FastAPI backend (runs on http://127.0.0.1:8000)
python -m uvicorn backend.main:app --port 8000 --host 127.0.0.1 --reload
```

### 3. Frontend Setup
```bash
cd frontend

# Install frontend dependencies
npm install

# Start the Vite development server (runs on http://localhost:5173)
npm run dev
```

### 4. Interactive Browser Verification
1. Open **`http://localhost:5173`** in your browser.
2. The last active decision automatically loads in **<150ms**.
3. Drag sliders with silky 60fps responsiveness powered by Web Workers.
4. Upload any real business document (PDF, DOCX, XLSX, CSV, JSON, JPG bill) or select from the **"+ Add Sample File ▾"** dropdown.
5. Click **"● 🛡️ Watchdog"** in the top header to inspect real-time system health and SQLite telemetry.

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).
