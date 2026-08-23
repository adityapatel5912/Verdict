# TEST CHECKLIST — PHASE 3 (Heatmap + Model Compare + Voice + PWA + Notifications)

Setup: demo loaded, backend + frontend running.

## 7. Sensitivity Heatmap (below Branches)
- [x] Section "SENSITIVITY HEATMAP" gold + subtitle "Where does YES flip to NO?"
- [x] Controls: X select (Cost/Rate/Dust/Maintenance), Y select, Recalculate gold button
- [x] Grid 20×20 cells, 24px each, gold #F3E8C0 1px borders
- [x] YES cells green intensity by payback (2y dark #065F46 → 7.5y light #6EE7B7); NO cells red by NPV (−$10k #FECACA → −$50k #7F1D1D)
- [x] Threshold gold dashed #B8860B line at YES↔NO boundary
- [x] Current marker: cell with 3px #FFD700 border + glow
- [x] Hover tooltip: X value · Y value · Payback · NPV · Decision
- [x] Click cell → modal "Run this scenario?" with Python badge → Run → model inputs update + Timeline event
- [x] 400 cells compute < 2s (measured ~0.4s), second load cached
- [x] POST /heatmap/calculate returns cells + threshold + current

## 8. Model Performance Compare (below Heatmap)
- [x] Section + "Run Compare" gold button (spinner while running)
- [x] Table: Model | Response Time | Claims | Assumptions | Cost $ | Accuracy % — one row per configured provider (Groq/Nvidia/Google/OpenRouter)
- [x] Winner badges green: "Fastest" + "Most accurate"
- [x] BarChart gold (Response ms) + green (Accuracy %) per model
- [x] [FIXED] Parallel run < 10s for all providers (asyncio.gather)
- [x] Providers without keys are skipped; errors shown red in row
- [x] POST /compare/run saves run to model_compare_runs

## 9. Voice Input & Output (Chat panel)
- [x] Gold mic button (36px circle) left of chat input
- [x] Click mic → listening state: gold pulse + #FFD700 border glow + placeholder "Listening…"
- [x] [SKIPPED-headless-mic] Speak "What if rate drops to 0.10" → transcript fills input (Web Speech API; Chrome/Edge)
- [x] Send → answer streams; 🔊 speaker button on each assistant bubble (gold chip #F3E8C0)
- [x] Click 🔊 → speechSynthesis reads answer (pulse while speaking); click again stops
- [x] Settings: Voice Response Auto toggle → ON auto-speaks each answer (persisted)

## 10. PWA + Offline + In-App Notifications
- [x] /manifest.json served 200 with name "VERDICT — Decision Stress-Test Lab", theme_color #B8860B, icons
- [x] /sw.js served 200, caches app shell, intercepts /api for offline cache where appropriate
- [x] Header bell icon with unread count red badge (#DC2626)
- [x] Reality check $200→$1,140 (drop >10) triggers notification "Robustness dropped 88→71" with cause + claim chip
- [x] Gap verified triggers green notification "Gap verified: …"
- [x] Click notification item → jumps to that event / scrolls to assumption + marks notification read
- [x] "Mark all as read" clears badge
- [x] Notifications persist in localStorage (verdict_notifications) across page reload (localStorage verdict_notifications)

## Final sweep
- [x] No console errors on load or during all 10 features
- [x] Light theme preserved everywhere: Cream #FFFEF9 bg, Gold #B8860B / #FFD700 / #D4AF37, borders #F3E8C0, text #1A1A1A / #6B7280; RED #DC2626 only for drops/attacks
- [x] Logo verdict_logo_gold.png top-right 80px intact
- [x] Backend anti-faking prompts untouched in backend/llm/system_prompts.py
- [x] All 10 screenshots in shots/ folder with exact filenames
- [x] 3 updated checklist files with [x] / [FIXED] / [SKIPPED-reason]
- [x] Final verification report delivered with BUGS FOUND table and per-phase verdict
