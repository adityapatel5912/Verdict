# Expected Result For Agent - Kirana Shop Expansion Loan Decision - Non-Electric Use Case

**This is what Verdict should output when you upload files in ./sample_data_non_electric/ - Agent must match this result**

## Input Files
- Kirana_Sales_2024.xlsx / .csv - 12 months avg Rs 2,14,666/month [claim:11 p.1], margin 12% [claim:8 p.1]
- Expenses_Log.csv - Total Rs 3,05,000, second shop deposit Rs 1.5L, rent Rs 25k + staff Rs 18k = Rs 43k/month [claim:12 p.1]
- Loan_Proposal.md - Loan Rs 10L [claim:1 p.1], 5y [claim:2 p.1], Interest 11% [claim:3 p.1] brochure UNVERIFIED, EMI Rs 21,742 [claim:4 p.2], Sales Rs 3L/month [claim:6 p.2] UNVERIFIED, Margin 15% [claim:7 p.3] UNVERIFIED, Payback 3.2y [claim:8 p.3], Decision YES [claim:9 p.4]
- Shop_Rent_Bills.pdf - Reality: Rate 13.5% [claim:10 p.1], Sales Rs 2.2L [claim:11 p.1], Expenses Rs 43k [claim:12 p.1]

---

## Expected Output JSON (Agent must produce this)

