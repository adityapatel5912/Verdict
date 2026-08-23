import { useState } from 'react';
import { api } from '../api';
import type { DecisionState, PageConfig } from '../types';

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
  const [pending, setPending] = useState<Record<string, number>>({});

  const setVar = async (variable: string, value: number) => {
    setPending((p) => ({ ...p, [variable]: value }));
    try {
      await api.scenario(did, variable, value);
      onRefresh();
    } catch (e) {
      onError(String((e as Error).message));
    } finally {
      setPending((p) => {
        const n = { ...p };
        delete n[variable];
        return n;
      });
    }
  };

  const { calc, robustness, what_would_change_mind: wwm, inputs, slider_ranges: ranges } = state;
  const decisionColor = calc.decision === 'YES' ? '#059669' : '#DC2626';

  const title = pageConfig?.title || `DECISION MODEL — ${state.question}`;

  return (
    <div className="card p-4 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-bold text-[#B8860B]">{title}</h2>
          <p className="text-[11px] text-[#6B7280] mt-0.5">{calc.formula}</p>
        </div>
        <span className="chip" style={{ background: '#FFFDF0', borderColor: '#F3E8C0', color: '#B8860B' }}>
          🐍 Calculated in Python, reproducible
        </span>
      </div>

      {/* Decision + robustness header */}
      <div className="grid grid-cols-3 gap-3">
        <div
          className="rounded-xl p-3 text-center"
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
            NPV ${calc.npv.toLocaleString()} · ${calc.annual_saving.toLocaleString()}/yr net
          </p>
          <p className="text-[10px] text-[#6B7280]">
            Effective volume: {calc.effective_kwh ? `${calc.effective_kwh.toLocaleString()} units` : 'Calculated'}
          </p>
        </div>
      </div>

      {/* Visible formula breakdown */}
      <div className="bg-[#FFFEF9] border border-[#F3E8C0] rounded-lg p-3 font-mono text-[11px] leading-relaxed text-[#1A1A1A]">
        {calc.formula_breakdown || (
          <>
            Net Saving = Volume × (1 − Loss) × Rate − Overhead
            <br />
            Payback = Initial Cost / Net Saving · NPV = −Cost + Σ Saving/(1+r)<sup>t</sup>
          </>
        )}
      </div>

      {/* Sliders */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-2">
        {Object.entries(inputs).map(([varName, currentVal]) => {
          const range = ranges[varName] || [currentVal * 0.2, currentVal * 2.5 || 100, currentVal * 0.05 || 1];
          const [lo, hi, step] = range;
          const cfg = DEFAULT_SLIDER_METADATA[varName] || {
            label: varName.replace(/_/g, ' ').toUpperCase(),
            fmt: (v: number) => String(v),
          };
          const value = pending[varName] ?? currentVal;

          return (
            <div key={varName} className="bg-[#FFFDF7] p-2 rounded-lg border border-[#F3E8C0]/60">
              <div className="flex justify-between text-[11px] mb-0.5">
                <span className="font-semibold text-[#1A1A1A]">{cfg.label}</span>
                <span className="chip text-[10px]">{cfg.fmt(value)}</span>
              </div>
              <input
                type="range"
                min={lo}
                max={hi}
                step={step}
                value={value}
                onChange={(e) => setPending((p) => ({ ...p, [varName]: parseFloat(e.target.value) }))}
                onMouseUp={(e) => void setVar(varName, parseFloat((e.target as HTMLInputElement).value))}
                onTouchEnd={(e) => void setVar(varName, parseFloat((e.target as HTMLInputElement).value))}
                onKeyUp={(e) => void setVar(varName, parseFloat((e.target as HTMLInputElement).value))}
                className="w-full cursor-pointer accent-[#B8860B]"
              />
            </div>
          );
        })}
      </div>

      {/* What Would Change My Mind */}
      <div className="rounded-xl border-2 border-[#FFD700] bg-[#FFFDF0] p-3">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-[#B8860B] text-sm">WHAT WOULD CHANGE MY MIND</h3>
          <span className="chip">Python binary search · NPV=0 / payback=8</span>
        </div>
        {wwm.bindings.length ? (
          <div className="mt-2 flex flex-col gap-1">
            {wwm.bindings.map((b) => (
              <div key={b.variable} className="flex items-center justify-between text-xs">
                <span className="text-[#1A1A1A]">
                  Flips to <b>{wwm.current_decision === 'YES' ? 'NO' : 'YES'}</b> if{' '}
                  <b className="text-[#B8860B]">{b.flips_if}</b>
                  <span className="text-[#6B7280]">
                    {' '}
                    (now {b.current}
                    {b.variable.includes('cost') || b.variable === 'maintenance' ? '$' : ''})
                  </span>
                </span>
                <span className={`chip ${b === wwm.binding ? 'chip-red' : ''}`}>margin {b.margin_pct}%</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#6B7280] mt-1">
            Decision is {wwm.current_decision} — no flip threshold within slider ranges. {wwm.note}
          </p>
        )}
      </div>
    </div>
  );
}
