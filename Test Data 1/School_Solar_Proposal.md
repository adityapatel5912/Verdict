# VERDICT - School Solar Proposal - Decision Lab Test File

> Should Balasar Primary School install 25kW solar?

## Source Evidence

### Electricity Bills (Claim Sources)

From Electricity_Usage.xlsx Monthly Usage sheet:
- Annual consumption: 198,150 kWh in 2024 [Claim: Annual kWh 198150, Source: Electricity_Usage.xlsx Sheet: Yearly Summary]
- Average monthly: 16,512 kWh
- Peak demand: 132 kW in July [Claim: Peak 132kW, Source: Monthly Usage]
- Current rate: ₹8.0 per kWh ( $0.096 ) [Claim: Rate $0.096/kWh equivalent]
- Annual cost: ₹15,85,200 ($19,022) [Claim: Annual cost $19022]

### Solar Quote

Vendor: SunPower Gujarat Pvt Ltd - Quote #SP-2024-089
Date: 15 Aug 2024

- System size: 25 kW rooftop [Claim: 25kW system, Source: Solar Quote p.1]
- Installation cost: $38,000 (₹31,64,000) [Claim: Install cost $38000, Source: Quote p.2]
- Expected annual yield: 37,500 kWh/year (1500 kWh/kW) [Claim: Yield 37500 kWh, Source: Quote p.2]
- Panel lifespan: 25 years [Claim: Lifespan 25y, Source: Quote p.2 - UNVERIFIED]
- Degradation: 0.5% per year [Claim: Degradation 0.5%, Source: Quote p.3]
- Inverter warranty: 10 years [Claim: Inverter warranty 10y, Source: Quote p.3]

### Assumptions (To be verified)

1. **Electricity rate escalation**: 4% per year (Quote assumes) [Assumption: Rate escalation 4% - UNVERIFIED]
2. **Maintenance cost**: $200/year (Quote says negligible) [Assumption: Maintenance $200/y - CHALLENGED by Maintenance_Log.csv reality $2000/y]
3. **Dust/shading losses**: Not included [Assumption: No dust losses - HIDDEN]
4. **Discount rate**: 6% for NPV [Assumption: Discount 6%]
5. **Net metering**: 100% export allowed [Assumption: Net metering 100% - UNVERIFIED]

## Decision Model

Formula visible:
```
annual_kwh = 37500 (from claim: yield)
annual_saving = annual_kwh * electricity_rate = 37500 * 0.14 = $5250 if using $0.14/kWh or $3600 if using $0.096
payback_years = install_cost / annual_saving = 38000 / 5250 = 7.24 years (at $0.14) or 10.55y (at $0.096)
npv = -install_cost + Σ annual_saving/(1+discount)^t for t=1..25
decision = YES if npv>0 and payback<8y else NO
```

## Reality Checks

- Maintenance_Log.csv shows actual electrical maintenance ₹95,000/year (~$1140) not $200
- Transformer oil leakage suggests infrastructure age
- Dust in Balasar, Gujarat: 15-20% loss expected per local data (not in quote)

## Red Team Prompts

- Analyst: Check payback calculation with real rate ₹8 = $0.096 not $0.14 assumed in some docs
- Skeptic: Lifespan 25y unverified, dust missing, escalation 4% unverified
- Impact: CO2 saving 26 tons/year, but disposal after 25y?

## Expected Verdict Timeline

- Initial: YES Robustness 84 (coverage 8/9)
- After Maintenance reality check $200→$2000: 88→71 drop (payback 7.2→8.1y)
- After Red Team dust finding: 71→64
- After rate verification $0.14→$0.096: 64→48 flips to NO
- After verifying net metering: 48→62

## What Would Change Mind

- Flips to NO if install_cost > $42,300 (now $38,000)
- Flips to NO if electricity_rate < $0.11/kWh (now $0.096 - already below!)
- Flips to YES if yield > 42,000 kWh or cost < $32k with subsidy

---

Generated for VERDICT testing - School Decision Lab
