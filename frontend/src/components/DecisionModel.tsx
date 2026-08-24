import { useCallback, useState } from 'react';
import { api } from '../api';
import type { DecisionState, PageConfig } from '../types';
import { FastSlider } from './FastSlider';
import { runWorkerCalculation } from '../workers/calcClient';
import type { CalcInputs } from '../workers/verdictCalc.worker';

interface Props {
  state: DecisionState;
  did: string;
  pageConfig?: PageConfig | null;
  onRefresh: () => void;
  onError: (msg: string | null) => void;
}

const DEFAULT_SLIDER_METADATA: Record<string, { label: string; fmt: (v: number) => string }> = {
  install_cost: { label: 'Upfront Capital / Install Cost', fmt: (v) => `$${(v / 1000).toFixed(1)}k` },
  rate: { label: 'Unit Rate / Tariff', fmt: (v) => `$${v.toFixed(3)}/unit` },
  annual_kwh: { label: 'Annual Volume / Yield', fmt: (v) => `${(v / 1000).toFixed(1)}k units` },
  dust_loss: { label: 'Risk / Loss Factor', fmt: (v) => `${(v * 100).toFixed(1)}%` },
  maintenance: { label: 'Annual Operating Overhead', fmt: (v) => `$${v.toFixed(0)}/yr` },
  discount: { label: 'Discount Rate', fmt: (v) => `${(v * 100).toFixed(1)}%` },
  years: { label: 'Time Horizon', fmt: (v) => `${v.toFixed(0)}y` },
};

