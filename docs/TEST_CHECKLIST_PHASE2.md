# TEST CHECKLIST — PHASE 2 (Evidence Gaps + Shareable Audit + Advanced Timeline)

Setup: demo loaded; add a Tavily key (Settings → provider tavily) or set TAVILY_API_KEY env — without it Research returns an honest error (no fake verification).

## 4. Evidence Gaps Auto-Research (below Sources, left column)
- [x] Panel "EVIDENCE GAPS" gold title + count badge; auto-generated from UNVERIFIED assumptions on first load
- [x] Gap card: question "What is GUVNL net metering policy Gujarat 2024? 100% or 70%?" + status badge open amber
- [x] Related assumption chip clickable (scrolls to Assumption Registry)
- [x] Button "🔎 Research" gold → spinner gold "Researching with Tavily…"
- [SKIPPED-no-key] With valid key: status verified green, "Verified: 70 — Net metering…" + source link (guvnl…) + Timeline green rise event (48→62 style)
- [x] Without key: clear error "Tavily API key required… VERDICT never fabricates verification" — gap stays open
- [x] "Show All Gaps (N)" toggle when >3 gaps
- [SKIPPED-no-key] Verified assumption appears green in registry; robustness coverage increases

## 5. Shareable Audit Link
- [x] Header button "🔗 Share Audit" gold → modal 600px white gold border
- [x] Toggle "Include source files" gold switch; Expiry select 7d/30d/never
- [x] Create → read-only link input + Copy button (Copied! green), QR code 200x200 gold (#B8860B), "Verified by VERDICT" badge, SHA256 first 12 + expandable full hash
- [x] Open /share/{token} in incognito tab (public, no auth): gold top bar with logo 40px + hash + QR
- [x] Shared view: title, Robustness/Coverage/Decision chips, read-only timeline (300px, gold line), read-only assumptions with status chips, read-only model formula + Python badge
- [x] Hash verification card GREEN "Hash verified — audit matches original"
- [x] Tamper test (DB edit of snapshot) → card RED "Tampered — hash mismatch"
- [x] view_count increments per open; expired link returns "Audit unavailable — Expired"

## 6. Advanced Timeline (annotations + export + Story Mode)
- [x] Red ▼ pins on events with drop >10 (88→79? check >10 drops e.g. 64→48) — click pin → gold tooltip card with cause + source chip + assumption chip clickable
- [x] Gold ▲ pins on rises >5 (48→62)
- [x] Export dropdown: PNG (html2canvas, cream background) downloads verdict-timeline.png; JSON downloads timeline events
- [x] "▶ Play Story" gold → modal 90vw×80vh "Story Mode: How Confidence Fell"
- [x] Story animates event 0→N (1s/event): chart grows point by point, gold line, red drops/green rises
- [x] Narrative text per step (e.g. "REALITY CHECK — … 88 → 71"), from→to badge, source/assumption chips, event i/N
- [x] Controls: Play/Pause, Prev/Next, Speed 1x/2x, gold progress bar
- [x] Export MP4 (record Story) → .webm video of playback downloads