```json
{
  "decision_type": "business_loan",
  "decision_type_confidence": 0.92,
  "free_llm_used": "meta-llama/llama-3.1-8b-instruct:free",
  "page_config": {
    "title": "Verdict : Business Loan Lab",
    "tagline": "Don't just make a decision. See if it survives reality.",
    "hero_stats": [
      {"label": "Existing Sales", "value": "Rs 2,14,666/month", "source": "claim:11 p.1", "file": "Kirana_Sales_2024.xlsx"},
      {"label": "Loan", "value": "Rs 10L @ 13.5% EMI Rs 22,980", "source": "claim:10 p.1", "file": "Shop_Rent_Bills.pdf"},
      {"label": "Second Shop Cost", "value": "Rs 43k/month rent+staff", "source": "claim:12 p.1", "file": "Expenses_Log.csv"}
    ],
    "formula_display": "EMI = P*r*(1+r)^n/((1+r)^n-1), monthly_profit = sales*margin - expenses_second_shop, net = monthly_profit - EMI, decision YES if net>0 and payback<5y",
    "timeline_label": "How loan confidence fell 90→20",
    "branches_labels": ["Base", "Sales Rs 2.2L", "Margin 12%", "Interest 13.5%", "Rent+Staff Rs 43k", "Combined Worst LOSS"],
    "heatmap_axes": {"x": "Sales per month (Rs)", "y": "Interest Rate (%)"}
  },
  "claims": [
    {"id": "claim:1", "statement": "Loan Amount Rs 10,00,000", "file": "Loan_Proposal.md", "page": "p.1", "confidence": 0.99},
    {"id": "claim:2", "statement": "Tenure 5 years 60 months", "file": "Loan_Proposal.md", "page": "p.1", "confidence": 0.99},
    {"id": "claim:3", "statement": "Interest Rate 11% brochure", "file": "Loan_Proposal.md", "page": "p.1", "status": "UNVERIFIED", "color": "#D97706"},
    {"id": "claim:4", "statement": "EMI Rs 21,742 brochure @11%", "file": "Loan_Proposal.md", "page": "p.2", "status": "UNVERIFIED"},
    {"id": "claim:5", "statement": "Processing Fee Rs 15,000", "file": "Loan_Proposal.md", "page": "p.2"},
    {"id": "claim:6", "statement": "Expected Sales Second Shop Rs 3,00,000/month brochure optimistic", "file": "Loan_Proposal.md", "page": "p.2", "status": "UNVERIFIED", "color": "#D97706"},
    {"id": "claim:7", "statement": "Expected Margin 15% brochure", "file": "Loan_Proposal.md", "page": "p.3", "status": "UNVERIFIED"},
    {"id": "claim:8", "statement": "Actual Margin 12% from Sales_2024.xlsx", "file": "Kirana_Sales_2024.xlsx", "page": "p.1", "status": "VERIFIED", "color": "#059669"},
    {"id": "claim:9", "statement": "Payback 3.2y brochure YES", "file": "Loan_Proposal.md", "page": "p.3", "status": "CHALLENGED", "color": "#DC2626"},
    {"id": "claim:10", "statement": "Interest Reality 13.5% EMI Rs 22,980 Bank Circular 2024", "file": "Shop_Rent_Bills.pdf", "page": "p.1", "status": "VERIFIED", "color": "#059669"},
    {"id": "claim:11", "statement": "Realistic Sales Rs 2,14,666/month avg Existing Shop, Second Shop Rs 2,20,000 realistic", "file": "Kirana_Sales_2024.xlsx", "page": "p.1", "status": "VERIFIED"},
    {"id": "claim:12", "statement": "Second Shop Rent Rs 25k + Staff Rs 18k = Rs 43k/month extra cost", "file": "Expenses_Log.csv", "page": "p.1", "status": "VERIFIED"}
  ],
  "assumption_registry": [
    {"id": "assumption:1", "statement": "Loan amount Rs 10L", "variable": "loan_amount", "value": 1000000, "unit": "Rs", "source_claim_id": "claim:1", "status": "verified", "color": "#059669", "editable": true},
    {"id": "assumption:2", "statement": "Interest rate 11% brochure vs 13.5% reality", "variable": "interest_rate", "value": 13.5, "unit": "%", "source_claim_id": "claim:10", "old_value": 11, "old_source": "claim:3", "status": "challenged", "color": "#DC2626", "impact": "EMI Rs 21,742→Rs 22,980"},
    {"id": "assumption:3", "statement": "Tenure 5 years 60 months", "variable": "tenure_months", "value": 60, "unit": "months", "source_claim_id": "claim:2", "status": "verified"},
    {"id": "assumption:4", "statement": "Sales second shop Rs 3L brochure vs Rs 2.2L reality", "variable": "sales_second_shop", "value": 220000, "unit": "Rs/month", "source_claim_id": "claim:11", "old_value": 300000, "old_source": "claim:6", "status": "challenged", "color": "#DC2626", "impact": "Profit Rs 45k→Rs 26,400"},
    {"id": "assumption:5", "statement": "Margin 15% brochure vs 12% reality", "variable": "margin_percent", "value": 12, "unit": "%", "source_claim_id": "claim:8", "old_value": 15, "old_source": "claim:7", "status": "challenged", "color": "#DC2626"},
    {"id": "assumption:6", "statement": "Second shop rent+staff Rs 43k/month extra", "variable": "expenses_second_shop", "value": 43000, "unit": "Rs/month", "source_claim_id": "claim:12", "status": "verified", "color": "#059669", "note": "Brochure ignored this"},
    {"id": "assumption:7", "statement": "EMI Rs 22,980 @13.5% 60 months", "variable": "emi", "value": 22980, "unit": "Rs/month", "source_claim_id": "claim:10", "calculated_in": "Python", "badge": "Calculated in Python, reproducible", "status": "verified"}
  ],
  "decision_model": {
    "formula": "EMI = P*r*(1+r)^n/((1+r)^n-1) where r=annual_rate/12/100, monthly_profit = sales * margin/100 - expenses_second_shop, net_monthly = monthly_profit - EMI, annual_net = net_monthly*12, payback_years = loan_amount / annual_net if annual_net>0 else infinite, NPV = -loan_amount + sum(annual_net/((1+discount_rate)**t) for t in 1..5)",
    "variables_used": ["loan_amount", "interest_rate", "tenure_months", "sales_second_shop", "margin_percent", "expenses_second_shop", "emi"],
    "python_function": "def calculate_business_loan(loan_amount=1000000, interest_rate=13.5, tenure=60, sales=220000, margin=12, expenses=43000): r=interest_rate/12/100; emi=loan_amount*r*(1+r)**tenure/((1+r)**tenure-1); monthly_profit=sales*margin/100-expenses; net=monthly_profit-emi; payback=loan_amount/(net*12) if net>0 else 999; NPV=-loan_amount+sum((net*12)/((1+0.10)**t) for t in 1..5); decision='YES' if net>0 and payback<5 else 'NO'; return {emi, monthly_profit, net, payback, NPV, decision}",
    "calculation_badge": "Calculated in Python, reproducible",
    "color": "#B8860B",
    "background": "#F3E8C0"
  },
  "calculation_result": {
    "brochure": {
      "emi": 21742,
      "sales": 300000,
      "margin": 15,
      "expenses_second_shop": 0,
      "monthly_profit": 45000,
      "net_monthly": 23258,
      "annual_net": 279096,
      "payback_years": 3.58,
      "NPV_10percent": 58000,
      "decision": "YES",
      "robustness": 88
    },
    "reality": {
      "emi": 22980,
      "sales": 220000,
      "margin": 12,
      "expenses_second_shop": 43000,
      "monthly_profit": -16600,
      "net_monthly": -39580,
      "annual_net": -474960,
      "payback_years": 999,
      "NPV_10percent": -2770000,
      "decision": "DEFINITE NO",
      "robustness": 20,
      "loss_per_month": -39580
    }
  },
  "timeline": [
    {"id": "event:1", "timestamp": 0, "from": 0, "to": 85, "cause": "Initial extraction from Loan_Proposal.md", "source_id": "claim:1", "assumption_id": "assumption:1", "type": "extraction", "color": "#B8860B"},
    {"id": "event:2", "timestamp": 1, "from": 85, "to": 90, "cause": "Sales verified Rs 2,14,666/month avg from Kirana_Sales_2024.xlsx", "source_id": "claim:11", "assumption_id": "assumption:4", "type": "verification", "color": "#059669", "change": "+5 green rise"},
    {"id": "event:3", "timestamp": 2, "from": 90, "to": 75, "cause": "Margin 15% [claim:7 p.3] → 12% [claim:8 p.1] from Sales_2024.xlsx reality check", "source_id": "claim:8", "assumption_id": "assumption:5", "type": "reality_check", "color": "#DC2626", "change": "-15 red drop", "diff_modal": {"old": "15% Rs 45,000 profit", "new": "12% Rs 26,400 profit", "impact": "Profit Rs 45k→Rs 26,400"}},
    {"id": "event:4", "timestamp": 3, "from": 75, "to": 50, "cause": "Interest 11% [claim:3 p.1] → 13.5% [claim:10 p.1] Bank Circular 2024 EMI Rs 21,742→Rs 22,980", "source_id": "claim:10", "assumption_id": "assumption:2", "type": "reality_check", "color": "#DC2626", "change": "-25 red drop biggest", "diff_modal": {"old": "EMI Rs 21,742 @11%", "new": "EMI Rs 22,980 @13.5%", "impact": "EMI +Rs 1,238/month"}},
    {"id": "event:5", "timestamp": 4, "from": 50, "to": 30, "cause": "Second shop rent Rs 25k + staff Rs 18k = Rs 43k/month [claim:12 p.1] not counted in brochure", "source_id": "claim:12", "assumption_id": "assumption:6", "type": "reality_check", "color": "#DC2626", "change": "-20 red drop", "diff_modal": {"old": "Expenses Rs 0 brochure", "new": "Expenses Rs 43,000/month reality", "impact": "Monthly profit Rs 26,400→Rs -16,600 LOSS"}},
    {"id": "event:6", "timestamp": 5, "from": 30, "to": 20, "cause": "Combined worst: Sales Rs 2.2L * 12% - Rs 43k - EMI Rs 22,980 = LOSS Rs -39,580/month", "source_id": "claim:11", "assumption_id": "assumption:4", "type": "combined_worst", "color": "#DC2626", "change": "-10 red drop", "decision_flip": "YES→DEFINITE NO"},
    {"id": "event:7", "timestamp": 6, "from": 20, "to": 40, "cause": "Evidence Gaps Research: Bank interest 13.5% verified via Tavily [Tavily source] GUVNL not applicable", "source_id": "tavily:1", "assumption_id": "assumption:2", "type": "verification", "color": "#059669", "change": "+20 green rise", "tavily_query": "Gujarat Gramin Bank business loan interest rate 2024"}
  ],
  "timeline_config": {
    "data": [85, 90, 75, 50, 30, 20, 40],
    "line_color": "#B8860B",
    "line_width": 3,
    "area_color": "#FEF3C7",
    "drop_color": "#DC2626",
    "rise_color": "#059669",
    "height": 300,
    "brush": true,
    "filter_options": ["All", "Only Falls", "Only Reality Checks", "Only Red Team"],
    "focus_on_falls": {"biggest_drop": {"from": 75, "to": 50, "cause": "Interest 11%→13.5%"}},
    "tooltip": {"cause": "Interest 11%→13.5% EMI Rs 21,742→Rs 22,980", "from": 75, "to": 50, "source_id": "claim:10", "assumption_id": "assumption:2", "clickable": true}
  },
  "what_would_change_my_mind": {
    "thresholds": [
      {"variable": "sales_second_shop", "current": 220000, "threshold": 360000, "condition": "> Rs 3,60,000/month", "flips_to": "YES", "calculation": "Python binary search NPV=0"},
      {"variable": "margin_percent", "current": 12, "threshold": 22, "condition": "> 22%", "flips_to": "YES", "note": "Need 22% margin at current sales"},
      {"variable": "expenses_second_shop", "current": 43000, "threshold": 10000, "condition": "< Rs 10,000/month", "flips_to": "YES", "note": "Rent+staff must be < Rs 10k impossible"},
      {"variable": "interest_rate", "current": 13.5, "threshold": 5, "condition": "< 5%", "flips_to": "YES", "note": "Interest must be <5% impossible"}
    ],
    "gold_card": {
      "text": "Flips to YES if sales > Rs 3,60,000/month OR margin > 22% OR expenses < Rs 10k/month",
      "color": "#B8860B",
      "background": "#F3E8C0",
      "calculated_in": "Python binary search NPV=0",
      "badge": "Calculated in Python, reproducible"
    }
  },
  "red_team": [
    {"role": "Analyst", "ref": "assumption:4", "challenge": "Sales Rs 2.2L/month assumes same footfall as Balasar - Rajkot competition higher, realistic sales may be Rs 1.8L", "color": "#DC2626", "source_id": "claim:11"},
    {"role": "Skeptic", "ref": "claim:6", "challenge": "Brochure sales Rs 3L/month [claim:6 p.2] has no evidence - no footfall data, no competitor analysis, only optimism", "color": "#DC2626", "source_id": "claim:6"},
    {"role": "Impact", "ref": "assumption:6", "challenge": "Festival seasonality: Diwali sales 2.8L high, off-season Feb 1.7L low - avg 2.14L may hide cashflow crisis in low months - need working capital Rs 85k festival advance [Expenses_Log.csv]", "color": "#DC2626", "source_id": "claim:12"}
  ],
  "branches": {
    "tabs": [
      {"label": "Base", "variables": {"sales": 220000, "margin": 12, "interest": 13.5, "expenses": 43000}, "result": {"net": -39580, "decision": "DEFINITE NO", "payback": 999, "color": "#DC2626"}},
      {"label": "Sales Rs 3L (Brochure)", "variables": {"sales": 300000, "margin": 12, "interest": 13.5, "expenses": 43000}, "result": {"net": -29980, "decision": "NO", "payback": 999, "color": "#DC2626", "note": "Even at Rs 3L sales, still LOSS because expenses high"}},
      {"label": "Margin 15% (Brochure)", "variables": {"sales": 220000, "margin": 15, "interest": 13.5, "expenses": 43000}, "result": {"net": -32980, "decision": "NO", "color": "#DC2626"}},
      {"label": "Interest 11% (Brochure)", "variables": {"sales": 220000, "margin": 12, "interest": 11, "expenses": 43000}, "result": {"net": -38342, "decision": "NO", "color": "#DC2626"}},
      {"label": "No Rent+Staff (Brochure ignores)", "variables": {"sales": 220000, "margin": 12, "interest": 13.5, "expenses": 0}, "result": {"net": 3420, "decision": "YES but low", "payback": 24.3, "color": "#D97706", "note": "If expenses ignored as brochure does, small profit Rs 3,420/month payback 24y"}},
      {"label": "Combined Worst LOSS", "variables": {"sales": 220000, "margin": 12, "interest": 13.5, "expenses": 43000}, "result": {"net": -39580, "decision": "DEFINITE NO LOSS", "payback": 999, "color": "#DC2626", "highlight": "amber", "decision_flip": "YES→DEFINITE NO"}}
    ],
    "compare_table": {"old": "Brochure YES Rs 23,258/month profit 3.58y", "new": "Reality LOSS Rs -39,580/month infinite payback", "impact": "YES→DEFINITE NO", "robustness": "88→20 (-68) BIGGER RED DROP than solar 88→71"}
  },
  "heatmap": {
    "title": "Sensitivity Heatmap - Shop Expansion Loan",
    "x_axis": "Sales per month (Rs) 1.5L to 3.5L",
    "y_axis": "Interest Rate (%) 8% to 16%",
    "cells": "20x20 = 400 cells, each cell calls Python calculate_business_loan(), <2s",
    "cell_size": "24px",
    "colors": {"YES": "#059669 green", "NO": "#DC2626 red"},
    "threshold_line": "Gold dashed #B8860B shows flips to YES threshold sales > Rs 3.6L at 13.5% interest",
    "current_marker": "Gold border 3px #FFD700 at sales Rs 2.2L interest 13.5% in red zone",
    "tooltip": "Sales Rs X Interest Y% -> Net Rs Z Decision YES/NO Payback Y years"
  },
  "evidence_gaps": [
    {"gap": "What is Gujarat Gramin Bank business loan interest rate 2024? 11% or 13.5%?", "related_assumption": "assumption:2", "status": "UNVERIFIED", "color": "#D97706", "button": "Research gold", "tavily_query": "Gujarat Gramin Bank business loan interest rate 2024 circular", "expected_result": {"verified": "13.5% not 11% [Tavily source]", "timeline_rise": "20→40 green", "badge": "Verified green #059669"}},
    {"gap": "What is realistic sales for second kirana shop in Rajkot? Rs 3L or Rs 2.2L?", "related_assumption": "assumption:4", "status": "UNVERIFIED", "color": "#D97706", "button": "Research gold", "tavily_query": "Average kirana shop sales Rajkot Gujarat per month", "expected_result": {"verified": "Rs 2-2.5L realistic [Tavily source] not Rs 3L"}}
  ],
  "shareable_audit": {
    "link": "/share/{token}",
    "token": "uuid4 not guessable",
    "qr": "200x200 gold #B8860B on white",
    "hash": "SHA256 of timeline+assumptions+claims",
    "hash_display": "First 12 chars + full expandable",
    "badge": "Verified by Verdict gold #B8860B bg #F3E8C0",
    "public_view": {
      "header": "Verified by Verdict gold",
      "timeline": "Read-only zoomable 85→90→75→50→30→20→40",
      "hash_verification": "Green 'Hash verified: {hash} matches original' or Red 'Tampered'",
      "qr": "Scannable"
    },
    "options": {"include_files": "Toggle YES/NO", "expiry": "7d/30d/Never"},
    "copy_button": "Gold #B8860B"
  },
  "confidence": {
    "robustness": 20,
    "coverage": "5/8 assumptions verified",
    "formula": "Robustness = 100 - (total red drops) = 20/100, Coverage = verified/total = 5/8",
    "badge": "Confidence = Robustness 20/100 + Coverage 5/8 not LLM fake 90%",
    "color": "#DC2626 red low confidence"
  },
  "decision_final": {
    "decision": "DEFINITE NO - DO NOT TAKE LOAN",
    "reason": "Reality: Sales Rs 2.2L * 12% = Rs 26,400 - Expenses Rs 43k = LOSS Rs -16,600 before EMI - After EMI Rs 22,980 = LOSS Rs -39,580/month. Brochure ignored rent+staff and inflated sales and margin and deflated interest.",
    "brochure_vs_reality": {
      "brochure": "YES 3.58y payback Rs 23,258/month profit",
      "reality": "DEFINITE NO infinite payback LOSS Rs -39,580/month",
      "flip": "YES→DEFINITE NO",
      "robustness_drop": "88→20 (-68) BIGGER than solar 88→71 (-17)"
    },
    "recommendation": "Do not expand now. Improve existing shop margin from 12% to 15% via wastage control, negotiate rent, increase footfall to 650 avg before considering second shop. Need sales > Rs 3.6L/month at current costs to be viable."
  }
}
```

