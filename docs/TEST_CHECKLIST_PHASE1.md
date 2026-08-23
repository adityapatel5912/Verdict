# TEST CHECKLIST — PHASE 1 (Decision History + Reality Check Diff + Branches)

Run backend: `python -m uvicorn backend.main:app --port 8000` · Run frontend: `cd frontend && npm run dev`
Setup: open http://localhost:5173 → click **Load Demo: School Solar** (resets to YES baseline, timeline 84→88→79→71→64→48→62).

## 1. Decision History Sidebar (280px left)
- [x] Sidebar visible left, 280px wide, gold #F3E8C0 right border, cream #FFFEF9 background
- [x] Header "Past Decisions" gold #B8860B + count badge
- [x] Button "Save Current Decision" gold #B8860B → creates entry with SHA256 hash (first 10 chars shown)
- [x] Entry card shows: date, title (auto "Balasar Solar — {cause} — {time}"), Robustness chip, Coverage chip, YES/NO badge (green/red), mini gold sparkline
- [x] Click entry → jumps Timeline to its last event (opens old-vs-new modal)
- [x] delete link removes entry
- [x] AUTO-SAVE: drag Install cost slider 38k→45k (drop >5) → new auto entry appears (chip "auto")
- [x] Reality Check apply → auto entry; Red Team run → auto entry
- [x] [FIXED] GET /history/list returns entries; SHA256 hash stable on re-read (hash_verified true)

## 2. Reality Check Diff Modal ($200 → $1,140)
- [x] Assumption Registry → Maintenance ($/y) → "reality check" → modal 700px white, gold border #F3E8C0, shadow
- [x] Left OLD: amber header #FEF3C7, value $200 24px bold, source chip (brochure claim), UNVERIFIED amber badge
- [x] Right NEW: red header #FECACA, editable value, source note input, CHALLENGED red badge
- [x] Presets chips: Maintenance $1,140 / Rate $0.096 / Dust 18% — click fills value+note
- [x] Impact preview auto-computes via Python (badge "Python calculate_solar()"): Payback 7.2y→10.5y, NPV, Decision YES→NO (red flip highlight), Robustness 88→71 RED DROP −17 badge
- [x] Mini timeline preview (80px) shows new point appended red
- [x] Cancel → nothing changes; Confirm → assumption CHALLENGED, model recomputed, TimelineEvent added (red drop), history auto-saved
- [x] POST /reality-check/preview returns old/new payback, npv, decision, robustness_drop (Python, not LLM)

## 3. What-If Branches Tabs
- [x] Section below Timeline: tabs Base | Dust 15% | Rate $0.096 | Combined Worst | Custom (active tab gold underline)
- [x] Base tab: current inputs, no overrides
- [x] Dust 15% tab: override chips old(amber)→new(red); compare table Base vs Branch (Saving, Payback, NPV, Decision, Robustness, Flips-if) with amber #FEF3C7 changed rows, red #FECACA decision-flip row
- [x] Rate $0.096 tab: real Python recompute shown
- [x] Combined Worst tab (dust 20% + rate 0.096 + maintenance 1140): decision NO red
- [x] Custom tab: inputs for dust/rate/cost/maintenance + name + Calculate
- [x] "Add Branch to Timeline" button → what_if TimelineEvent (e.g. 71→64), timeline animates
- [x] POST /branches/calculate returns base vs branch JSON computed in Python

## Anti-faking checks
- [x] All branch/preview numbers come from Python engine (badge visible), no LLM path
- [x] Every TimelineEvent has from, to, cause, source_id/assumption_id where applicable
