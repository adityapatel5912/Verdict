# Verdict : Decision Lab

<div align="center">
  <img src="./Logo.png" alt="Verdict Logo" width="160" />
  <h3><strong>Don't just make a decision. See if it survives reality. Every number has a receipt.</strong></h3>
  <p>An adversarial decision stress-testing lab that cross-examines proposals against ground truth evidence, computes mathematical impact with deterministic Python engines, and verifies every claim with cryptographic receipts.</p>
</div>

---

<div align="center">

[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-19.2-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.x-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com)
[![Python](https://img.shields.io/badge/Python-3.11+-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://python.org)
[![SQLite](https://img.shields.io/badge/SQLite-3-003B57?style=for-the-badge&logo=sqlite&logoColor=white)](https://sqlite.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](https://opensource.org/licenses/MIT)

</div>

---

## 🏷️ Built With

eact 	ypescript ite 	ailwindcss echarts zustand astapi python sqlite pymupdf openpyxl eportlab cryptography-fernet 	avily groq 
vidia-nim google-gemini openrouter ollama openai-compatible pwa web-speech-api html2canvas qrcode syncio hashlib-sha256

---

## 📽️ Demo Video

[![Verdict Demo Video](https://img.youtube.com/vi/YOUR_VIDEO_ID/maxresdefault.jpg)]({{YOUTUBE_DEMO_LINK}})

> **Note:** Replace YOUR_VIDEO_ID with your actual YouTube video ID in the thumbnail URL above, and replace {{YOUTUBE_DEMO_LINK}} with your video URL.
>
> 🔗 **Watch on YouTube:** [{{YOUTUBE_DEMO_LINK}}]({{YOUTUBE_DEMO_LINK}})

---

## 📄 Pitch Deck

- **Presentation Deck:** [./Verdict_Deck.pptx]({{DECK_PATH}})
- **Download / View:** {{DECK_PATH}}

---

## 💡 Inspiration

Most institutional and business decisions don't fail because the math in the spreadsheet was wrong—they fail because the **assumptions fed into the spreadsheet were never stress-tested against reality**.

Proposals, vendor pitches, and capital expenditure memos arrive polished, with 20-year payback projections and attractive ROI claims. But when you look closely:
- **No provenance:** Nobody knows where the tariff escalation rate or maintenance estimate came from.
- **Fragile assumptions:** A 15% increase in maintenance or a 2-cent drop in electricity rates completely flips a positive ROI into a massive cash drain.
- **LLM Hallucination Risks:** Using generic AI assistants to analyze contracts often produces confident guesses rather than exact page-cited facts.

We built **Verdict : Decision Lab** to serve as the adversarial stress-testing layer for capital decisions. It is designed to act like a forensic auditor: extracting claims, linking every number to its original document page or Excel sheet, running deterministic Python recalculations (not LLM guesses), and visually proving how confidence falls when assumptions encounter real-world conditions.

---

## ✨ What It Does

VERDICT is a comprehensive 10-feature decision stress-testing lab:

1. **Document Ingestion & Provenance Extraction**: Upload PDFs, Excel sheets, CSVs, and Markdown files. Uses PyMuPDF and regex parsing to extract numbers and bind them to exact page and sheet references ([claim:clm_... p.N]).
2. **Deterministic Mathematical Engine**: All payback periods, Net Present Value (NPV), annual savings, and robustness scores are calculated using deterministic Python functions (calculate_solar). The LLM never hallucinates numbers.
3. **Interactive Assumption Registry**: Tracks verified, unverified, and challenged assumptions with live stability margins.
4. **Reality Check Diff Modal**: Compare brochure assumptions against observed field data (e.g.  quoted maintenance vs ,140 actual field logs). Live preview computes payback extension and decision flips (YES → NO).
5. **What-If Branching**: Test multiple scenarios (e.g. Dust 15%, Tariff Rate Risk, Combined Worst Case) with side-by-side comparative diff tables.
6. **Evidence Gaps & Auto-Research**: Flags unverified assumptions and conducts research via Tavily while enforcing strict anti-faking policies.
7. **Shareable Cryptographically Verifiable Audits**: Generate public read-only audit links (/share/{token}) with SHA256 cryptographic state verification, tamper detection, and gold QR codes.
8. **Advanced Timeline & Story Mode Animation**: Step-by-step visual replay of how confidence dropped from 84/100 to 48/100 as reality checks were applied, with MP4/WebM video export.
9. **20×20 Sensitivity Heatmap Matrix**: 400-cell parameter grid calculated in Python in ~0.4s showing safe payback zones, negative NPV zones, and the exact YES/NO decision boundary.
10. **Voice-Enabled Decision Operator & Model Benchmark**: Chat with your decision data using voice (Web Speech API) where the AI executes deterministic Python tools and cites every claim. Benchmark extraction speed and accuracy across Groq, Nvidia NIM, Google Gemini, and OpenRouter in parallel.

---

## 🛠️ How We Built It

- **Frontend Architecture**: Built with React 19, TypeScript, Vite, Tailwind CSS, Recharts for responsive data visualization, and Zustand for state management. Optimized for mobile, tablet, and desktop viewports with a collapsible decision history drawer.
- **Backend Architecture**: FastAPI asynchronous backend running deterministic Python simulation models, with SQLite for append-only state tracking, audit history, and timeline events.
- **Security & Privacy (BYOK)**: API keys are encrypted at rest using **Fernet (symmetric cryptography)** with master key isolation. Keys are decrypted in memory only and scrubbed from all logs.
- **Provable Provenance & Integrity**: SHA-256 state hashing across timeline events and assumption snapshots to detect any database tampering.

---

## 🥊 Challenges We Ran Into

- **Binding Unstructured Documents to Strict Math**: Extracting numeric parameters from messy vendor PDFs and Excel sheets while maintaining 100% strict provenance without LLM hallucinations.
- **Parallel LLM Benchmarking without Bottlenecks**: Orchestrating syncio.gather across diverse LLM providers (Groq, Nvidia NIM, Gemini, OpenRouter) and enforcing tight 10s timeouts to prevent slow external endpoints from stalling the UI.
- **Cryptographic State Integrity Across Serializations**: Ensuring canonical JSON serialization when calculating SHA256 hashes between SQLite storage and live in-memory state so audit verification never triggers false mismatches.
- **Complex SVG Responsive Visualizations**: Rendering 20×20 matrix heatmaps and custom SVG delta pins in Recharts across narrow mobile screens without dimension desync or layout overflow.

---

## 🏆 Accomplishments That We're Proud Of

- **Zero LLM Math Hallucinations**: Every calculation (payback, NPV, robustness) is computed in deterministic Python code. The AI only interprets and coordinates.
- **Instant Reality-Check Impact**: Visualizing in real time how one field log (,140 maintenance) turns a 7.5-year payback into a 9.3-year rejection.
- **100% Test Coverage & Zero Console Errors**: Systematically verified across all 10 features with automated Playwright browser tests and proof screenshots.
- **Full Mobile Responsiveness**: Complete touch-friendly experience on mobile phones and tablets with slide-out history drawers and horizontal scroll containers.

---

## 📚 What We Learned

- **Provenance is the Bedrock of Trust**: Users and executives don't trust AI outputs unless every number directly cites the exact page, quote, or cell it originated from.
- **Deterministic Engines Complement LLMs**: Combining LLMs for natural language extraction with deterministic code for computation creates the ideal balance of flexibility and 100% mathematical precision.
- **Reality Checks Prevent Costly Mistakes**: An adversarial decision system surfaces hidden risks that traditional consensus meetings miss.

---

## 🔮 What's Next for Verdict : Decision Lab

- **Live IoT Sensor Telemetry**: Ingesting real-time inverter and solar generation data via webhooks to auto-trigger reality checks.
- **Monte Carlo Probabilistic Risk Engine**: Running 10,000 stochastic simulations to produce confidence interval distributions.
- **Multi-Stakeholder Audit Sign-Offs**: Cryptographic multi-signature approvals for institutional board reviews.
- **Custom Industry Models**: Expanding beyond solar capital expenditures to HVAC upgrades, data center infrastructure, fleet electrification, and enterprise software contracts.

---

## ⚖️ Reality-Based Disclosure

> **Disclosure**: The *Balasar Primary School* solar installation scenario featured in the demo is a **synthetic test case** meticulously modeled on real-world Gujarat solar irradiance data, commercial utility tariff structures (GUVNL), and rural dust soiling patterns. It is designed for realistic demonstration and stress-testing purposes and does not represent an active client or confidential school records.

---

## 📸 Screenshots

| Decision History & Overview | Reality Check Diff Modal |
|:---:|:---:|
| ![Decision History](./shots/phase1_history.png) | ![Reality Check](./shots/phase1_diff_modal.png) |

| 20×20 Sensitivity Heatmap | Shareable Cryptographic Audit |
|:---:|:---:|
| ![Heatmap](./shots/phase3_heatmap.png) | ![Share Audit](./shots/phase2_share_view.png) |

| Model Performance Compare | Decision Operator Voice Chat |
|:---:|:---:|
| ![Model Compare](./shots/phase3_compare.png) | ![Voice Chat](./shots/phase3_voice.png) |

---

## 📁 Folder Structure

`
Verdict/
├── Logo.png                   # VERDICT gold brand logo
├── README.md                  # Project documentation & overview
├── requirements.txt           # Python backend dependencies
├── render.yaml                # Render deployment blueprint
├── build.sh                   # Unified production build script
├── vercel.json                # Vercel proxy & SPA rewrite rules
├── backend/                   # FastAPI backend & Python engine
│   ├── main.py                # App entrypoint, middleware, and routes
│   ├── db.py                  # SQLite database connection & migrations
│   ├── state.py               # State aggregation & timeline management
│   ├── engine/                # Deterministic math (decision_model, robustness)
│   ├── extraction/            # Claim & assumption extractors with provenance
│   ├── ingestion/             # PDF, XLSX, CSV, MD parsers (PyMuPDF)
│   ├── export/                # PDF, XLSX, MD, CSV audit exporters
│   ├── llm/                   # Multi-provider router & anti-faking prompts
│   ├── redteam/               # Automated adversarial critics
│   ├── routers/               # Feature routers (branches, heatmap, gaps, history, etc.)
│   ├── security/              # Fernet BYOK encryption
│   └── services/              # History snapshot & Tavily search services
├── frontend/                  # React 19 + Vite + TypeScript frontend
│   ├── src/                   # React components, state stores, and styles
│   │   ├── components/        # Heatmap, TimelineChart, RealityCheckDiff, etc.
│   │   ├── App.tsx            # Main application layout & responsive drawer
│   │   └── api.ts             # API client
│   └── package.json           # Frontend dependencies
├── docs/                      # Specification & testing checklists
├── shots/                     # Verification proof screenshots
└── verdict_test_data/         # Sample PDF, XLSX, and CSV documents
`

---

## 🚀 How to Run Locally

### Prerequisites
- Python 3.11+
- Node.js 18+ and npm

### 1. Clone Repository
`ash
git clone https://github.com/your-username/verdict.git
cd verdict
`

### 2. Backend Setup (FastAPI)
`ash
# Install dependencies
pip install -r requirements.txt

# Start backend server (runs on port 8000)
python -m uvicorn backend.main:app --port 8000 --host 127.0.0.1 --reload
`

### 3. Frontend Setup (React + Vite)
`ash
cd frontend

# Install dependencies
npm install

# Start development server (runs on port 5173 with proxy to :8000)
npm run dev
`

### 4. Open in Browser
Visit **http://localhost:5173** to use the application! Click **"Load Demo: School Solar"** to populate the full dataset and test all features.

---

## 🔗 Quick Links

- 🎥 **Demo Video:** [{{YOUTUBE_DEMO_LINK}}]({{YOUTUBE_DEMO_LINK}})
- 📑 **Pitch Deck:** [./Verdict_Deck.pptx]({{DECK_PATH}})
- 🌐 **Live Frontend (Vercel):** [https://verdict-teal-three.vercel.app](https://verdict-teal-three.vercel.app/)
- ⚙️ **Live Backend (Render):** [https://verdict-a2jg.onrender.com](https://verdict-a2jg.onrender.com)
