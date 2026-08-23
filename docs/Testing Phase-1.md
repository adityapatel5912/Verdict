# VERDICT Phase-1 - Testing Checklist
> Prerequisite: MVP checklist GREEN. Features: Decision History + Reality Check Diff + What-If Branches

## Decision History + Versioning
- [ ] Left sidebar 280px gold border right #F3E8C0 bg white Header Past Decisions gold #B8860B bold
- [ ] List cards white shadow border #F3E8C0 question truncated badge YES gold #B8860B white / NO red #DC2626 robustness 62/100 updated_at "2h ago" event_count "7 events"
- [ ] Click card -> GET /decisions/{id} -> loads claims, assumptions, model result, timeline rebuilds 84->88->79...
- [ ] Active card border gold #B8860B 2px
- [ ] Button + New Decision gold #B8860B white -> POST /decisions
- [ ] Refresh persists SQLite decisions still there
- [ ] POST /decisions/{id}/restore/{event_time} -> restores state to that time recalculates assumptions up to that time
- [ ] Test Create 3 decisions switch between them each own timeline
- [ ] Test Restore to time 3 robustness 71 assumption maintenance $1140 current later hidden
- [ ] Timeline version slider bottom time 0..6 drag to restore

## Reality Check Workflow Old vs New Diff
- [ ] Table reality_checks id decision_id assumption_id old_value new_value old_source_claim_id new_source_claim_id source_note created_at
- [ ] Endpoint POST /decisions/{id}/reality-check {assumption_id, real_value, source_note, new_evidence_id} -> creates reality_check + updates assumption value + status verified/challenged + recalc Python + TimelineEvent type reality_check cause "Maintenance reality $200→$1140" from old_robustness to new_robustness payload {old_value, new_value}
- [ ] Assumption Registry Reality Check button gold outline #B8860B per row
- [ ] Click -> Modal Title Reality Check: {variable} gold #B8860B Old vs New diff 2 cols Left OLD gray #6B7280 Value $200/y [claim:6 p.3] Source Solar Quote p.3 UNVERIFIED Right NEW green #059669 Input real_value $1140 source_note textarea evidence dropdown Maintenance_Log.csv file upload
- [ ] Impact preview live "Payback 7.2y -> 8.1y Robustness 88->71 -9 Decision YES->YES"
- [ ] Buttons Cancel gray + Confirm Reality Check gold #B8860B
- [ ] Confirm -> POST /reality-check -> assumption $1140 verified green Timeline 88->71 red drop cause Maintenance reality $200→$1140 Timeline point modal shows diff old vs new source links impact
- [ ] Test maintenance $200 challenged -> upload Maintenance_Log.csv -> Reality Check Old $200 vs New $1140 note "Actual electrical maintenance 2024 total ₹95k" -> Confirm -> verified green Timeline 88->71

## What-If Branches Save/Load + Compare
- [ ] Table scenarios id decision_id name "Dust 15% case" description variables JSON {install_cost,rate,yield,maintenance,dust_loss} result JSON {saving,payback,npv,decision,robustness} base_scenario_id created_at
- [ ] POST /decisions/{id}/scenarios {name,description,variables} -> Python calculate_solar() -> saves + TimelineEvent type scenario cause "Scenario: Dust 15% case"
- [ ] GET /decisions/{id}/scenarios list all
- [ ] GET /decisions/{id}/scenarios/{id} load variables + result
- [ ] DELETE /decisions/{id}/scenarios/{id}
- [ ] POST /decisions/{id}/scenarios/compare {scenario_ids} -> compare table
- [ ] Below Sliders Button Save Scenario gold #B8860B -> Modal Name "Dust 15% case" Description "What if dust 15% loss in Balasar" Variables preview current sliders Result preview payback NPV decision robustness
- [ ] Save -> Scenario Tabs row Base (current) | Dust 15% | Rate $0.096 | Combined worst | + New Tabs chip gold #F3E8C0 active gold #B8860B white badge YES/NO robustness Click tab loads scenario variables into sliders + updates result + timeline highlights Delete x
- [ ] Compare Button Compare Scenarios gold outline #B8860B -> Modal table Variable Base Dust 15% Rate $0.096 Delta Decision Rows install_cost rate yield dust payback NPV decision robustness Highlight flips YES->NO red #DC2626 Export Compare CSV gold outline
- [ ] Test Base cost $38k rate $0.14 yield 37500 dust 0% -> 7.24y YES 88 Save Dust 15% dust 15% yield 31875 -> 8.5y YES 64 Save Rate $0.096 -> 10.5y NO 48 Save Combined worst rate $0.096 dust 15% maintenance $1140 -> 12.3y NO 32 Compare shows Base YES vs Combined NO flips
- [ ] Timeline Each saved scenario TimelineEvent type scenario cause Scenario: Dust 15% case Click shows compare mini

## Theme & Logo
- [ ] Light only #FFFEF9 cream Gold #B8860B Borders #F3E8C0 Red Team ONLY #DC2626
- [ ] Logo top-right 80px visible history sidebar reality check modal scenario tabs
- [ ] System prompts still enforced
- [ ] MVP checklist still GREEN: Upload/Download/Create, Extractor claims clickable, Assumption Registry editable, Decision Model Python NOT LLM, Sliders live + timeline + What Would Change Mind, Graph proper Recharts Brush filter Only Falls Focus on Falls, Red Team 3 cols red ref claim_id, BYOK custom URL headers encryption, Chat run_scenario timeline animates citations, Export matches state

## Demo Phase-1
- [ ] Create New Decision "Balasar Solar" -> Upload Bills.pdf + Maintenance_Log.csv -> Timeline 84->88->79->71 -> Reality Check maintenance $200->$1140 -> Timeline 88->71 -> Save Scenario Dust 15% -> Save Rate $0.096 -> Save Combined worst -> Tabs Base|Dust 15%|Rate $0.096|Combined worst -> Compare table shows YES->NO flips -> Click History sidebar switch decisions -> restore to time 3