export default function DecisionModel({ state, did, pageConfig, onRefresh, onError }: Props) {
  const [localInputs, setLocalInputs] = useState<Record<string, number>>({});
  const [localCalc, setLocalCalc] = useState<typeof state.calc | null>(null);
  const [localWwm, setLocalWwm] = useState<typeof state.what_would_change_mind | null>(null);
  const [localRobustness, setLocalRobustness] = useState<typeof state.robustness | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);

  const effectiveInputs: CalcInputs = {
    annual_kwh: localInputs.annual_kwh ?? state.inputs.annual_kwh ?? 37500,
    rate: localInputs.rate ?? state.inputs.rate ?? 0.14,
    install_cost: localInputs.install_cost ?? state.inputs.install_cost ?? 38000,
    maintenance: localInputs.maintenance ?? state.inputs.maintenance ?? 200,
    discount: localInputs.discount ?? state.inputs.discount ?? 0.05,
    years: localInputs.years ?? state.inputs.years ?? 25,
    dust_loss: localInputs.dust_loss ?? state.inputs.dust_loss ?? 0,
    ...state.inputs,
    ...localInputs,
  };

  const calc = localCalc ?? state.calc;
  const robustness = localRobustness ?? state.robustness;
  const wwm = localWwm ?? state.what_would_change_mind;
  const ranges = state.slider_ranges;

  const decisionColor = calc.decision === 'YES' ? '#059669' : '#DC2626';
  const title = pageConfig?.title || `DECISION MODEL — ${state.question}`;

  // Instant local calculation via Web Worker (60fps UI feedback)
  const handleInstantChange = useCallback(
    async (variable: string, value: number) => {
      const nextInputs = { ...effectiveInputs, [variable]: value };
      setLocalInputs((prev) => ({ ...prev, [variable]: value }));

      try {
        const bundle = await runWorkerCalculation(nextInputs, state.assumptions);
        setLocalCalc((prev) => (prev ? { ...prev, ...bundle.calc } : (bundle.calc as any)));
        setLocalWwm((prev) => (prev ? { ...prev, ...bundle.wwm } : (bundle.wwm as any)));
        setLocalRobustness((prev) => (prev ? { ...prev, ...bundle.robustness } : (bundle.robustness as any)));
      } catch {
        // fallback
      }
    },
    [effectiveInputs, state.assumptions]
  );

  // Debounced commit (150ms) to sync with Python FastAPI backend
  const handleCommit = useCallback(
    async (variable: string, value: number) => {
      setIsCalculating(true);
      try {
        await api.scenario(did, variable, value);
        onRefresh();
      } catch (e) {
        onError(String((e as Error).message));
      } finally {
        setIsCalculating(false);
      }
    },
    [did, onRefresh, onError]
  );

  return (
    <div className="card p-4 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-bold text-[#B8860B]">{title}</h2>
          <p className="text-[11px] text-[#6B7280] mt-0.5">{calc.formula}</p>
        </div>
        <div className="flex items-center gap-2">
          {isCalculating && (
            <span className="flex items-center gap-1 text-[11px] text-[#B8860B] font-semibold animate-pulse">
              <span className="w-2 h-2 rounded-full bg-[#B8860B] animate-ping" />
              Syncing…
            </span>
          )}
          <span className="chip" style={{ background: '#FFFDF0', borderColor: '#F3E8C0', color: '#B8860B' }}>
            ⚡ 60fps Worker + Python Engine
          </span>
        </div>
      </div>

      {/* Decision + robustness header */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div
          className="rounded-xl p-3 text-center transition-all"
          style={{ background: '#FFFEF9', border: `2px solid ${decisionColor}` }}
        >
          <p className="text-[10px] font-semibold text-[#6B7280] uppercase">Verdict</p>
          <p className="text-3xl font-extrabold" style={{ color: decisionColor }}>
            {calc.decision}
          </p>
          <p className="text-[10px] text-[#6B7280] mt-0.5">{calc.reason}</p>
        </div>
        <div className="rounded-xl p-3 text-center bg-[#FFFEF9] border border-[#F3E8C0]">
          <p className="text-[10px] font-semibold text-[#6B7280] uppercase">Robustness (not probability)</p>
          <p className="text-3xl font-extrabold text-[#B8860B]">
            {robustness.robustness}
            <span className="text-base">/100</span>
          </p>
          <p className="text-[10px] text-[#6B7280] mt-0.5">{robustness.tier}</p>
          <p className="text-[10px] text-[#6B7280]">
            Coverage {robustness.evidence_coverage.verified}/{robustness.evidence_coverage.total} · Stability{' '}
            {robustness.stability_margin_pct}% · Conflicts {robustness.conflicts_count}
          </p>
        </div>
        <div className="rounded-xl p-3 bg-[#FFFEF9] border border-[#F3E8C0] flex flex-col justify-center">
          <p className="text-[10px] font-semibold text-[#6B7280] uppercase">Payback / NPV / Net Saving</p>
          <p className="text-lg font-bold text-[#1A1A1A]">
            {calc.payback_years !== null ? `${calc.payback_years.toFixed(2)} years` : 'Payback: None'}
          </p>
          <p className="text-xs text-[#6B7280]">
            NPV ${Math.round(calc.npv).toLocaleString()} · ${Math.round(calc.annual_saving).toLocaleString()}/yr net
          </p>
          <p className="text-[10px] text-[#6B7280]">
            Effective volume: {calc.effective_kwh ? `${calc.effective_kwh.toLocaleString()} units` : 'Calculated'}
          </p>
        </div>
      </div>

      {/* Sticky Prominent "WHAT WOULD CHANGE MY MIND" */}
      <div className="sticky top-0 z-10 rounded-xl border-2 border-[#FFD700] bg-[#FFFDF0] p-3 shadow-md backdrop-blur-sm">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-[#B8860B] text-sm flex items-center gap-1.5">
            <span>⚡</span> WHAT WOULD CHANGE MY MIND
          </h3>
          <span className="chip text-[10px]">Binary search · NPV=0 / payback=8 limit</span>
        </div>
        {wwm.bindings.length ? (
          <div className="mt-2 flex flex-col gap-1.5">
            {wwm.bindings.map((b) => (
              <div key={b.variable} className="flex items-center justify-between text-xs">
                <span className="text-[#1A1A1A]">
                  Flips to <b>{wwm.current_decision === 'YES' ? 'NO' : 'YES'}</b> if{' '}
                  <b className="text-[#B8860B] font-mono">{b.flips_if}</b>
                  <span className="text-[#6B7280]">
                    {' '}
                    (now {b.current}
                    {b.variable.includes('cost') || b.variable === 'maintenance' ? '$' : ''})
                  </span>
                </span>
                <span className={`chip text-[10px] font-bold ${b === wwm.binding ? 'chip-red' : ''}`}>
                  margin {b.margin_pct}%
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#6B7280] mt-1">
            Decision is {wwm.current_decision} — no flip threshold within slider ranges. {wwm.note}
          </p>
        )}
      </div>

      {/* Formula breakdown */}
      <div className="bg-[#FFFEF9] border border-[#F3E8C0] rounded-lg p-2.5 font-mono text-[11px] leading-relaxed text-[#1A1A1A]">
        {calc.formula_breakdown || (
          <>
            Net Saving = Volume × (1 − Loss) × Rate − Overhead
            <br />
            Payback = Initial Cost / Net Saving · NPV = −Cost + Σ Saving/(1+r)<sup>t</sup>
          </>
        )}
      </div>

      {/* 60fps Memoized Sliders */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-3 gap-y-2">
        {Object.entries(state.inputs).map(([varName, currentVal]) => {
          const range = ranges[varName] || [currentVal * 0.2, currentVal * 2.5 || 100, currentVal * 0.05 || 1];
          const [lo, hi, step] = range;
          const cfg = DEFAULT_SLIDER_METADATA[varName] || {
            label: varName.replace(/_/g, ' ').toUpperCase(),
            fmt: (v: number) => String(v),
          };
          const value = localInputs[varName] ?? currentVal;

          return (
            <FastSlider
              key={varName}
              varName={varName}
              label={cfg.label}
              value={value}
              min={lo}
              max={hi}
              step={step}
              fmt={cfg.fmt}
              onInstantChange={handleInstantChange}
              onCommit={handleCommit}
            />
          );
        })}
      </div>
    </div>
  );
}