---

## How to Test Agent With This Expected Result

1. Upload files in ./sample_data_non_electric/ to Verdict
2. Agent must classify decision_type = business_loan (not solar) using Free LLM meta-llama/llama-3.1-8b:free
3. Check page_config.title = "Verdict : Business Loan Lab" not "Solar Lab" - proves page customized according to file
4. Check calculation_result.reality.net_monthly = -39580 (LOSS) not positive - must be Python calc not LLM
5. Check timeline data = [85,90,75,50,30,20,40] with biggest drop 75→50 red -20 - proves dynamic timeline
6. Check what_would_change_my_mind thresholds sales > Rs 3,60,000 via Python binary search
7. Check shareable_audit hash SHA256 verifiable green

If agent matches 80% of this JSON, universal Verdict works for every decision using Free LLMs.

---

## For GitHub README - Add This Use Case

```
### Test Case 3: Non-Electric - Kirana Shop Expansion Loan Decision (Universal Test)

- Decision Type: business_loan (not solar) - Tests universal compatibility
- Files: Kirana_Sales_2024.xlsx avg Rs 2,14,666/month [claim:11 p.1], Expenses_Log.csv Rs 43k/month [claim:12 p.1], Loan_Proposal.md Rs 10L [claim:1 p.1] 11% [claim:3 p.1] brochure vs 13.5% [claim:10 p.1] reality, Shop_Rent_Bills.pdf
- Brochure: YES 3.58y Rs 23,258/month profit | Reality: DEFINITE NO LOSS Rs -39,580/month infinite payback | Flip YES→NO robustness 88→20 (-68) bigger drop than solar
- Proves: Page customized according to file - Title "Verdict : Business Loan Lab", Heatmap X Sales Y Interest, Branches Sales/Margin/Interest/Rent, Timeline 85→20 - All using Free LLMs meta-llama/llama-3.1-8b:free + Ollama llama3.2:3b FREE
```

---

**Only Verdict no Nano, tagline only "Don't just make a decision. See if it survives reality." Free LLMs only OpenRouter :free + Ollama local FREE**

