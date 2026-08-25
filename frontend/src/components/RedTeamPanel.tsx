import { useState } from 'react';
import { api } from '../api';
import type { Claim, DecisionState, RedTeamCritic } from '../types';

interface Props {
  state: DecisionState;
  did: string;
  onRefresh: () => void;
  onError: (msg: string | null) => void;
  setBusy: (msg: string | null) => void;
  onFocusClaim: (c: Claim | null) => void;
}

const SEV_CHIP: Record<string, string> = {
  high: 'chip chip-red',
  medium: 'chip chip-amber',
  low: 'chip',
};

export default function RedTeamPanel({ state, did, onRefresh, onError, setBusy, onFocusClaim }: Props) {
  const [critics, setCritics] = useState<RedTeamCritic[] | null>(null);
  const [running, setRunning] = useState(false);

  const run = async () => {
    setRunning(true);
    setBusy('RED TEAM: 3 critics attacking the decision (LLM, JSON, claim-ref enforced)…');
    onError(null);
    try {
      const res = await api.redteam(did);
      setCritics(res.critics);
      onRefresh();
    } catch (e) {
      onError(String((e as Error).message));
    } finally {
      setRunning(false);
      setBusy(null);
    }
  };

  const shown = critics ?? state.redteam.slice(0, 3);

  const claimById = (id?: string | null) => (id ? state.claims.find((c) => c.id === id) ?? null : null);
  const assumptionById = (id?: string | null) => (id ? state.assumptions.find((a) => a.id === id) ?? null : null);

  return (
    <div className="card-red p-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-bold text-[#DC2626]">RED TEAM — 3 Critics</h2>
          <p className="text-[11px] text-[#991B1B]">
            Analyst (math, run_scenario tool) · Skeptic (unsupported claims) · Impact (externalities).
            Must reference claim_id / assumption_id — no vague.
          </p>
        </div>
        <button className="btn-gold text-xs px-3 py-1.5" style={{ background: '#DC2626' }} disabled={running} onClick={() => void run()}>
          {running ? '⟳ Attacking…' : '▶ Run Red Team'}
        </button>
      </div>

      {shown.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3">
          {shown.map((c, i) => (
            <div key={c._id ?? i} className="bg-white rounded-lg border border-[#FECACA] p-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-[#DC2626]">{c.critic}</h3>
                <span className="text-[10px] text-[#991B1B]">
                  {c.method === 'llm' ? `LLM · ${(c._provider ?? '').split(':')[0]}` : c.method}
                </span>
              </div>
              <div className="mt-2 flex flex-col gap-2 max-h-72 overflow-y-auto scroll-gold pr-1">
                {(c.findings ?? []).map((f, j) => (
                  <div key={j} className="border border-[#FECACA]/70 rounded-lg p-2 text-[11px] bg-[#FFFEF9]">
                    <div className="flex items-start justify-between gap-1">
                      <p className="font-semibold text-[#1A1A1A] leading-snug">{f.title}</p>
                      <span className={SEV_CHIP[f.severity] ?? 'chip'}>{f.severity}</span>
                    </div>
                    {f.math_check && <p className="mt-1 text-[#6B7280]">🧮 {f.math_check}</p>}
                    {f.why_unsupported && <p className="mt-1 text-[#6B7280]">❓ {f.why_unsupported}</p>}
                    {f.externality && <p className="mt-1 text-[#6B7280]">🌐 {f.externality}</p>}
                    {f.quantified_impact && <p className="mt-1 text-[#6B7280]">📊 {f.quantified_impact}</p>}
                    {f.recommendation && <p className="mt-1 text-[#059669]">→ {f.recommendation}</p>}
                    {f.evidence_needed && <p className="mt-1 text-[#D97706]">need: {f.evidence_needed}</p>}
                    <div className="flex gap-1.5 mt-1.5 flex-wrap min-w-0">
                      {f.claim_id && (() => {
                        const cl = claimById(f.claim_id);
                        return cl ? (
                          <button
                            className="chip hover:brightness-95 max-w-full truncate text-left"
                            title={`claim:${f.claim_id} ${cl.page ? `p.${cl.page}` : cl.sheet ? `sheet:${cl.sheet}` : ''}`}
                            onClick={() => onFocusClaim(cl)}
                          >
                            claim:{f.claim_id.slice(0, 12)} {cl.page ? `p.${cl.page}` : cl.sheet ? `sheet:${cl.sheet}` : ''}
                          </button>
                        ) : <span className="chip max-w-full truncate">claim:{f.claim_id.slice(0, 12)}</span>;
                      })()}
                      {f.assumption_id && (
                        <span className="chip max-w-full truncate" title={`assumption:${f.assumption_id}`}>
                          assumption:{f.assumption_id.slice(0, 12)}
                          {assumptionById(f.assumption_id) ? '' : ' (ref)'}
                        </span>
                      )}
                      {!f.claim_id && !f.assumption_id && <span className="chip chip-amber shrink-0">[evidence_gap]</span>}
                    </div>
                  </div>
                ))}
                {!(c.findings ?? []).length && <p className="text-[11px] text-[#6B7280]">No findings returned.</p>}
              </div>
              {c.math_summary && <p className="text-[10px] text-[#991B1B] mt-2 border-t border-[#FECACA]/60 pt-1.5">{c.math_summary}</p>}
              {c.unsupported_count !== undefined && (
                <p className="text-[10px] text-[#991B1B] mt-2 border-t border-[#FECACA]/60 pt-1.5">
                  {c.unsupported_count} unsupported claims
                </p>
              )}
              {c.externalities_summary && (
                <p className="text-[10px] text-[#991B1B] mt-2 border-t border-[#FECACA]/60 pt-1.5">{c.externalities_summary}</p>
              )}
            </div>
          ))}
        </div>
      )}
      {!shown.length && (
        <p className="text-xs text-[#991B1B] mt-3">
          No red team run yet. Attackers must cite evidence — vague findings are rejected by the prompt.
        </p>
      )}
    </div>
  );
}
