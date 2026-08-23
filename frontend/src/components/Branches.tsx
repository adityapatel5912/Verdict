import { useEffect, useState, useMemo } from 'react';
import { api } from '../api';
import type { BranchResult, DecisionState, PageConfig } from '../types';

interface Props {
  state: DecisionState;
  did: string;
  pageConfig?: PageConfig | null;
  onRefresh: () => void;
  onError: (msg: string | null) => void;
}

export default function Branches({ state, did, pageConfig, onRefresh, onError }: Props) {
  const [tab, setTab] = useState<string>('base');
  const [result, setResult] = useState<BranchResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [custom, setCustom] = useState({ dust_loss: 0.15, rate: 0.12, install_cost: 38000, maintenance: 200 });
  const [name, setName] = useState('Custom');

  const dynamicTabs = useMemo(() => {
    const labels = pageConfig?.branches_labels || ['Base Scenario', 'Risk / Loss Stress', 'Rate Fluctuation', 'Combined Worst Case'];
    const items: { id: string; label: string; overrides: Record<string, number> }[] = [
      { id: 'base', label: labels[0] || 'Base Case', overrides: {} },
      { id: 'var1', label: labels[1] || 'Stress Factor (15%)', overrides: { dust_loss: 0.15 } },
      { id: 'var2', label: labels[2] || 'Rate Fluctuation', overrides: { rate: (state.inputs.rate || 0.14) * 0.75 } },
      { id: 'worst', label: labels[3] || 'Combined Worst Case', overrides: { dust_loss: 0.20, rate: (state.inputs.rate || 0.14) * 0.7, maintenance: (state.inputs.maintenance || 200) * 2.5 } },
      { id: 'custom', label: 'Custom', overrides: {} },
    ];
    return items;
  }, [pageConfig, state.inputs]);

  const run = async (overrides: Record<string, number>, label: string) => {
    setBusy(true);
    try {
      setResult(await api.branchCalculate(did, label, overrides));
    } catch (e) {
      onError(String((e as Error).message));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const t = dynamicTabs.find((x) => x.id === tab) || dynamicTabs[0];
    if (tab === 'custom') return;
    void run(t.overrides, t.label);
  }, [tab, did, dynamicTabs]); // eslint-disable-line

  const active = dynamicTabs.find((t) => t.id === tab) || dynamicTabs[0];
  const overrides = tab === 'custom' ? custom : active.overrides;
  const row = (label: string, baseV: string, brV: string, changed: boolean, flip = false) => (
    <tr key={label} style={flip ? { background: '#FECACA' } : changed ? { background: '#FEF3C7' } : undefined}>
      <td className="py-1.5 px-2 font-medium">{label}</td>
      <td className="px-2">{baseV}</td>
      <td className="px-2 font-semibold" style={flip ? { color: '#DC2626' } : changed ? { color: '#D97706' } : undefined}>
        {brV}
      </td>
    </tr>
  );

  return (
    <div className="card p-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h2 className="font-bold text-[#B8860B]">WHAT-IF BRANCHES</h2>
          <p className="text-[11px] text-[#6B7280]">Each branch recomputed in Python calculate_decision() — not LLM.</p>
        </div>
        <span className="chip">{busy ? 'computing…' : 'Python deterministic'}</span>
      </div>

      {/* Tabs */}
      <div className="flex mt-3 overflow-hidden rounded-lg" style={{ border: '1px solid #F3E8C0', background: '#FFFEF9' }}>
        {dynamicTabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className="px-3 py-2 text-xs font-semibold transition-colors"
            style={tab === t.id
              ? { background: '#FFFFFF', borderBottom: '2px solid #B8860B', color: '#B8860B' }
              : { background: '#FFFEF9', color: '#6B7280' }}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="p-4 bg-white rounded-b-lg" style={{ border: '1px solid #F3E8C0', borderTop: 0 }}>
        {tab === 'custom' && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
            {(['dust_loss', 'rate', 'install_cost', 'maintenance'] as const).map((k) => (
              <label key={k} className="text-[11px] flex flex-col gap-1">
                {k}
                <input type="number" step="any" className="border border-[#F3E8C0] rounded-lg px-2 py-1.5"
                       value={custom[k]} onChange={(e) => setCustom({ ...custom, [k]: parseFloat(e.target.value) || 0 })} />
              </label>
            ))}
            <label className="text-[11px] flex flex-col gap-1">
              branch name
              <input className="border border-[#F3E8C0] rounded-lg px-2 py-1.5" value={name}
                     onChange={(e) => setName(e.target.value)} />
            </label>
            <button className="btn-gold text-xs px-3 py-1.5 self-end" onClick={() => void run(custom, name)}>
              Calculate
            </button>
          </div>
        )}

        {result && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-semibold text-[#6B7280] uppercase mb-1">Assumption overrides</p>
                {Object.keys(overrides).length === 0 ? (
                  <p className="text-[11px] text-[#6B7280]">No overrides — current registry values.</p>
                ) : (
                  Object.entries(overrides).map(([k, v]) => {
                    const oldV = state.inputs[k];
                    return (
                      <div key={k} className="flex items-center gap-2 text-[11px] mt-1">
                        <span className="chip">{k}</span>
                        <span className="text-[#D97706]">{oldV}</span>
                        <span className="text-[#6B7280]">→</span>
                        <span className="chip chip-red">{v}</span>
                      </div>
                    );
                  })
                )}
              </div>
              <div>
                <p className="text-xs font-semibold text-[#6B7280] uppercase mb-1">Base vs this branch</p>
                <table className="w-full text-[11px]">
                  <thead>
                    <tr className="text-[#6B7280] border-b border-[#F3E8C0]">
                      <th className="text-left py-1 px-2">Metric</th><th className="px-2">Base</th><th className="px-2">Branch</th>
                    </tr>
                  </thead>
                  <tbody>
                    {row('Saving', `$${result.base.saving.toLocaleString()}/y`, `$${result.branch.saving.toLocaleString()}/y`,
                         result.base.saving !== result.branch.saving)}
                    {row('Payback', result.base.payback !== null ? `${result.base.payback.toFixed(1)}y` : '∞',
                         result.branch.payback !== null ? `${result.branch.payback.toFixed(1)}y` : '∞',
                         result.base.payback !== result.branch.payback)}
                    {row('NPV', `$${(result.base.npv / 1000).toFixed(0)}k`, `$${(result.branch.npv / 1000).toFixed(0)}k`,
                         Math.abs(result.base.npv - result.branch.npv) > 1)}
                    {row('Decision', result.base.decision, result.branch.decision,
                         result.flips_decision, result.flips_decision)}
                    {row('Robustness', String(result.base.robustness), String(result.branch.robustness),
                         result.robustness_delta !== 0)}
                    {row('Flips if', result.base.what_would_change_mind?.flips_if ?? '—',
                         result.branch.what_would_change_mind?.flips_if ?? '—', true)}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="flex items-center gap-2 mt-4">
              <button
                className="btn-gold text-xs px-3 py-1.5"
                disabled={busy || Object.keys(overrides).length === 0}
                onClick={async () => {
                  try {
                    await api.branchTimeline(did, active.label, overrides);
                    onRefresh();
                  } catch (e) { onError(String((e as Error).message)); }
                }}
              >
                Add Branch to Timeline
              </button>
              <span className="text-[10px] text-[#6B7280]">
                Adds a what-if TimelineEvent (e.g. from 71 → 64) without changing model inputs.
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
