import { useEffect, useState } from 'react';
import { api } from '../api';
import type { HistoryEntry } from '../api';
import { getPastDecisionsLocal, savePastDecisionsLocal, type PastDecisionMeta } from '../store/autosave';

interface Props {
  decisionId: string;
  onSelectDecision?: (did: string) => void;
  onJumpToHistory: (entry: HistoryEntry) => void;
  onError: (msg: string | null) => void;
}

const fmt = (ts: number) => {
  const d = new Date(ts * 1000);
  return d.toLocaleString([], { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

export default function DecisionHistory({ decisionId, onSelectDecision, onJumpToHistory: _onJumpToHistory, onError }: Props) {
  const [backendEntries, setBackendEntries] = useState<HistoryEntry[]>([]);
  const [localEntries, setLocalEntries] = useState<PastDecisionMeta[]>([]);
  const [activeId, setActiveId] = useState<string | null>(decisionId);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    // 1. Load local localStorage entries
    const local = getPastDecisionsLocal();
    setLocalEntries(local);

    // 2. Load backend history snapshots
    try {
      if (decisionId) {
        const b = await api.historyList(decisionId);
        setBackendEntries(b);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    setActiveId(decisionId);
    void load();
  }, [decisionId]);

  const save = async () => {
    setSaving(true);
    try {
      await api.historySave(decisionId);
      await load();
    } catch (e) {
      onError(String((e as Error).message));
    } finally {
      setSaving(false);
    }
  };

  const removeLocal = (id: string) => {
    const next = localEntries.filter((e) => e.id !== id);
    setLocalEntries(next);
    savePastDecisionsLocal(next);
  };

  const removeBackend = async (hid: string) => {
    try {
      await api.historyDelete(hid);
      await load();
    } catch (e) {
      onError(String((e as Error).message));
    }
  };

  const displayList = localEntries.length > 0 ? localEntries : backendEntries.map((b) => ({
    id: b.id,
    title: b.title,
    question: b.title,
    timestamp: b.timestamp,
    decision_yes_no: b.decision_yes_no,
    robustness_score: b.robustness_score,
    hash: b.hash,
    coverage: b.coverage,
    auto: b.auto,
  }));

  return (
    <aside className="flex flex-col gap-2 p-3 overflow-y-auto scroll-gold w-full lg:w-[280px] lg:min-w-[280px] lg:border-r border-[#F3E8C0] bg-[#FFFEF9] h-full">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-[#B8860B] flex items-center gap-1.5">
          <span>📜</span> Past Decisions
        </h2>
        <span className="chip text-[10px] font-bold">{displayList.length}</span>
      </div>

      <button className="btn-gold text-xs px-3 py-1.5 font-semibold shadow-xs" disabled={saving} onClick={() => void save()}>
        {saving ? 'Saving…' : '⬇ Save Current Decision'}
      </button>

      <div className="flex flex-col gap-2 mt-1">
        {displayList.map((h) => {
          const isCurrentActive = h.id === activeId || h.id === decisionId;
          return (
            <div
              key={h.id}
              onClick={() => {
                setActiveId(h.id);
                if (onSelectDecision && h.id !== decisionId) {
                  onSelectDecision(h.id);
                }
              }}
              className={`card p-2.5 cursor-pointer transition-all hover:shadow-md ${
                isCurrentActive ? 'border-l-4 border-l-[#B8860B] bg-[#FFFDF0]' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] text-[#6B7280]">{fmt(h.timestamp)}</span>
                <span
                  className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded ${
                    h.decision_yes_no === 'YES' ? 'bg-[#D1FAE5] text-[#065F46]' : 'bg-[#FECACA] text-[#991B1B]'
                  }`}
                >
                  {h.decision_yes_no}
                </span>
              </div>
              <p className="text-[11px] font-medium text-[#1A1A1A] leading-snug mt-1 line-clamp-2" title={h.title}>
                {h.title}
              </p>
              <div className="flex items-center gap-1.5 mt-1.5">
                <span className="chip text-[9px] font-bold">R {h.robustness_score}/100</span>
                <span className="chip text-[9px]">Cov {h.coverage}</span>
                {h.auto ? <span className="chip text-[9px] text-[#B8860B]">auto</span> : null}
              </div>
              <MiniSparkline hash={h.hash} score={h.robustness_score} />
              <div className="flex items-center justify-between mt-1 pt-1 border-t border-[#F3E8C0]/40">
                <span className="font-mono text-[9px] text-[#6B7280]" title={h.hash}>
                  SHA256: #{h.hash.slice(0, 8)}
                </span>
                <button
                  className="text-[#DC2626] text-[10px] font-semibold hover:underline"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeLocal(h.id);
                    void removeBackend(h.id);
                  }}
                >
                  delete
                </button>
              </div>
            </div>
          );
        })}
        {!displayList.length && (
          <div className="p-3 text-center text-xs text-[#6B7280] bg-white rounded-lg border border-[#F3E8C0]">
            No past decisions yet. Decisions auto-save with SHA256 hashes.
          </div>
        )}
      </div>
    </aside>
  );
}

/** deterministic mini sparkline from hash — decorative, gold line */
function MiniSparkline({ hash, score }: { hash: string; score: number }) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const c = (hash || '0').charCodeAt(i % (hash || '0').length);
    return 14 - ((c % 10) + (i === 9 ? score / 12 : 0)) / 1.7;
  });
  const d = pts.map((y, i) => `${i === 0 ? 'M' : 'L'}${i * 10},${Math.max(1, Math.min(15, y))}`).join(' ');
  return (
    <svg width="100" height="14" className="mt-1 mx-auto block" aria-hidden>
      <path d={d} fill="none" stroke="#B8860B" strokeWidth="1.5" />
    </svg>
  );
}
