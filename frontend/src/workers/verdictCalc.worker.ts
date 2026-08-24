// Web Worker for Verdict — Instant 60fps Deterministic Calculations
// Zero Main-Thread Blocking for NPV, Payback, Robustness, and What-Would-Change-My-Mind

export interface CalcInputs {
  annual_kwh: number;
  rate: number;
  install_cost: number;
  maintenance: number;
  discount: number;
  years: number;
  dust_loss: number;
  [key: string]: number;
}

export interface CalcResult {
  effective_kwh: number;
  gross_benefit: number;
  annual_saving: number;
  payback_years: number | null;
  npv: number;
  decision: 'YES' | 'NO';
  reason: string;
  formula: string;
  formula_breakdown: string;
}

export interface WwmBinding {
  variable: string;
  current: number;
  threshold: number;
  direction: 'above' | 'below';
  flips_if: string;
  margin_pct: number;
  method: string;
}

export interface WwmResult {
  current_decision: 'YES' | 'NO';
  bindings: WwmBinding[];
  binding: WwmBinding | null;
  note: string;
}

export interface RobustnessResult {
  robustness: number;
  tier: string;
  evidence_coverage: { verified: number; total: number; pct: number };
  stability_margin_pct: number;
  conflicts_count: number;
  binding_flip: WwmBinding | null;
  formula: string;
}

export const PAYBACK_LIMIT = 8.0;

export const DEFAULT_INPUTS: CalcInputs = {
  annual_kwh: 37500.0,
  rate: 0.14,
  install_cost: 38000.0,
  maintenance: 200.0,
  discount: 0.05,
  years: 25.0,
  dust_loss: 0.0,
};

export const SLIDER_RANGES: Record<string, [number, number, number]> = {
  install_cost: [5000, 200000, 500],
  rate: [0.01, 1.0, 0.001],
  annual_kwh: [5000, 200000, 250],
  dust_loss: [0.0, 0.50, 0.005],
  maintenance: [0, 25000, 50],
  discount: [0.0, 0.20, 0.005],
  years: [1, 30, 1],
};

export function calculateDecision(inputs?: CalcInputs): CalcResult {
  const safeInputs = { ...DEFAULT_INPUTS, ...(inputs || {}) };
  const annual_kwh = safeInputs.annual_kwh;
  const rate = safeInputs.rate;
  const install_cost = safeInputs.install_cost;
  const maintenance = safeInputs.maintenance;
  const discount = safeInputs.discount;
  const years = safeInputs.years;
  const dust_loss = safeInputs.dust_loss;

  const yearsInt = Math.max(1, Math.round(years));
  const effective_kwh = annual_kwh * (1.0 - dust_loss);
  const gross_benefit = effective_kwh * rate;
  const annual_saving = gross_benefit - maintenance;

  if (annual_saving <= 0) {
    let sumNpv = 0;
    for (let t = 1; t <= yearsInt; t++) {
      sumNpv += annual_saving / Math.pow(1.0 + discount, t);
    }
    const npv = -install_cost + sumNpv;
    return {
      effective_kwh: Math.round(effective_kwh * 10) / 10,
      gross_benefit: Math.round(gross_benefit * 100) / 100,
      annual_saving: Math.round(annual_saving * 100) / 100,
      payback_years: null,
      npv: Math.round(npv * 100) / 100,
      decision: 'NO',
      reason: `Annual savings ($${Math.round(annual_saving).toLocaleString()}/yr) <= 0: recurring operating costs exceed gross benefit`,
      formula: 'effective=volume*(1-loss); saving=effective*rate-overhead; npv=-cost+Σ saving/(1+r)^t',
      formula_breakdown: `Net Saving: ${Math.round(annual_kwh).toLocaleString()} × (1 − ${dust_loss.toFixed(2)}) × $${rate.toFixed(3)} − $${Math.round(maintenance).toLocaleString()} = $${Math.round(annual_saving).toLocaleString()}/yr (Negative)`,
    };
  }

  const payback_years = install_cost / annual_saving;
  let sumNpv = 0;
  for (let t = 1; t <= yearsInt; t++) {
    sumNpv += annual_saving / Math.pow(1.0 + discount, t);
  }
  const npv = -install_cost + sumNpv;
  const decision = npv > 0 && payback_years < PAYBACK_LIMIT ? 'YES' : 'NO';

  const reasons: string[] = [];
  if (npv <= 0) reasons.push(`NPV $${Math.round(npv).toLocaleString()} <= $0`);
  if (payback_years >= PAYBACK_LIMIT) reasons.push(`payback ${payback_years.toFixed(1)}y >= ${PAYBACK_LIMIT.toFixed(0)}y limit`);

  const breakdown = `Net Saving: ${Math.round(annual_kwh).toLocaleString()} × (1 − ${dust_loss.toFixed(2)}) × $${rate.toFixed(3)} − $${Math.round(maintenance).toLocaleString()} = $${Math.round(annual_saving).toLocaleString()}/yr | Payback: $${Math.round(install_cost).toLocaleString()} / $${Math.round(annual_saving).toLocaleString()} = ${payback_years.toFixed(2)}y | NPV (${yearsInt}y @ ${Math.round(discount * 100)}%): $${Math.round(npv).toLocaleString()}`;

  return {
    effective_kwh: Math.round(effective_kwh * 10) / 10,
    gross_benefit: Math.round(gross_benefit * 100) / 100,
    annual_saving: Math.round(annual_saving * 100) / 100,
    payback_years: Math.round(payback_years * 100) / 100,
    npv: Math.round(npv * 100) / 100,
    decision,
    reason: decision === 'YES' ? 'NPV > $0 and payback < 8y' : reasons.join('; '),
    formula: 'npv = -cost + Σ saving/(1+r)^t; decision = YES if npv > 0 and payback < 8y',
    formula_breakdown: breakdown,
  };
}

