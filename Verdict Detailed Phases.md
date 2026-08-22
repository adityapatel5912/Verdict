# VERDICT NANO - DETAILED 3 PHASES IMPLEMENTATION + TESTING GUIDE
## Complete Explanation for Agent to Implement All 3 Phases, Then Test

> **GOAL:** Implement Phase 1 + Phase 2 + Phase 3 (10 features). After implementation STOP and ASK user: "Should I start testing?" Wait for YES, then run 3 Test Checklists.

---

## OVERVIEW - WHAT IS VERDICT?

**Tagline:** Don't just make a decision. See if it survives reality.

**One-liner:** Decision stress-test lab - Upload bills, proposals, usage data -> Extract claims with provenance [claim:ID p.X] -> Assumption Registry -> Python deterministic ROI -> Timeline 88->71 red drop -> Red Team critics -> Shareable verifiable audit link.

**Current MVP DONE (GREEN):**
- Upload PDF/MD/XLSX/CSV: Electricity_Usage.xlsx, .csv, Maintenance_Log.csv, School_Energy_Bills.pdf, School_Solar_Proposal.md
- Extractor: Every claim has chip gold #F3E8C0 [claim:ID p.X] with page number, clickable highlights PDF p.X
- Assumption Registry: {id, statement, source_claim_id, variable, value, status verified green #059669 / unverified amber #D97706 / challenged red #DC2626} editable clickable gold #B8860B border #F3E8C0
- Decision Model: ONE solar hardcoded def calculate_solar(annual_kwh, rate, install_cost, maintenance=200, discount=0.05, years=25, dust_loss=0.0): effective=annual_kwh*(1-dust_loss) saving=effective*rate-maintenance payback=cost/saving npv=-cost+sum(saving/((1+r)**t)) decision YES if npv>0 and payback<8 else NO. Python deterministic NOT LLM badge "Calculated in Python, reproducible" gold #B8860B
- Sliders: install_cost 20k-60k, rate 0.08-0.25, yield 80-120%, dust 0-30% live -> TimelineEvent
- What Would Change My Mind: Binary search NPV=0 thresholds gold card "Flips to NO if cost > $42,300 OR rate < $0.11"
- Red Team: 3 critics RED #FEF2F2 bg #FECACA border title #DC2626 Analyst must ref assumption_id calculator tool / Skeptic must ref claim_id / Impact externalities dust Gujarat net metering 70%
- Timeline: CORE WOW - Recharts LineChart+Area+Brush Data 84->88->79->71->64->48->62 Line gold #B8860B 3px Area #FEF3C7 drop red #DC2626 radius 6 rise green #059669 height 300px Brush bottom draggable Controls Zoom In/Out Filter All|Only Falls|Only Reality Checks|Only Red Team Focus on Falls biggest drop Tooltip cause from->to source_id assumption_id clickable Click modal old vs new Animation
- BYOK + Encryption + OpenAI Compatible: MUST support ALL providers custom URL + headers + model: Groq gpt-oss-120b qwen3.6-27b llama-3.3-70b, Nvidia nemotron-3-ultra-550b lightning-30b laguna-xs-2.1, Google gemini-3.7-flash 3.5-flash-lite, OpenRouter Free, Custom Ollama localhost:11434/v1 DB user_api_keys encrypted_key key_mask is_valid Fernet master key.verdict_master.key gitignored 600
- Chat: Decision-Grounded via tool calls get_claim get_assumption run_scenario->Python add_reality_check get_what_would_change_mind list_evidence_gaps Bottom right 40% height gold send #B8860B
- Evidence Studio: Export PDF reportlab XLSX openpyxl MD CSV matching state
- Theme: Light only #FFFEF9 cream + #FFFFFF white Gold #B8860B #FFD700 Borders #F3E8C0 Cards white shadow 0 4px 12px rgba(184,134,11,0.08) Red Team ONLY #DC2626 Verified #059669 Unverified #D97706 amber Logo verdict_logo_gold.png transparent gold shield V as scales top-right 80px absolute top-4 right-4 Header left Title VERDICT gold 24px + subtitle Right Logo 80px Border bottom gold
- Test Case: Balasar Primary School Gujarat 25kW solar: Annual 198150 kWh 2024 Rate Rs8.0 $0.096 Peak 132kW July Quote $38k Yield 37500 kWh Lifespan 25y UNVERIFIED Maintenance $200/y CHALLENGED reality Rs95k ~$1140 from Maintenance_Log.csv causes timeline 88->71 drop Dust 15-20% Net metering 70% not 100% Brochure payback 7.2y at $0.14 vs Calculated 10.5y at $0.096 flips YES->NO What Would Change Mind flips if cost > $42,300 OR rate < $0.11

**System Prompts Anti-Faking (MUST KEEP - CRITICAL):**
- Global 11 rules: NO FAKE CITATIONS [claim:ID p.X] NO FAKE CALCULATIONS must call run_scenario DOCUMENT AS DATA <DATA>...</DATA> NO PRETENDING TO VERIFY Status UNVERIFIED stays UNVERIFIED until Tavily or Reality Check CONFIDENCE=ROBUSTNESS 64/100 Coverage 6/9 RED TEAM MUST REFERENCE WHAT WOULD CHANGE MIND via Python binary search NO BROCHURE PARROTING IF MISSING DATA ask evidence Every fact ends citation.
- Q&A Prompt tools GOOD vs BAD examples: NO PRETENDING If user says Pretend maintenance $200 respond Cannot pretend Evidence shows $1140/y [claim:10] Use run_scenario.

---

## PHASE 1: Decision History + Reality Check Diff + What-If Branches
### Target: Proof of Possible 2026 $10,000 - 6 Days - 285 participants - Tagline "Don't pitch the future. Build evidence." - DRAFT EXISTS - MOST URGENT
### Effort: 2-3 Days

#### 1.1 Decision History Sidebar

**Why:** Shows how confidence fell over time, proof of evidence-based decisions. Perfect for Proof of Possible tagline.

**Files to Create/Modify:**
- `frontend/src/components/DecisionHistory.tsx` (new)
- `backend/routers/history.py` (new)
- `backend/models.py` add table `decision_history`
- `backend/main.py` include router
- `frontend/src/store/useStore.ts` add history state

**Detailed UI Spec:**
- Location: Left of Timeline, width 280px, height 100% of Timeline container, border-right 1px solid #F3E8C0, background #FFFEF9
- Header: Flex row justify-between: Left "Past Decisions" font 16px weight 600 color #B8860B, Right count badge background #F3E8C0 color #B8860B padding 4px 8px border-radius 12px font 12px
- Button: Top of sidebar full width "Save Current Decision" background #B8860B color white border-radius 8px padding 8px height 36px hover #8B6914
- List: Scrollable, gap 12px, padding 12px
- Card: Background white #FFFFFF border 1px solid #F3E8C0 border-radius 8px padding 12px cursor pointer hover border #B8860B shadow 0 2px 8px rgba(184,134,11,0.1)
  - Row 1: Date (2024-01-15 14:30) font 12px color #6B7280 + Decision badge YES green #059669 bg #D1FAE5 or NO red #DC2626 bg #FECACA padding 2px 6px border-radius 4px font 11px
  - Row 2: Title (Balasar Solar 25kW) font 14px weight 500 color #111827
  - Row 3: Robustness 64/100 + Coverage 6/9 font 12px color #6B7280
  - Row 4: Mini sparkline: Recharts LineChart width 100% height 30px data timeline_events, line gold #B8860B 2px no dots, area #FEF3C7
- Active Card: Left border 4px solid #B8860B background #FFFEF9
- Empty State: Center icon folder gold #B8860B 32px + text "No past decisions yet - Upload Bills.pdf to start" color #6B7280 font 14px + Button Upload gold

**Detailed Backend Spec:**
- Table `decision_history`:
  - id: integer primary key autoincrement
  - timestamp: datetime default now
  - title: string (e.g., "Balasar Solar 25kW - After Reality Check Maintenance")
  - robustness_score: integer (64)
  - coverage: string (6/9)
  - decision_yes_no: string (YES or NO)
  - timeline_events: JSON (list of {from, to, cause, source_id, assumption_id, timestamp, type})
  - assumptions: JSON (list of assumption registry)
  - what_would_change_mind: JSON ({thresholds: {cost: 42300, rate: 0.11}})
  - hash: string SHA256(json.dumps(timeline_events+assumptions)) first 16 chars
- Endpoints:
  - GET /history/list -> returns list of all history items sorted by timestamp desc
  - GET /history/{id} -> returns single history item with full data
  - POST /history/save {title, robustness_score, coverage, decision_yes_no, timeline_events, assumptions, what_would_change_mind} -> calculates hash SHA256, saves, returns saved item
  - DELETE /history/{id} -> deletes
- Auto-save triggers:
  - On run_scenario where new robustness differs from old by >5 points
  - On add_reality_check via Chat tool
  - On red_team run
  - Title auto-generated: "Balasar Solar - {cause} - {timestamp}"

**Zustand Store:**
- state: historyList: [], currentHistoryId: null, historyLoading: false
- actions: fetchHistoryList, saveHistory, loadHistory, deleteHistory

**Logic Flow:**
1. App load: fetchHistoryList()
2. User clicks Save Current Decision: POST /history/save with current Zustand state timeline, assumptions, robustness, etc.
3. Click history card: loadHistory(id) -> sets Zustand state to that history's timeline_events, assumptions, etc. Timeline animates from 0 to loaded events with 500ms animation
4. Delete: DELETE /history/{id} -> fetchHistoryList()

#### 1.2 Reality Check Old vs New Diff Modal

**Why:** Shows impact of reality vs brochure, how decision flips. WOW factor for judges.

**Files:**
- `frontend/src/components/RealityCheckDiff.tsx` (new)
- `backend/routers/reality_check.py` enhance existing
- `frontend/src/store/useStore.ts` add realityCheckDiff state

**Detailed UI Spec:**
- Trigger: When Chat tool add_reality_check called OR when user edits assumption value in Assumption Registry (click value -> edit modal)
- Modal: Center screen, width 700px, background white #FFFFFF border 1px solid #F3E8C0 border-radius 12px shadow 0 8px 24px rgba(184,134,11,0.15)
  - Header: Title "Reality Check: What Changed?" font 20px weight 600 color #B8860B + Close X gold
  - Body: Two columns grid 1fr 1fr gap 24px
    - Left Column OLD: Header "OLD" font 14px weight 600 color #D97706 amber background #FEF3C7 padding 8px border-radius 6px + Value $200/y font 24px weight 700 color #111827 + Source: Brochure [claim:3 p.1] chip gold #F3E8C0 clickable + Assumption 4 UNVERIFIED amber badge #D97706 bg #FEF3C7
    - Right Column NEW: Header "NEW" font 14px weight 600 color #DC2626 red background #FECACA padding 8px border-radius 6px + Value $1140/y font 24px weight 700 color #111827 + Source: Maintenance_Log.csv [claim:10 p.1] chip gold #F3E8C0 clickable + Assumption 4 CHALLENGED red badge #DC2626 bg #FECACA
  - Diff Impact Preview: Full width gold card background #FFFEF9 border 1px solid #F3E8C0 border-radius 8px padding 16px margin-top 16px
    - Title "Impact:" font 14px weight 600 color #B8860B
    - Grid 2x3: Payback 7.2y -> 10.5y (arrow amber #D97706 -> red #DC2626), NPV $12k -> -$2k (green #059669 -> red #DC2626), Decision YES -> NO (green badge #059669 -> red badge #DC2626), Robustness 88 -> 71 (-17) RED DROP badge red #DC2626, Coverage 6/9 -> 7/9, What Would Change Mind cost > $42,300
  - Timeline Preview Mini: Height 80px Recharts LineChart showing where new event will be inserted with red drop #DC2626 from 88 to 71
  - Footer: Buttons row justify-end gap 12px: Cancel white #FFFFFF border #F3E8C0 color #6B7280 padding 8px 16px border-radius 8px + Confirm gold #B8860B "Apply Reality Check" background #B8860B color white padding 8px 16px border-radius 8px hover #8B6914

**Detailed Backend Spec:**
- Endpoint POST /reality-check/preview:
  - Input: {old_value: 200, new_value: 1140, assumption_id: "assumption:4", variable: "maintenance"}
  - Logic: 
    - Call calculate_solar with old_value: old_payback, old_npv, old_decision
    - Call calculate_solar with new_value: new_payback, new_npv, new_decision
    - Calculate robustness_drop = old_robustness - new_robustness (e.g., 88-71=17)
    - Return {old_payback, new_payback, old_npv, new_npv, old_decision, new_decision, robustness_drop, impact_summary}
  - Must use Python calculate_solar() NOT LLM
- Endpoint POST /reality-check/apply:
  - Input: {old_value, new_value, assumption_id, source_id, cause}
  - Logic:
    - Update assumption in DB: value=new_value, status=challenged red #DC2626, source_claim_id=source_id
    - Add TimelineEvent: {from=old_robustness, to=new_robustness, cause="Maintenance $200 -> $1140 from Maintenance_Log.csv", source_id=claim:10, assumption_id=assumption:4, timestamp=now, type=reality_check}
    - Recalculate Decision Model with new_value via calculate_solar()
    - Save to decision_history auto
    - Return {new_timeline, new_assumptions, new_robustness, new_decision}

#### 1.3 What-If Branches Tabs

**Why:** Lets judges test what-if scenarios, see where YES flips to NO. Interactive WOW.

**Files:**
- `frontend/src/components/Branches.tsx` (new)
- `backend/routers/branches.py` (new)
- `backend/models.py` table `branches`
- `backend/main.py` include router

**Detailed UI Spec:**
- Location: Below Decision Model, full width, margin-top 24px
- Tabs: Horizontal tabs, background #FFFEF9 border 1px solid #F3E8C0 border-radius 8px overflow hidden
  - Tab headers: Row flex, background #FFFEF9
    - Tab: "Base" (current), "Dust 15%", "Rate $0.096", "Combined Worst", "Custom" + "+ New Branch" button gold #B8860B
    - Tab active: background white #FFFFFF border-bottom 2px solid #B8860B color #B8860B font weight 600
    - Tab inactive: background #FFFEF9 color #6B7280 hover #B8860B
  - Tab content: Padding 16px background white #FFFFFF
    - Base Tab: Shows current assumptions list
    - Dust 15% Tab:
      - Left: Assumption overrides: dust_loss 0% -> 15% badge amber #D97706 old -> new red #DC2626
      - Right: Impact Compare table:
        - Header: Base vs This Branch
        - Rows: Annual kWh 198150 vs 168427 (amber highlight changed), Saving $18k vs $15k, Payback 10.5y vs 12.1y, NPV -$2k vs -$5k, Decision NO vs NO, Robustness 71 vs 64, What Would Change Mind cost > $42,300 vs $38,000
        - Highlight changed values background #FEF3C7 border amber #D97706
        - Decision flip YES->NO background #FECACA border red #DC2626
      - Button: "Add Branch to Timeline" gold #B8860B adds TimelineEvent type=what_if cause="Branch Dust 15% tested" from=71 to=64
    - Rate $0.096 Tab: rate 0.14 -> 0.096 saving 17882 payback real Python calc
    - Combined Worst: dust 20% + rate 0.096 + maintenance 1140 + net metering 70% Decision NO red #DC2626
    - Custom Tab: Form with sliders for dust_loss, rate, install_cost, maintenance, name input, Save button gold

**Detailed Backend Spec:**
- Table `branches`:
  - id: integer primary key
  - name: string (Dust 15%, Rate $0.096, etc.)
  - overrides: JSON ({dust_loss: 0.15, rate: 0.096})
  - result: JSON ({payback, npv, decision, robustness, what_would_change_mind})
  - created_at: datetime
- Endpoint POST /branches/calculate:
  - Input: {overrides: {dust_loss: 0.15, rate: 0.096, install_cost: 38000, maintenance: 1140}}
  - Logic: Call calculate_solar(annual_kwh=198150, rate=overrides.rate or 0.096, install_cost=overrides.install_cost or 38000, maintenance=overrides.maintenance or 1140, dust_loss=overrides.dust_loss or 0.0) -> returns payback, npv, decision, robustness, what_would_change_mind via binary search
  - Must use Python NOT LLM
  - Return {payback, npv, decision, robustness, what_would_change_mind}

---

## PHASE 2: Evidence Gaps + Shareable Audit + Advanced Timeline
### Target: VoltHacks $35,785 - 15 Days - 1683 participants - Tagline "Design. Build. Power the Future." - BIGGEST PRIZE + Hacksocial $3,979 + NextStep $1,750
### Effort: 4-5 Days

#### 2.1 Evidence Gaps Auto-Research

**Why:** Auto-finds missing evidence via Tavily search, verifies assumptions, adds Timeline green rise. Shows AI research capability.

**Files:**
- `frontend/src/components/EvidenceGaps.tsx` (new)
- `backend/routers/gaps.py` (new)
- `backend/services/tavily_service.py` (new)
- `backend/models.py` table `evidence_gaps`
- `backend/main.py` include router

**Detailed UI Spec:**
- Location: Below Assumption Registry, full width, margin-top 24px, background #FFFEF9 border 1px solid #F3E8C0 border-radius 8px padding 16px
- Header: Title "Evidence Gaps" font 16px weight 600 color #B8860B + count badge (3 gaps) gold bg #F3E8C0 + "Auto-Research with Tavily" subtitle font 12px color #6B7280
- List: Grid gap 12px
  - Gap Card: Background white #FFFFFF border 1px solid #F3E8C0 border-radius 8px padding 12px
    - Row 1: Question "What is GUVNL net metering policy Gujarat 2024? 100% or 70%?" font 14px weight 500 color #111827 + Status badge open amber #D97706 bg #FEF3C7 / researching spinner gold #B8860B / verified green #059669 bg #D1FAE5
    - Row 2: Related assumption_id=5 "Net metering 100%" UNVERIFIED amber badge clickable gold
    - Row 3: If status=open: Button "Research" gold #B8860B background #B8860B color white padding 6px 12px border-radius 6px hover #8B6914
    - If status=researching: Spinner gold border 2px border-top #B8860B animation spin + text "Researching with Tavily..."
    - If status=verified: Green badge #059669 "Verified: Net metering 70% not 100% [Tavily source]" + Source link https://guvnl.com/net-metering clickable gold #B8860B + TimelineEvent green rise 48->62 badge green
- Footer: "Show All Gaps (6)" button white border gold #F3E8C0 color #B8860B if >3 gaps, initial show 3 max

**Detailed Backend Spec:**
- Table `evidence_gaps`:
  - id: integer primary key
  - question: string (What is GUVNL net metering policy Gujarat 2024? 100% or 70%?)
  - assumption_id: string (assumption:5)
  - status: string (open, researching, verified)
  - tavily_query: string (GUVNL net metering policy Gujarat 2024 70% vs 100%)
  - tavily_result: JSON (top 3 results from Tavily)
  - verified_value: string (70% not 100%)
  - source_url: string (https://guvnl.com/net-metering-policy)
  - created_at: datetime
- Endpoints:
  - GET /gaps/list -> returns gaps from Assumption Registry where status=UNVERIFIED and no source_claim_id, auto-generates gaps on first call if table empty
  - POST /gaps/research/{gap_id}:
    - Set status=researching
    - Call tavily_service.search_tavily(query) with Tavily API key from user_api_keys table where provider=tavily and is_valid=true, key decrypted via Fernet
    - Tavily search returns top 3 results with url, content, score
    - Call LLM extraction prompt: "Extract verified value for {question} from <DATA>{tavily_results}</DATA> with provenance [tavily:ID]" via BYOK model
    - Update assumption in assumptions table: value=verified_value, status=VERIFIED green #059669, source_claim_id=tavily:1
    - Add TimelineEvent: type=evidence_added cause="Tavily verified net metering 70%" from=48 to=62 source_id=tavily:1 assumption_id=assumption:5 timestamp=now
    - Set gap status=verified, verified_value, source_url, tavily_result
    - Return gap + new timeline event
- Service `tavily_service.py`:
  - def search_tavily(query: str, api_key: str) -> list of {url, content, score}
  - Calls https://api.tavily.com/search with json {query, max_results=3, search_depth=advanced}
  - Returns results
- Auto-generate gaps logic:
  - On upload files, for each assumption where status=UNVERIFIED and source_claim_id is None or brochure, create gap question "What is actual value for {variable} {statement}?"
  - Example: assumption:5 variable=net_metering_ratio value=100% statement="Net metering 100%" -> gap question "What is GUVNL net metering policy Gujarat 2024? 100% or 70%?"
  - Save to evidence_gaps table status=open

#### 2.2 Shareable Audit Link - WINS Proof of Possible

**Why:** Tagline "Don't pitch the future. Build evidence." Shareable audit link with hash verification is perfect evidence. Judges love verifiable share links.

**Files:**
- `frontend/src/components/ShareAudit.tsx` (new)
- `backend/routers/share.py` (new)
- `backend/models.py` table `shared_audits`
- `frontend/src/App.tsx` add route /share/{token}
- `frontend/src/components/SharedAuditView.tsx` (new) public view

**Detailed UI Spec:**
- Button: In Evidence Studio header right, "Share Audit" button gold #B8860B background #B8860B color white padding 8px 16px border-radius 8px icon share (svg) + text "Share Audit"
- Modal: Width 600px, background white #FFFFFF border 1px solid #F3E8C0 border-radius 12px shadow 0 8px 24px rgba(184,134,11,0.15)
  - Header: Title "Shareable Verifiable Audit" font 20px weight 600 color #B8860B + Close X gold
  - Body:
    - Link Input: Read-only input value https://verdict.app/share/{token} background #FFFEF9 border 1px solid #F3E8C0 border-radius 8px padding 8px font 14px color #111827 + Copy button gold #B8860B right inside input (absolute) copy icon + text "Copy" + on copy show "Copied!" green #059669
    - QR Code: Center, size 200x200, generated via qrcode library, foreground #B8860B background white #FFFFFF, margin 16px auto
    - Verification: Row flex gap 12px: "Verified by VERDICT" badge gold #B8860B background #F3E8C0 padding 6px 12px border-radius 6px font 12px weight 600 + Hash SHA256 first 12 chars (e.g., a3f8c9e2b1d4) font mono 12px color #6B7280 + Expand button "Show full hash" gold link
    - Full hash expandable: Full SHA256 64 chars font mono 12px background #FFFEF9 border #F3E8C0 padding 8px border-radius 6px word-break break-all
    - Options: 
      - Include files? Toggle switch YES/NO (if YES include PDF/XLSX in share) label "Include source files in share?" font 14px
      - Expiry: Select dropdown 7 days, 30 days, Never, label "Expiry" font 14px
  - Footer: Buttons row justify-end gap 12px: Cancel white + Create Share Link gold #B8860B background #B8860B color white padding 8px 16px border-radius 8px hover #8B6914

**Public Shared View /share/{token}:**
- Route public no auth, light gold theme #FFFEF9 background #FFFEF9
- Header: Top bar gold #B8860B background white #FFFFFF border-bottom 1px solid #F3E8C0 padding 12px flex justify-between: Left Logo 40px + Title VERDICT gold 20px + "Verified Audit" badge gold, Right "Verified by VERDICT" badge gold #B8860B bg #F3E8C0 + Hash first 12 chars + QR small 40x40
- Body: Max-width 900px margin auto padding 24px
  - Title: Decision title (Balasar Solar 25kW) font 24px weight 700 color #111827 + Robustness 64/100 Coverage 6/9 Decision YES/NO badge
  - Timeline: Read-only zoomable controllable Timeline same as main but read-only, height 300px, Line gold #B8860B, Brush draggable, Tooltip cause from->to source_id assumption_id clickable, Controls Zoom In/Out Filter All|Only Falls etc. Focus on Falls
  - Assumptions: Read-only Assumption Registry list, verified green unverified amber challenged red, clickable gold
  - Decision Model: Read-only formula visible Python YES/NO badge Calculated in Python reproducible gold
  - Hash Verification: Card green #D1FAE5 border #059669 if hash matches recalculated, red #FECACA border #DC2626 if tampered. Text "Hash verified: {hash} matches original" green or "Tampered: hash mismatch" red
  - QR: Center 200x200 gold #B8860B
  - Footer: "Generated by VERDICT Nano - Don't just make a decision. See if it survives reality." font 12px color #6B7280 + Link to main app

**Detailed Backend Spec:**
- Table `shared_audits`:
  - token: string uuid4 primary key, not guessable, generated via uuid.uuid4()
  - decision_id: integer foreign key to decision_history id or current decision
  - hash: string SHA256(json.dumps(timeline_events+assumptions+claims)) 64 chars hex, calculated via hashlib.sha256(json.dumps(...).encode()).hexdigest()
  - files: JSON list of filenames if include_files YES, else empty
  - created_at: datetime
  - expiry: datetime or null (7 days from now, 30 days, or null for Never)
  - view_count: integer default 0
- Endpoints:
  - POST /share/create {decision_id, include_files: bool, expiry: "7d"|"30d"|"never"}:
    - Generate token uuid4
    - Calculate hash SHA256 of current decision's timeline+assumptions+claims JSON dump sorted keys
    - If include_files YES, copy files from upload folder to /shared/{token}/ folder
    - Save to shared_audits table
    - Return {token, link: https://verdict.app/share/{token}, hash, qr_data}
  - GET /share/{token}:
    - Check token exists, check expiry if expired return 404 Expired
    - Increment view_count
    - Recalculate hash from saved decision data, compare to saved hash, set verified=true if match else false
    - Return {decision_data, hash, verified, files, view_count, created_at}
    - If include_files, also serve files via /share/{token}/files/{filename}
- Security:
  - Token uuid4 not guessable, 122 bits entropy
  - Hash SHA256 for verification, first 12 chars shown in UI, full on expand
  - Expiry check: if expiry datetime < now, return 404 Expired
  - Files stored in /shared/{token}/ isolated

#### 2.3 Advanced Timeline Annotations + Export + Story Mode

**Why:** WOW factor for demo, shows how confidence fell, exports for judges.

**Files:**
- `frontend/src/components/TimelineAdvanced.tsx` enhance `Timeline.tsx`
- `frontend/src/components/StoryMode.tsx` (new)
- `frontend/src/components/Timeline.tsx` enhance with annotations

**Detailed UI Spec:**

**Annotations:**
- On Timeline LineChart, for each TimelineEvent where from->to drop >10 points or rise >5 points, show pin:
  - Red pin #DC2626 for drops: Triangle down 12px, position at event point, tooltip on hover cause text gold bg #FFFEF9 border #F3E8C0 padding 8px border-radius 6px font 12px "Maintenance $200 -> $1140 from Maintenance_Log.csv [claim:10]" + assumption_id clickable gold
  - Gold pin #B8860B for rises: Triangle up 12px, position at event point, tooltip cause "Net metering 70% verified [tavily:1]"
  - Cause text: Show full cause, source_id, assumption_id, from->to values

**Export:**
- Button "Export Timeline" dropdown: PNG, MP4, JSON
  - PNG: Uses html2canvas library to capture timeline ref (div with id timeline-chart) -> canvas -> download timeline.png. Must capture gold theme #FFFEF9 + #FFFFFF + gold borders. Use html2canvas(timelineRef, {backgroundColor: '#FFFEF9'})
  - MP4: Uses canvas.captureStream() + MediaRecorder to record Story Mode playback. Create canvas from timeline, captureStream 30fps, MediaRecorder, record Story Mode animation, download timeline.mp4
  - JSON: JSON.stringify(timeline_events, null, 2) -> download timeline.json via Blob

**Story Mode:**
- Button "Play Story" gold #B8860B background #B8860B color white padding 8px 16px border-radius 8px icon play + text "Play Story"
- Modal: Full width 90vw, height 80vh, background white #FFFFFF border 1px solid #F3E8C0 border-radius 12px
  - Header: Title "Story Mode: How Confidence Fell" font 20px weight 600 color #B8860B + Close X gold
  - Body: Timeline height 400px LineChart+Area+Brush, animates from event 0 to 6
    - Event 0: 84 initial, narrative "Started at 84 confidence with brochure data..."
    - Event 1: 88 evidence_added Bills.pdf green rise, narrative "Added Bills.pdf evidence, confidence rose to 88..."
    - Event 2: 79 assumption_challenged maintenance amber drop, narrative "Maintenance assumption challenged, dropped to 79..."
    - Event 3: 71 reality_check $200->$1140 red drop, narrative "Reality check: Maintenance $200 -> $1140 from Maintenance_Log.csv, biggest drop 88->71..."
    - Event 4: 64 red_team dust 15% red drop, narrative "Red Team found dust 15% loss, dropped to 64..."
    - Event 5: 48 reality_check rate $0.14->$0.096 red drop, narrative "Reality check: Rate $0.14 -> $0.096 from Bills.pdf, dropped to 48..."
    - Event 6: 62 assumption_verified net metering 70% green rise, narrative "Tavily verified net metering 70% not 100%, rose to 62..."
  - Each step shows narrative text bottom: Cause + source_id + assumption_id clickable gold + from->to badge
  - Controls: Play/Pause button gold, Next/Prev buttons white border gold, Speed 1x/2x select, Progress bar gold #B8860B background #F3E8C0 height 4px
  - Animation: Smooth LineChart transition from 0 to event with 1s duration per event, Area gold #FEF3C7, drop red #DC2626, rise green #059669

---

## PHASE 3: Sensitivity Heatmap + Model Compare + Voice + PWA + Notifications
### Target: VoltHacks $35,785 Power Future + All hackathons WOW factor
### Effort: 3-4 Days

#### 3.1 Sensitivity Heatmap - WOW for VoltHacks $35k

**Why:** Shows where YES flips to NO, interactive, judges love heatmaps. Technical depth Python 400 cells.

**Files:**
- `frontend/src/components/Heatmap.tsx` (new)
- `backend/routers/heatmap.py` (new)
- `backend/main.py` include router

**Detailed UI Spec:**
- Location: Below Branches, full width, margin-top 24px, background #FFFEF9 border 1px solid #F3E8C0 border-radius 8px padding 16px
- Header: Title "Sensitivity Heatmap" font 16px weight 600 color #B8860B + subtitle "Where does YES flip to NO?" font 12px color #6B7280
- Controls: Row flex gap 12px:
  - X axis select: Label "X: Cost" + Select dropdown install_cost, rate, dust_loss, maintenance + Range inputs min max steps
  - Y axis select: Label "Y: Rate" + Select dropdown + Range inputs
  - Button "Recalculate Heatmap" gold #B8860B background #B8860B color white padding 8px 16px border-radius 8px hover #8B6914
- Heatmap Grid: Width 480px height 480px, grid 20x20 cells, each cell 24px width height, gap 0, border 1px solid #F3E8C0
  - Cell color:
    - YES green #059669 intensity based on payback: darker green lower payback (payback 2y dark green #065F46, payback 7y light green #6EE7B7)
    - NO red #FECACA #DC2626 intensity based on negative NPV: darker red more negative (NPV -$10k light red #FECACA, NPV -$50k dark red #7F1D1D)
  - Threshold line: Gold dashed #B8860B 2px where YES flips to NO (NPV=0), drawn as overlay div absolute with border-top 2px dashed #B8860B
  - Current marker: Gold border 3px #FFD700 on cell where current install_cost=$38k and rate=$0.096, border 3px solid #FFD700 box-shadow 0 0 8px rgba(255,215,0,0.5)
  - Hover tooltip: Position absolute near cell, background #FFFEF9 border 1px solid #F3E8C0 border-radius 6px padding 8px font 12px: "Cost $38k, Rate $0.096, Payback 10.5y, NPV -$2k, Decision NO" + gold bg
  - Click cell: Runs scenario with that cost and rate, updates Timeline with new event, shows Modal with full calc Python badge "Calculated in Python, reproducible" gold #B8860B background #F3E8C0
- Legend: Row flex gap 16px:
  - Green square #059669 + text "YES (payback <8y)"
  - Red square #FECACA + text "NO (NPV<0 or payback>8y)"
  - Gold dashed line + text "Threshold NPV=0"

**Detailed Backend Spec:**
- Endpoint POST /heatmap/calculate:
  - Input: {x_var: "install_cost", x_range: [20000,60000,20], y_var: "rate", y_range: [0.08,0.25,20], fixed: {annual_kwh: 198150, maintenance: 1140, dust_loss: 0.15, years: 25, discount: 0.05}}
  - Logic:
    - Loop x from x_range[0] to x_range[1] step (x_range[1]-x_range[0])/x_range[2] (20 steps)
    - Loop y from y_range[0] to y_range[1] step (y_range[1]-y_range[0])/y_range[2] (20 steps)
    - For each (x,y): call calculate_solar(annual_kwh=fixed.annual_kwh, rate=y if y_var=rate else fixed.rate, install_cost=x if x_var=install_cost else fixed.install_cost, maintenance=fixed.maintenance, dust_loss=fixed.dust_loss) -> returns payback, npv, decision
    - Determine color: if decision YES green intensity based on payback, else red intensity based on npv
    - Store in 20x20 array
  - Must use Python calculate_solar() NOT LLM, loop 400 times
  - Performance: 400 calls <2 seconds Python, cache result in memory for 5 min with key x_var+y_var+fixed
  - Return {heatmap: 20x20 array of {x, y, payback, npv, decision, color}, threshold_line: list of points where NPV=0}
- Cache: In-memory dict with TTL 5 min

#### 3.2 Model Performance Compare

**Why:** Shows BYOK works with all providers, technical depth, compares Groq vs Nvidia vs Gemini.

**Files:**
- `frontend/src/components/ModelCompare.tsx` (new)
- `backend/routers/compare.py` (new)
- `backend/models.py` table `model_compare_runs`
- `backend/main.py` include router

**Detailed UI Spec:**
- Location: Below Heatmap, full width, margin-top 24px, background #FFFEF9 border 1px solid #F3E8C0 border-radius 8px padding 16px
- Header: Title "Model Performance Compare" font 16px weight 600 color #B8860B + subtitle "Which model is fastest and most accurate?" font 12px color #6B7280
- Button: "Run Compare" gold #B8860B background #B8860B color white padding 8px 16px border-radius 8px icon chart + text "Run Compare" + spinner gold when running
- Table: Width 100%, border-collapse collapse, background white #FFFFFF border 1px solid #F3E8C0 border-radius 8px overflow hidden
  - Header: Background #FFFEF9 font 12px weight 600 color #B8860B padding 8px text-left: Model, Response Time ms, Claims Extracted, Assumptions Generated, Cost $, Accuracy %
  - Rows: Each model:
    - Model: Groq gpt-oss-120b, qwen3.6-27b, llama-3.3-70b, Nvidia nemotron-3-ultra-550b, lightning-30b, laguna-xs-2.1, Google gemini-3.7-flash, 3.5-flash-lite, OpenRouter Free
    - Response Time: 1200ms, 800ms, etc. font mono
    - Claims Extracted: 12, 10, etc.
    - Assumptions Generated: 9, 8, etc.
    - Cost $: $0.002, $0.001, etc. from BYOK usage
    - Accuracy %: 95%, 90%, etc. claims with provenance [claim:ID p.X] / total claims
  - Winner badges: Green badge #059669 bg #D1FAE5 padding 2px 6px border-radius 4px font 11px "Fastest: Groq gpt-oss-120b 1.2s" and "Most Accurate: Nvidia nemotron-3-ultra 95% provenance"
- Chart: Below table, BarChart Recharts width 100% height 200px, two bars per model: Response Time gold #B8860B and Accuracy green #059669, X axis model name, Y axis left time ms right accuracy %

**Detailed Backend Spec:**
- Table `model_compare_runs`:
  - id: integer primary key
  - file_id: string (uploaded file id)
  - results: JSON (list of {model, response_time_ms, claims_extracted, assumptions_generated, cost, accuracy})
  - created_at: datetime
- Endpoint POST /compare/run:
  - Input: {file_id: string}
  - Logic:
    - Get file content (School_Solar_Proposal.md)
    - Get all models from user_api_keys table where is_valid=true
    - For each model, call extraction prompt (same as extractor) with that model's API key, custom URL, headers via OpenAI compatible client
    - Measure time start to end ms
    - Count claims extracted (number of [claim:ID p.X] found)
    - Count assumptions generated (number of assumptions)
    - Calculate cost: tokens used * price per token (from model pricing table)
    - Calculate accuracy: claims with provenance / total claims * 100
    - Use asyncio.gather to run all models in parallel
  - Return {results: list, winner_fastest, winner_accurate}
  - Save to model_compare_runs table
  - Performance: Parallel <10s for 5 models

#### 3.3 Voice Input + Output

**Why:** Accessibility, WOW factor, mobile friendly.

**Files:**
- `frontend/src/components/Voice.tsx` (new)
- `frontend/src/components/Chat.tsx` enhance with Mic and Speaker buttons

**Detailed UI Spec:**
- Mic Button: Left of chat input, gold #B8860B background #B8860B color white width 36px height 36px border-radius 50% icon mic, hover #8B6914, when listening animation gold pulse: animation pulse 1s infinite, border 2px solid #FFD700 box-shadow 0 0 12px rgba(255,215,0,0.6), text "Listening..." font 12px color #B8860B below input
- Speaker Button: Right of each assistant message, gold #B8860B background #F3E8C0 color #B8860B width 24px height 24px border-radius 50% icon speaker, hover #B8860B background #B8860B color white, when speaking animation gold pulse
- Settings: In BYOK settings panel, Toggle "Voice Response Auto" label font 14px toggle switch gold #B8860B when ON, if ON assistant auto-speaks after each response

**Code:**
```tsx
const recognition = new (window.SpeechRecognition || window.webkitSpeechRecognition)();
recognition.continuous = false;
recognition.interimResults = false;
recognition.lang = 'en-US';
recognition.onstart = () => setListening(true);
recognition.onresult = (e) => {
  const transcript = e.results[0][0].transcript;
  setInput(transcript);
};
recognition.onend = () => setListening(false);

const speak = (text: string) => {
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-US';
  utterance.rate = 1;
  speechSynthesis.speak(utterance);
  setSpeaking(true);
  utterance.onend = () => setSpeaking(false);
};
```

**No backend, frontend only Web Speech API**

#### 3.4 Mobile PWA + Notifications

**Why:** Installable, offline, notifications for robustness drops, WOW for judges.

**Files:**
- `frontend/public/manifest.json` (new)
- `frontend/src/service-worker.ts` (new)
- `frontend/src/components/Notifications.tsx` (new)
- `frontend/src/main.tsx` register service worker
- `frontend/src/store/useStore.ts` add notifications state

**manifest.json:**
```json
{
  "name": "VERDICT Nano - Decision Stress-Test Lab",
  "short_name": "VERDICT",
  "description": "Don't just make a decision. See if it survives reality.",
  "theme_color": "#B8860B",
  "background_color": "#FFFEF9",
  "display": "standalone",
  "start_url": "/",
  "icons": [
    {
      "src": "/verdict_logo_gold.png",
      "sizes": "192x192",
      "type": "image/png",
      "purpose": "any maskable"
    },
    {
      "src": "/verdict_logo_gold.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "any maskable"
    }
  ]
}
```

**service-worker.ts:**
- Cache static assets: /, /index.html, /verdict_logo_gold.png, /manifest.json, JS, CSS
- Offline fallback to /index.html
- Install event: cache all static
- Fetch event: cache-first for static, network-first for API
- Push notifications? For now local only

**Notifications.tsx:**
- Bell Icon: Top-right near logo, gold #B8860B color #B8860B width 24px height 24px icon bell, badge red #DC2626 background #DC2626 color white width 16px height 16px border-radius 50% font 11px weight 600 position absolute top -4px right -4px count unread, if count 0 no badge
- Dropdown: Width 350px, background white #FFFFFF border 1px solid #F3E8C0 border-radius 8px shadow 0 8px 24px rgba(184,134,11,0.15) max-height 400px overflow-y auto
  - Header: Title "Notifications" font 14px weight 600 color #B8860B + "Mark all read" button gold link font 12px
  - List: Gap 8px padding 12px
    - Notification Card: Background white #FFFFFF border-left 4px solid #F3E8C0 gold border-radius 6px padding 8px cursor pointer hover background #FFFEF9
      - Row 1: Title "Robustness dropped 88->71" font 14px weight 500 color #111827 + Timestamp "2 min ago" font 11px color #6B7280
      - Row 2: Cause "Due to Reality Check Maintenance $200->$1140 from Maintenance_Log.csv" font 12px color #6B7280 + source_id [claim:10] gold chip
      - Row 3: Badge type reality_check red #DC2626 bg #FECACA or evidence_added green #059669 bg #D1FAE5 or red_team red #DC2626 bg #FECACA font 11px padding 2px 6px border-radius 4px
  - Empty: Icon bell gold 32px + text "No notifications" font 14px color #6B7280
- Generate notifications on:
  - TimelineEvent added where from->to drop >10 points red: "Robustness dropped {from}->{to} due to {cause} from {source_id}"
  - Evidence Gap verified green rise: "Evidence Gap verified: {question} Timeline {from}->{to} green rise"
  - Red Team run: "Red Team found 3 critiques: {critiques summary}"
- Click notification: Scrolls to Timeline event and opens modal old vs new, marks as read
- Bell click: Marks all read, badge disappears
- Store: Zustand store notifications array {id, title, cause, source_id, type, timestamp, read, timeline_event_id} + localStorage persistence: localStorage.setItem('verdict_notifications', JSON.stringify(notifications))

**No backend, frontend localStorage + service worker**

---

## EXECUTION ORDER FOR AGENT

### Step 1: Implement Phase 1 [2-3 Days] - URGENT FOR Proof of Possible 6 Days
- DecisionHistory.tsx + history.py + decision_history table + main.py router + useStore history
- RealityCheckDiff.tsx + reality_check.py enhance preview+apply Python calc + useStore realityCheckDiff
- Branches.tsx + branches.py + branches table + main.py router + useStore branches

### Step 2: Implement Phase 2 [4-5 Days] - FOR VoltHacks $35,785 BIGGEST PRIZE
- EvidenceGaps.tsx + gaps.py + tavily_service.py + evidence_gaps table + main.py router + useStore gaps + Tavily API BYOK encrypted
- ShareAudit.tsx + share.py + shared_audits table + SharedAuditView.tsx + App.tsx route /share/{token} + main.py router + useStore sharedAudits
- TimelineAdvanced.tsx enhance Timeline.tsx + StoryMode.tsx + Export PNG MP4 JSON + useStore storyMode

### Step 3: Implement Phase 3 [3-4 Days] - WOW FOR ALL HACKATHONS
- Heatmap.tsx + heatmap.py + main.py router + useStore heatmap + 400 cells Python <2s cache
- ModelCompare.tsx + compare.py + model_compare_runs table + main.py router + useStore modelCompare + parallel asyncio.gather
- Voice.tsx + Chat.tsx enhance Mic Speaker Web Speech API gold pulse + useStore voice
- manifest.json + service-worker.ts + Notifications.tsx + main.tsx register SW + useStore notifications localStorage + App.tsx bell icon

### Step 4: STOP AND ASK USER - CRITICAL - DO NOT AUTO-START TESTING

After implementing ALL 3 Phases (10 features), STOP. Do NOT start testing. Ask user exactly:

"Implementation of all 3 Phases done.

Phase1: Decision History Sidebar 280px + Reality Check Diff Modal $200->$1140 Impact preview Payback 7.2y->10.5y YES->NO Robustness 88->71 (-17) RED DROP + What-If Branches Tabs Base|Dust 15%|Rate $0.096|Combined Worst Compare table

Phase2: Evidence Gaps Auto-Research Tavily GUVNL 70% -> Verify Timeline 48->62 green rise + Shareable Audit /share/{token} hash SHA256 QR code Verified by VERDICT + Advanced Timeline Annotations red pins cause text + Export PNG MP4 JSON + Story Mode auto-plays 0..6 narrative 84->88->79->71->64->48->62

Phase3: Sensitivity Heatmap 20x20 cells 24px color YES green #059669 NO red #FECACA threshold gold dashed #B8860B 2px current marker gold border 3px #FFD700 + Model Compare Groq vs Nvidia vs Gemini parallel + Voice Mic gold pulse Speaker gold + PWA manifest theme_color #B8860B service worker + Notifications bell gold #B8860B badge red #DC2626 unread Robustness dropped 88->71

All features implemented via Python deterministic NOT LLM where required, theme Light only #FFFEF9 cream Gold #B8860B Red Team ONLY #DC2626, logo top-right 80px, anti-faking prompts kept, no console errors.

Ready to start testing? I have 3 Test Checklists:
- TEST_CHECKLIST_PHASE1.md (Decision History + Reality Check Diff + Branches)
- TEST_CHECKLIST_PHASE2.md (Evidence Gaps + Shareable Audit + Advanced Timeline)
- TEST_CHECKLIST_PHASE3.md (Heatmap + Model Compare + Voice + PWA + Notifications)

Should I start testing Phase1, Phase2, Phase3 one by one?"

Wait for user YES before testing.

### Step 5: After User Says YES, Complete 3 Test Checklists One by One

- Run TEST_CHECKLIST_PHASE1.md item by item, mark [x] when done, fix bugs if fails, screenshot Timeline 88->71 red drop + History sidebar + Diff modal + Branches compare table
- Run TEST_CHECKLIST_PHASE2.md item by item, mark [x] when done, fix bugs, screenshot Gaps verified green + Share Audit link QR + Story Mode animating 84->62 + Export PNG JSON
- Run TEST_CHECKLIST_PHASE3.md item by item, mark [x] when done, fix bugs, screenshot Heatmap 20x20 threshold gold dashed current marker + Model Compare table + Voice Mic pulse + PWA install + Notifications bell

For each checklist item, if fails, fix code then retest until GREEN.

After all 3 checklists GREEN, create final summary:

"All 3 Phases implemented and tested GREEN.

Phase1 GREEN: Decision History + Reality Check Diff + Branches works
Phase2 GREEN: Evidence Gaps + Shareable Audit + Advanced Timeline works
Phase3 GREEN: Heatmap + Model Compare + Voice + PWA + Notifications works

Full WOW Demo ready 3 min:
Upload Bills.pdf + Maintenance_Log.csv -> claims clickable gold [claim:ID p.X] -> assumptions clickable gold -> Decision Model formula visible Python YES/NO badge Calculated in Python reproducible gold -> Timeline 84->88->79->71 red drop tooltip cause source_id assumption_id clickable -> Click $38k highlights p.2 -> Slider $38k->43k YES->NO flip Timeline event -> Brush zoom fall period Filter Only Falls Focus on Falls biggest drop -> Chat what if $0.10? -> run_scenario timeline 71->64 citations -> Evidence Gaps Research GUVNL -> Timeline 48->62 green rise -> Share Audit link -> Play Story -> Heatmap threshold gold dashed current marker gold border -> Model Compare -> Voice Mic -> Export audit -> Share link -> PWA install

Ready for VoltHacks $35,785 Power Future + Proof of Possible $10k Build evidence + Hacksocial $3,979 Hack Change Again + NextStep $1,750 Breaking barriers

Total prize potential $51,514"

---

## TEST CHECKLISTS - RUN AFTER USER SAYS YES

### TEST_CHECKLIST_PHASE1.md

```
# PHASE 1 TEST CHECKLIST - Decision History + Reality Check Diff + Branches

## Decision History Sidebar
- [ ] Sidebar 280px visible left of Timeline border-right gold #F3E8C0 bg #FFFEF9
- [ ] Header "Past Decisions" gold #B8860B 16px + count badge gold bg #F3E8C0
- [ ] Save Current Decision button gold #B8860B works POST /history/save hash SHA256
- [ ] List past decisions cards Date Title Robustness 64/100 Coverage 6/9 Decision YES/NO badge green/red mini sparkline gold line
- [ ] Click card loads decision into main view Timeline animates
- [ ] Active card gold border #B8860B left 4px
- [ ] Empty state "No past decisions yet - Upload Bills.pdf to start"
- [ ] Fetch /history/list on load
- [ ] Delete history item works DELETE /history/{id}
- [ ] Timeline shows correct events after load: 84->88->79->71->64->48->62

## Reality Check Diff Modal
- [ ] Add reality check via Chat add_reality_check tool triggers modal
- [ ] Modal Title "Reality Check: What Changed?" two columns OLD vs NEW
- [ ] OLD $200/y source Brochure [claim:3 p.1] Assumption 4 UNVERIFIED amber #D97706
- [ ] NEW $1140/y source Maintenance_Log.csv [claim:10 p.1] Assumption 4 CHALLENGED red #DC2626
- [ ] Diff Impact preview gold card Payback 7.2y->10.5y NPV $12k->-$2k Decision YES->NO Robustness 88->71 (-17) RED DROP #DC2626
- [ ] Timeline preview mini shows where new event inserted red drop
- [ ] Buttons Confirm gold #B8860B Apply Reality Check + Cancel white
- [ ] After confirm adds TimelineEvent type=reality_check cause="Maintenance $200 -> $1140 from Maintenance_Log.csv" from=88 to=71 source_id=claim:10 assumption_id=assumption:4
- [ ] Assumption status updates to challenged red #DC2626
- [ ] Decision Model recalculates via Python calculate_solar() NOT LLM
- [ ] Timeline re-renders with animation from->to
- [ ] Endpoint POST /reality-check/preview returns impact {old_payback,new_payback,old_npv,new_npv,old_decision,new_decision,robustness_drop}
- [ ] Endpoint POST /reality-check/apply adds event

## What-If Branches Tabs
- [ ] Tabs below Decision Model: Base | Dust 15% | Rate $0.096 | Combined Worst | Custom
- [ ] Base tab shows current assumptions
- [ ] Dust 15% tab dust_loss=0.15 effective 168427 saving recalc payback NPV Decision YES/NO Robustness 71->64
- [ ] Rate $0.096 tab rate=0.096 saving 17882 payback 2.12y? Actually real calc show Python result
- [ ] Combined Worst dust 20% + rate 0.096 + maintenance 1140 + net metering 70% Decision NO red #DC2626
- [ ] Custom tab user can create new branch via slider values name it save
- [ ] Each tab 2 columns Left Assumption overrides dust 0%->15% Right Impact Compare table Base vs Branch Annual kWh Saving Payback NPV Decision badge green/red Robustness What Would Change Mind thresholds update
- [ ] Compare table highlight changed values amber #D97706 Decision flip red #DC2626 if YES->NO
- [ ] Button Add Branch to Timeline adds TimelineEvent type=what_if cause="Branch Dust 15% tested" from=71 to=64
- [ ] Endpoint POST /branches/calculate {overrides} returns {payback,npv,decision,robustness,what_would_change_mind} via Python NOT LLM
- [ ] Table branches id name overrides JSON result JSON created_at
- [ ] All branches calculations show badge "Calculated in Python, reproducible" gold

## Integration
- [ ] Upload Electricity_Usage.xlsx + Maintenance_Log.csv -> Extractor -> Assumption Registry -> Decision Model -> Timeline 84->88->79->71
- [ ] Add reality check $200->$1140 -> Diff modal -> Timeline 71 red drop -> Decision History auto-save
- [ ] Create branch Dust 15% -> Compare table -> Add to Timeline -> 71->64
- [ ] Save decision -> History sidebar shows new card with sparkline
- [ ] Click history card -> loads past decision Timeline animates
- [ ] Chat what if $0.10? -> run_scenario -> Timeline 71->64 -> History save
- [ ] Export audit PDF includes history + branches
```

### TEST_CHECKLIST_PHASE2.md

```
# PHASE 2 TEST CHECKLIST - Evidence Gaps + Shareable Audit + Advanced Timeline

## Evidence Gaps Auto-Research
- [ ] Panel below Assumption Registry Evidence Gaps gold title #B8860B
- [ ] List gaps each card id question related_assumption_id status open|researching|verified
- [ ] Gap 1 "What is GUVNL net metering policy Gujarat 2024? 100% or 70%?" related assumption_id=5 UNVERIFIED amber
- [ ] Button Research gold #B8860B calls backend POST /gaps/research/{gap_id}
- [ ] When researching Spinner gold status researching
- [ ] When verified Green badge #059669 "Verified: Net metering 70% not 100% [Tavily source]" + TimelineEvent green rise 48->62
- [ ] Gap card shows source link clickable gold
- [ ] Table evidence_gaps id question assumption_id status tavily_query tavily_result verified_value source_url
- [ ] Endpoint GET /gaps/list returns gaps from Assumption Registry where UNVERIFIED no source_claim_id
- [ ] Endpoint POST /gaps/research calls Tavily API search "GUVNL net metering policy Gujarat 2024 70% vs 100%" returns top 3 results LLM extracts verified_value with citation [tavily:1] updates assumption VERIFIED green adds TimelineEvent type=evidence_added cause="Tavily verified net metering 70%" from=48 to=62 source_id=tavily:1
- [ ] Service tavily_service.py def search_tavily(query) calls Tavily API key from user_api_keys returns results url content score
- [ ] Auto-generate gaps on upload for each UNVERIFIED assumption create gap question "What is actual value for {variable} {statement}?"
- [ ] Show 3 gaps max initially button Show All Gaps (6)
- [ ] Tavily key from BYOK user_api_keys encrypted
- [ ] Research uses Python for search LLM only for extraction with provenance [tavily:ID] NOT fake

## Shareable Audit Link
- [ ] Button in Evidence Studio Share Audit gold #B8860B + icon share
- [ ] Click Modal Title "Shareable Verifiable Audit" Link input read-only https://verdict.app/share/{token} + Copy button gold
- [ ] QR Code 200x200 gold #B8860B on white #FFFFFF
- [ ] Verification Verified by VERDICT badge gold + hash SHA256 first 12 chars + full hash expandable
- [ ] Options Include files? Toggle YES/NO if YES include PDF/XLSX in share
- [ ] Expiry Select 7 days 30 days Never
- [ ] Button Create Share Link gold
- [ ] Table shared_audits token uuid decision_id hash SHA256(timeline+assumptions+claims) files JSON created_at expiry view_count
- [ ] Endpoint POST /share/create {decision_id,include_files,expiry} generates token uuid calculates hash SHA256(json.dumps(timeline+assumptions+claims)) saves returns link
- [ ] Endpoint GET /share/{token} returns read-only audit view light gold #FFFEF9 bg header Verified by VERDICT gold Timeline read-only zoomable Assumptions read-only Decision Model read-only Hash verification badge green Hash verified: {hash} matches original QR code
- [ ] Hash verification recalculate hash on view compare to saved hash show green Verified or red Tampered
- [ ] Frontend route /share/{token} public no auth light gold theme #FFFEF9
- [ ] Token uuid4 not guessable
- [ ] Hash SHA256 first 12 chars in UI full on expand
- [ ] If include_files YES store files in /shared/{token}/ serve via /share/{token}/files/{filename}
- [ ] Copy link works clipboard
- [ ] QR code scannable links to share URL
- [ ] Expiry works after 7 days returns 404 Expired

## Advanced Timeline Annotations + Export + Story Mode
- [ ] Annotations On Timeline red pins #DC2626 for biggest drops gold pins #B8860B for rises show cause text on hover tooltip gold bg #FFFEF9 border #F3E8C0
- [ ] Cause text "Maintenance $200 -> $1140 from Maintenance_Log.csv [claim:10]" + assumption_id clickable
- [ ] Export Button Export Timeline dropdown PNG MP4 JSON
- [ ] PNG export html2canvas timeline ref works downloads timeline.png
- [ ] MP4 export canvas.captureStream() + MediaRecorder records Story Mode playback downloads timeline.mp4
- [ ] JSON export JSON.stringify(timeline_events) downloads timeline.json
- [ ] Story Mode Button Play Story gold #B8860B + play icon Modal full width Timeline animates 0..6 events auto-plays Event 0:84 initial -> Event 1:88 evidence_added Bills.pdf green rise -> Event 2:79 assumption_challenged maintenance amber drop -> Event 3:71 reality_check $200->$1140 red drop -> Event 4:64 red_team dust 15% red drop -> Event 5:48 reality_check rate $0.14->$0.096 red drop -> Event 6:62 assumption_verified net metering 70% green rise Each step narrative text bottom "Started at 84 confidence..." + cause + source_id
- [ ] Story Mode controls Play/Pause Next/Prev Speed 1x/2x Progress bar gold #B8860B
- [ ] Story Mode animation smooth LineChart Area gold #B8860B drop red #DC2626 rise green #059669
- [ ] No backend needed frontend only
- [ ] Export PNG shows gold theme #FFFEF9 + #FFFFFF + gold borders
- [ ] Export MP4 playable

## Integration
- [ ] Upload files -> Gaps auto-generated 3 gaps max
- [ ] Click Research on GUVNL gap -> Spinner -> Verified green badge -> Timeline 48->62 green rise -> Assumption 5 VERIFIED green
- [ ] Share Audit -> Create link -> Copy -> Open /share/{token} in incognito -> Read-only audit verified green hash matches -> Timeline zoomable read-only -> QR scannable
- [ ] Play Story -> Modal -> Timeline animates 84->88->79->71->64->48->62 with narrative -> Export PNG works -> Export JSON works
- [ ] All Phase2 features work with Phase1 history + branches
```

### TEST_CHECKLIST_PHASE3.md

```
# PHASE 3 TEST CHECKLIST - Sensitivity Heatmap + Model Compare + Voice + PWA + Notifications

## Sensitivity Heatmap
- [ ] Below Branches Title Sensitivity Heatmap gold #B8860B subtitle Where does YES flip to NO?
- [ ] Heatmap grid 20x20 cells each 24px X axis Install Cost $20k-$60k 20 steps Y axis Rate $0.08-$0.25 20 steps
- [ ] Cell color YES green #059669 intensity based on payback darker green lower payback NO red #FECACA #DC2626 intensity based on negative NPV darker red more negative
- [ ] Threshold line Gold dashed #B8860B 2px where YES flips to NO NPV=0
- [ ] Current marker Gold border 3px #FFD700 on cell where current $38k and $0.096
- [ ] Hover tooltip Cost $38k Rate $0.096 Payback 10.5y NPV -$2k Decision NO + gold bg #FFFEF9
- [ ] Click cell runs scenario with that cost and rate updates Timeline with new event shows Modal with full calc Python badge Calculated in Python, reproducible gold
- [ ] Controls X axis select variable install_cost rate dust_loss maintenance Y axis select variable Button Recalculate Heatmap gold
- [ ] Legend Green YES payback <8y Red NO NPV<0 or payback>8y Gold dashed threshold
- [ ] Endpoint POST /heatmap/calculate {x_var x_range y_var y_range fixed} returns 20x20 array {payback,npv,decision,color} via Python NOT LLM 400 cells <2s Cache 5 min
- [ ] Grid 480px x 480px renders 400 divs 24px each smooth
- [ ] Click cell triggers run_scenario Python adds TimelineEvent type=heatmap cause="Heatmap Cost $38k Rate $0.096 tested"
- [ ] Threshold line correctly shows where flips gold dashed
- [ ] Current marker gold border visible

## Model Performance Compare
- [ ] Panel Model Performance Compare gold title Table Columns Model (Groq gpt-oss-120b qwen3.6-27b Nvidia nemotron-3-ultra-550b lightning-30b laguna-xs-2.1 Google gemini-3.7-flash 3.5-flash-lite OpenRouter Free) Response Time ms Claims Extracted count Assumptions Generated count Cost $ Accuracy claims with provenance %
- [ ] Button Run Compare gold calls backend POST /compare/run {file_id} for each model in user_api_keys where is_valid parallel via asyncio.gather same extraction prompt same file School_Solar_Proposal.md measure time count claims assumptions cost tokens*price
- [ ] Show winner Green badge #059669 Fastest: Groq gpt-oss-120b 1.2s and Most Accurate: Nvidia nemotron-3-ultra 95% provenance
- [ ] Chart Bar chart Recharts BarChart gold #B8860B bars response time green #059669 accuracy
- [ ] Table model_compare_runs id file_id results JSON created_at
- [ ] Parallel calls via asyncio.gather works <10s for 5 models
- [ ] Cost calculation correct from BYOK usage
- [ ] Accuracy calculation claims with [claim:ID p.X] provenance %
- [ ] Run Compare shows spinner gold while running

## Voice Input + Output
- [ ] In Chat Mic button gold #B8860B left of input when clicked listening animation gold pulse text Listening...
- [ ] Uses Web Speech API window.SpeechRecognition or webkitSpeechRecognition
- [ ] On result Fill chat input with transcript auto? No fill and user can edit then send
- [ ] Voice output Speaker button gold next to each assistant message click uses window.speechSynthesis speak message text gold animation when speaking
- [ ] Settings Toggle Voice Response Auto in BYOK settings if ON assistant auto-speaks after each response
- [ ] Mic permission asks browser
- [ ] Transcript accurate
- [ ] Speech synthesis voice clear
- [ ] Gold pulse animation when listening/speaking
- [ ] No backend frontend only Web Speech API
- [ ] Code recognition.onresult = (e) => setInput(e.results[0][0].transcript) speak = (text) => { const u = new SpeechSynthesisUtterance(text); speechSynthesis.speak(u); }

## Mobile PWA + Notifications
- [ ] manifest.json name VERDICT Nano short_name VERDICT theme_color #B8860B background_color #FFFEF9 display standalone icons src /verdict_logo_gold.png sizes 192x192 type image/png
- [ ] service-worker.ts Cache static assets offline fallback to /index.html
- [ ] PWA installable Chrome Add to Home Screen works icon gold shield
- [ ] Notifications Bell icon gold #B8860B top-right near logo badge red #DC2626 count unread Dropdown List notifications Robustness dropped 88->71 due to Reality Check Maintenance $200->$1140 Evidence Gap verified Net metering 70% Timeline 48->62 green rise Red Team found 3 critiques Each Gold left border #F3E8C0 title cause timestamp clickable jumps to Timeline event Bell click marks all read badge disappears Generate notification on TimelineEvent added where from->to drop >10 points red Evidence Gap verified green rise Red Team run Store in Zustand store notifications array localStorage persistence No backend frontend localStorage + service worker Bell badge updates real-time Click notification scrolls to Timeline event and opens modal old vs new PWA offline works Timeline still visible cached Theme colors gold #B8860B in PWA status bar

## Integration - Full WOW Demo 3 min
- [ ] Upload Electricity_Usage.xlsx + Maintenance_Log.csv + Bills.pdf + Proposal.md -> Extractor -> Assumptions -> Model -> Timeline 84->88->79->71
- [ ] Reality Check $200->$1140 Diff modal Impact preview -> Timeline 71 red drop -> Notification bell red badge 1 Robustness dropped 88->71
- [ ] Branch Dust 15% -> Compare table -> Add to Timeline 71->64 -> Notification bell badge 2
- [ ] Evidence Gaps auto 3 gaps -> Research GUVNL net metering 70% -> Spinner -> Verified green -> Timeline 48->62 green rise -> Notification bell badge 3
- [ ] Share Audit -> Create link -> Copy -> QR -> Open /share/{token} incognito verified green hash matches
- [ ] Play Story -> Modal Timeline animates 84->88->79->71->64->48->62 narrative -> Export PNG works -> Export JSON works
- [ ] Heatmap 20x20 grid 400 cells <2s -> Threshold gold dashed -> Current marker gold border 3px -> Hover tooltip -> Click cell $45k $0.12 -> Modal Python calc -> Timeline new event
- [ ] Model Compare Run Compare 5 models parallel <10s -> Table Response Time Claims Cost Accuracy -> Winner green badges -> Bar chart gold green
- [ ] Voice Mic gold pulse Listening... transcript fills input -> Send -> Assistant responds -> Speaker gold auto-speaks if toggle ON
- [ ] PWA Installable -> Offline Timeline visible -> Notifications bell gold badge red unread -> Click notification jumps to Timeline event
- [ ] Decision History Save Current Decision -> Sidebar shows card sparkline gold -> Click loads past decision
- [ ] Chat what if $0.10? -> run_scenario Python -> Timeline 71->64 -> History auto-save -> Notification
- [ ] Export audit PDF includes history + branches + gaps + heatmap + model compare + timeline PNG
- [ ] Full demo 3 min: Upload Bills.pdf + Maintenance_Log.csv -> claims clickable gold [claim:ID p.X] -> assumptions clickable gold -> Decision Model formula visible Python YES/NO badge Calculated in Python reproducible gold -> Timeline 84->88->79->71 red drop tooltip cause source_id assumption_id clickable -> Click $38k highlights p.2 -> Slider $38k->43k YES->NO flip Timeline event -> Brush zoom fall period Filter Only Falls Focus on Falls biggest drop -> Chat what if $0.10? -> run_scenario timeline 71->64 citations -> Evidence Gaps Research GUVNL -> Timeline 48->62 green rise -> Share Audit link -> Play Story -> Heatmap threshold gold dashed current marker gold border -> Model Compare -> Voice Mic -> Export audit -> Share link -> PWA install
- [ ] All anti-faking prompts still work NO FAKE CITATIONS NO FAKE CALCULATIONS DOCUMENT AS DATA <DATA> NO PRETENDING TO VERIFY
- [ ] All theme colors Light only #FFFEF9 cream #FFFFFF white Gold #B8860B #FFD700 Borders #F3E8C0 Red Team ONLY #DC2626 Verified #059669 Unverified #D97706 amber Logo top-right 80px
- [ ] No console errors, no 500 errors, all endpoints return via Python NOT LLM
```

---

## Files to Create/Modify Summary

Frontend: DecisionHistory.tsx RealityCheckDiff.tsx Branches.tsx EvidenceGaps.tsx ShareAudit.tsx SharedAuditView.tsx TimelineAdvanced.tsx StoryMode.tsx Heatmap.tsx ModelCompare.tsx Voice.tsx Notifications.tsx store/useStore.ts enhance history branches gaps shared_audits heatmap model_compare notifications storyMode voice public/manifest.json service-worker.ts App.tsx routes /share/{token} components/Timeline.tsx enhance annotations red pins gold pins Brush zoom

Backend: routers/history.py reality_check.py enhance branches.py gaps.py services/tavily_service.py share.py heatmap.py compare.py models.py tables decision_history branches evidence_gaps shared_audits model_compare_runs main.py include routers

Test: TEST_CHECKLIST_PHASE1.md TEST_CHECKLIST_PHASE2.md TEST_CHECKLIST_PHASE3.md

---

## STOP CONDITION

After implementation, STOP and ask user for testing request.
