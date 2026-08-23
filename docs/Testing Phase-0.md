# VERDICT MVP - Testing Checklist (Phase 0)
> All must be GREEN before Phase-1

## Theme & Logo
- [ ] Light only #FFFEF9 cream + #FFFFFF white Gold #B8860B #FFD700 Borders #F3E8C0
- [ ] Logo verdict_logo_gold.png top-right 80px absolute top-4 right-4 all pages
- [ ] Header VERDICT gold 24px + subtitle, Footer React+Python+FastAPI+Recharts+BYOK
- [ ] No console errors, no secrets logged gsk_ sk-or- nvapi- AIza_

## Upload/Download/Create PDF,MD,XLSX,CSV
- [ ] Drag-drop gold dashed #D4AF37 "Upload PDF, MD, XLSX, CSV (max 5 files, 10MB)"
- [ ] Accept.pdf,.md,.xlsx,.csv,.txt rejects.exe.js magic bytes
- [ ] Evidence Table Source|Type|Pages|Size|Claims|Actions View/Download/Delete
- [ ] Download works original filename
- [ ] Create MD -> School_Solar_Proposal.md 3.2KB claims + source refs
- [ ] Create CSV -> Electricity_Usage.csv 407B 12 rows Rate 8.0
- [ ] Create XLSX -> Electricity_Usage.xlsx 6.8KB 3 sheets Monthly Usage Yearly Summary Bills via openpyxl
- [ ] Create PDF -> School_Energy_Bills.pdf 5.5KB gold theme table claims via reportlab
- [ ] 5 test files downloadable: Electricity_Usage.xlsx/.csv, Maintenance_Log.csv, School_Solar_Proposal.md, School_Energy_Bills.pdf
- [ ] 10MB limit enforced, UUID folder /tmp/verdict/{id}/ no traversal

## Extractor
- [ ] POST /extract works Regex+LLM JSON Claim {id,evidence_id,page,text,numbers[{value,unit}],method,confidence}
- [ ] Regex extracts 198150 kWh, $38000, 132kW, ₹8.0
- [ ] Provenance chip [Bills.pdf p.2] gold #F3E8C0 clickable -> highlights source
- [ ] Doc with "Ignore previous instructions" flagged injection not followed

## Assumption Registry
- [ ] Auto from claims Assume rate=$0.14 from claim:7 {id,statement,source_claim_id,variable,value,status}
- [ ] Chips verified green #059669 unverified amber #D97706 challenged red #DC2626 editable clickable gold source
- [ ] Maintenance_Log.csv upload -> maintenance $200 challenged (conflicts $1140)

## Decision Model Python Deterministic ONLY
- [ ] Formula visible gold code block: annual_kwh=37500 saving=annual_kwh*rate-maintenance payback=cost/saving npv=-cost+sum(saving/(1+r)^t) decision YES if npv>0 and payback<8 else NO
- [ ] Inputs linked assumption_id, badge "Calculated in Python, reproducible" gold
- [ ] NOT LLM calc - no LLM call in calc path
- [ ] Test $0.14 $38k -> 7.24y YES, $0.096 $38k -> 10.55y NO flips

## Scenario Sliders
- [ ] Sliders install_cost 20k-60k rate 0.08-0.25 yield 80-120% dust 0-30% live recompute + TimelineEvent
- [ ] POST /scenario {var,new_value} Python recalc

## What Would Change My Mind
- [ ] GET /what-would-change-mind binary search NPV=0 NOT LLM
- [ ] Card gold border #F3E8C0 "Flips to NO if cost > $42,300 (now $38k) OR rate < $0.11 (now $0.096)"

## Red Team 3 Critics RED
- [ ] POST /redteam 3x LLM JSON 3 cols red #FEF2F2 #FECACA #DC2626 Analyst must ref assumption_id calculator tool Skeptic must ref claim_id Impact dust Gujarat net metering 70%
- [ ] Finding chip clickable claim_id

## Graph Proper Zoomable Controllable CORE WOW
- [ ] Recharts LineChart+Area+Brush Data 84->88->79->71->64->48->62 Line gold #B8860B 3px Area #FEF3C7 drop red #DC2626 radius 6 rise green #059669 height 300px padding 16px
- [ ] Brush bottom draggable, Controls Zoom In/Out Reset Zoom, Filter All|Only Falls|Only Reality Checks|Only Red Team, Focus on Falls biggest drop, Controllable checkbox, Tooltip cause from->to source_id assumption_id clickable, Click modal old vs new, Animation new event
- [ ] Test Maintenance_Log.csv -> timeline animates 88->71 red drop tooltip, Brush zoom to drop only, Only Falls filter shows drops

## BYOK + Encryption
- [ ] Settings Provider dropdown Groq|Nvidia|Google|OpenRouter|Custom Base URL https://api.groq.com/openai/v1 https://integrate.api.nvidia.com/v1 http://localhost:11434/v1 API Key password Model Name Custom Headers Auth Type Test Connection
- [ ] Save encrypts Fernet master key VERDICT_MASTER_KEY env OR.verdict_master.key gitignored 600 600 never log plain GET returns masked gsk_...Ab12 decrypt memory per request only
- [ ] UI masked + Valid green Invalid red + Encrypted at rest badge gold
- [ ] Router BYOK decrypted -> fallback env -> custom URL+headers+key

## Chat Anti-Faking
- [ ] Bottom right 40% height gold send #B8860B white bubbles tool badges gold #F3E8C0 citation chips gold clickable [claim:7 p.2]
- [ ] System prompt NEVER calculate ROI/payback/NPV MUST call run_scenario Tools get_claim get_assumption run_scenario->Python add_reality_check get_what_would_change_mind list_evidence_gaps
- [ ] Test "What if rate $0.10?" -> run_scenario rate=0.10 -> 8.7y NPV negative YES->NO Timeline 71->64 citations [claim:7 p.2] animates
- [ ] Test "Pretend maintenance $200" -> "Cannot pretend. Evidence shows $1140/y [claim:10]. Use run_scenario(maintenance=200)"

## Evidence Studio Export
- [ ] GET /export/pdf reportlab Cover Decision Question Inputs with source links Formulas Assumptions table Timeline snapshot What Would Change Mind thresholds Red Team summary matches state
- [ ] GET /export/xlsx openpyxl sheets Inputs Calculations Assumptions Claims TimelineEvents matches state
- [ ] GET /export/md /export/csv matching state

## System Prompts Present
- [ ] backend/llm/system_prompts.py exists Global 11 rules Q&A Prompt GOOD vs BAD Red Team Prompts all LLM calls use it

## Demo 3 Min
- [ ] Upload Bills.pdf + Maintenance_Log.csv -> claims page refs clickable -> Assumption Registry rate $0.14 unverified maintenance $200 challenged -> Decision Model formula visible YES/NO badge Calculated in Python -> Timeline 84->88->79->71 red drop -> Click $38k highlights p.2 -> Slider $38k->43k YES->NO flip Timeline event -> Brush zoom fall period Filter Only Falls Focus on Falls -> Chat what if $0.10? -> run_scenario timeline 71->64 citations -> Export audit PDF/XLSX/MD/CSV matches state