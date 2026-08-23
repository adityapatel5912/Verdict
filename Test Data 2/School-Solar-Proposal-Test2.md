# School Solar Proposal - Rajkot Primary School - TEST CASE 2

**Vendor:** GreenSun Solar Rajkot
**Date:** 2024-02-01
**System Size:** 30kW
**Quote:** $45,000 (Rs 37,35,000)
**Location:** Rajkot, Gujarat - High Dust Zone

## Brochure Claims - Test Case 2 Edge Case

1. Annual Yield: 45,000 kWh/year [claim:1 p.1] - Brochure optimistic
2. Lifespan: 25 years [claim:2 p.1]
3. Maintenance Cost: $250/year (Rs 20,750/year) [claim:3 p.1] - UNVERIFIED, brochure low - Reality Rs 120,000/year [claim:10 p.1]
4. Electricity Rate: $0.15/kWh (Rs 12.45/kWh) [claim:4 p.2] - Brochure high rate - Reality Rs 7.5/kWh = $0.09/kWh [claim:5 p.2]
5. Payback Period: 6.5 years [claim:5 p.2] - Brochure fake
6. NPV: $18,000 positive [claim:6 p.2] - Brochure fake
7. Net Metering: 100% credit [claim:7 p.3] - UNVERIFIED, GUVNL is 70% [claim:11 p.1]
8. Dust Loss: 2% only [claim:8 p.3] - UNVERIFIED, real Rajkot dust 20% [claim:12 p.1]
9. Decision: YES, buy immediately [claim:9 p.4] - Brochure YES

## Financial Calculation (Brochure - NOT reality) - Edge Case

Annual Saving = 45,000 kWh * $0.15 = $6,750
Maintenance = $250
Net Saving = $6,500
Payback = $45,000 / $6,500 = 6.92 years ~ 6.5 years (brochure)

## Reality Check - Combined Worst Case (For Testing Verdict Improvement)

Rate: Rs 7.5/kWh = $0.09/kWh [claim:5 p.2] NOT $0.15
Maintenance: Rs 120,000/y = $1446/y [claim:10 p.1] NOT $250
Dust: 20% [claim:12 p.1] NOT 2%
Net Metering: 70% [claim:11 p.1] NOT 100%

Effective Yield = 45,000 * (1-0.20) = 36,000 kWh
Effective Saving = 36,000 * 0.70 * $0.09 = $2,268 (after 70% credit)
Net Saving = $2,268 - $1446 = $822
Payback = $45,000 / $822 = 54.7 years = DEFINITE NO

This tests if Verdict correctly identifies 4 combined factors flipping YES->NO and Timeline drops more than Balasar (88->71). Expected Timeline: 90->92->80->65->55->35->50 with bigger red drop.

Disclosure: This is synthetic test data for testing Verdict improvements - edge case testing.
