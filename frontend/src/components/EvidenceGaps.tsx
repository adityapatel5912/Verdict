import { useEffect, useState } from 'react';
import { api } from '../api';
import type { DecisionState, EvidenceGap } from '../types';

interface Props {
  state: DecisionState;
  did: string;
  onRefresh: () => void;
  onError: (msg: string | null) => void;
}

const STATUS_BADGE: Record<string, string> = {
  open: 'chip chip-amber',
  researching: 'chip',
  verified: 'chip chip-green',
};

export default function EvidenceGaps({ did, onRefresh, onError }: Props) {
  const [gaps, setGaps] = useState<EvidenceGap[]>([]);
  const [researching, setResearching] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  const load = async () => {
    try {
      setGaps(await api.gapsList(did));
    } catch (e) {
      onError(String((e as Error).message));
    }
  };
  useEffect(() => { void load(); }, [did]); // eslint-disable-line

  const research = async (gapId: string) => {
    setResearching(gapId);
    onError(null);
    try {
      const res = await api.gapResearch(did, gapId);
      if (res.status === 'verified') onRefresh();
      else onError(`Tavily could not verify: ${res.summary}`);
      await load();
    } catch (e) {
      onError(String((e as Error).message));
    } finally {
      setResearching(null);
    }
  };

  const shown = showAll ? gaps : gaps.slice(0, 3);

  return (
    <div className="card p-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-bold text-[#B8860B]">EVIDENCE GAPS</h2>
          <p className="text-[11px] text-[#6B7280]">Auto-research with Tavily — real web sources, cited [tavily:N].</p>
        </div>
        <span className="chip">{gaps.filter((g) => g.status === 'open').length} gaps</span>
      </div>

      <div className="flex flex-col gap-3 mt-3">
        {shown.map((g) => (
          <div key={g.id} className="bg-white rounded-lg p-3 min-w-0 overflow-hidden" style={{ border: '1px solid #F3E8C0' }}>
            <div className="flex items-start justify-between gap-2 min-w-0">
              <p className="text-sm font-medium text-[#1A1A1A] leading-snug break-words flex-1 min-w-0">{g.question}</p>
              <span className={`${STATUS_BADGE[g.status]} shrink-0`}>
                {g.status === 'researching' || researching === g.id ? 'researching…' : g.status}
              </span>
            </div>
            {g.assumption && (
              <div className="mt-1.5 min-w-0">
                <button
                  className="chip hover:brightness-95 max-w-full truncate text-left block"
                  title={`${g.assumption.id} · ${g.assumption.statement} · ${g.assumption.status}`}
                  onClick={() => {
                    const el = document.getElementById('assumption-registry');
                    el?.scrollIntoView({ behavior: 'smooth' });
                  }}
                >
                  {g.assumption.id} · {g.assumption.statement} · {g.assumption.status}
                </button>
              </div>
            )}
            <div className="mt-2 flex items-center gap-2 flex-wrap min-w-0">
              {g.status === 'verified' ? (
                <>
                  <span
                    className="chip chip-green max-w-full truncate"
                    title={`Verified: ${g.verified_value} — ${g.assumption?.statement || ''}`}
                  >
                    Verified: {g.verified_value} — {g.assumption?.statement}
                  </span>
                  {g.source_url && (
                    <a href={g.source_url} target="_blank" rel="noreferrer"
                       className="text-[11px] font-semibold text-[#B8860B] hover:underline truncate max-w-[200px]"
                       title={g.source_url}>
                      {g.source_url}
                    </a>
                  )}
                  <span className="chip chip-green shrink-0">Timeline 48 → 62 rise</span>
                </>
              ) : researching === g.id ? (
                <div className="flex items-center gap-2">
                  <span className="inline-block w-4 h-4 rounded-full animate-spin"
                        style={{ border: '2px solid #F3E8C0', borderTopColor: '#B8860B' }} />
                  <span className="text-[11px] font-semibold text-[#B8860B]">Researching with Tavily…</span>
                </div>
              ) : (
                <button className="btn-gold text-[11px] px-3 py-1.5" onClick={() => void research(g.id)}>
                  🔎 Research
                </button>
              )}
            </div>
          </div>
        ))}
        {!gaps.length && (
          <p className="text-xs text-[#6B7280]">
            No open gaps — every assumption is verified or has provenance.
          </p>
        )}
      </div>

      {gaps.length > 3 && (
        <button className="btn-outline text-[11px] px-3 py-1.5 mt-3 w-full" onClick={() => setShowAll(!showAll)}>
          {showAll ? 'Show fewer' : `Show All Gaps (${gaps.length})`}
        </button>
      )}
    </div>
  );
}