export function flipThreshold(inputs: CalcInputs, variable: string, lo: number, hi: number, iterations = 60): number | null {
  const base = calculateDecision(inputs);
  if (base.decision !== 'YES') return null;

  const loRes = calculateDecision({ ...inputs, [variable]: lo });
  const hiRes = calculateDecision({ ...inputs, [variable]: hi });

  let a = lo;
  let b = hi;
  let keepYes: 'a' | 'b';

  if (loRes.decision === 'YES' && hiRes.decision !== 'YES') {
    keepYes = 'a';
  } else if (hiRes.decision === 'YES' && loRes.decision !== 'YES') {
    keepYes = 'b';
  } else {
    return null;
  }

  for (let i = 0; i < iterations; i++) {
    const mid = (a + b) / 2;
    const midRes = calculateDecision({ ...inputs, [variable]: mid });
    if (midRes.decision === 'YES') {
      if (keepYes === 'a') a = mid;
      else b = mid;
    } else {
      if (keepYes === 'a') b = mid;
      else a = mid;
    }
  }

  const thr = keepYes === 'a' ? a : b;
  const isFloat = variable === 'rate' || variable === 'dust_loss' || variable === 'discount';
  return isFloat ? Math.round(thr * 10000) / 10000 : Math.round(thr);
}

export function whatWouldChangeMind(inputs?: CalcInputs): WwmResult {
  const safeInputs = { ...DEFAULT_INPUTS, ...(inputs || {}) };
  const base = calculateDecision(safeInputs);
  const out: WwmBinding[] = [];

  for (const [varName, [lo, hi]] of Object.entries(SLIDER_RANGES)) {
    if (varName === 'discount' || varName === 'years') continue;
    const thr = flipThreshold(safeInputs, varName, lo, hi);
    if (thr === null) continue;

    const current = safeInputs[varName] ?? DEFAULT_INPUTS[varName] ?? 0;
    const direction = thr > current ? 'above' : 'below';
    const margin = current !== 0 ? (Math.abs(thr - current) / Math.abs(current)) * 100 : Math.abs(thr) * 100;

    let flipsIf = '';
    if (varName === 'rate') {
      flipsIf = `${varName} ${thr > current ? '>' : '<'} ${thr.toFixed(3)}`;
    } else if (varName === 'install_cost' || varName === 'maintenance') {
      flipsIf = `${varName} ${thr > current ? '>' : '<'} $${Math.round(thr).toLocaleString()}`;
    } else {
      flipsIf = `${varName} ${thr > current ? '>' : '<'} ${Math.round(thr).toLocaleString()}`;
    }

    out.push({
      variable: varName,
      current,
      threshold: thr,
      direction,
      flips_if: flipsIf,
      margin_pct: Math.round(margin * 10) / 10,
      method: 'worker_binary_search_npv0_payback8',
    });
  }

  out.sort((a, b) => a.margin_pct - b.margin_pct);
  const binding = out.length > 0 ? out[0] : null;

  return {
    current_decision: base.decision,
    bindings: out,
    binding,
    note: 'Computed via Web Worker binary search on NPV=0 and payback=8 boundaries.',
  };
}

export function computeRobustness(
  assumptions: Array<{ status: string }>,
  _inputs: CalcInputs,
  wwm: WwmResult
): RobustnessResult {
  const safeAssumptions = Array.isArray(assumptions) ? assumptions : [];
  const total = safeAssumptions.length;
  const verified = safeAssumptions.filter((a) => a.status === 'verified').length;
  const challenged = safeAssumptions.filter((a) => a.status === 'challenged').length;
  const coverage = total > 0 ? verified / total : 0.0;

  const margins = (wwm?.bindings || []).map((b) => b.margin_pct).filter((m) => m !== null && !isNaN(m));
  const stabilityMargin = margins.length > 0 ? Math.min(...margins) / 100.0 : 0.0;
  const stabilityScore = Math.max(0.0, Math.min(1.0, stabilityMargin / 0.30));

  const robustness = Math.round(coverage * 60 + stabilityScore * 40);
  let tier = '';
  if (robustness <= 30) tier = 'Low — speculative';
  else if (robustness <= 60) tier = 'Medium — partial support';
  else if (robustness <= 80) tier = 'High — well-supported';
  else tier = 'Very High — multiple sources';

  return {
    robustness,
    tier,
    evidence_coverage: { verified, total, pct: Math.round(coverage * 100) },
    stability_margin_pct: Math.round(stabilityMargin * 1000) / 10,
    conflicts_count: challenged,
    binding_flip: wwm?.binding ?? null,
    formula: 'robustness = coverage*60 + stability*40 | stability = margin/30% capped 1.0',
  };
}

// Worker message listener
self.onmessage = (e: MessageEvent<{ id: string; inputs?: CalcInputs; assumptions?: Array<{ status: string }> }>) => {
  const { id, inputs, assumptions } = e.data || {};
  const safeInputs = { ...DEFAULT_INPUTS, ...(inputs || {}) };
  const safeAssumptions = Array.isArray(assumptions) ? assumptions : [];
  const calc = calculateDecision(safeInputs);
  const wwm = whatWouldChangeMind(safeInputs);
  const robustness = computeRobustness(safeAssumptions, safeInputs, wwm);

  self.postMessage({
    id,
    calc,
    wwm,
    robustness,
  });
};
