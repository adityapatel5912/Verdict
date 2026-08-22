import { useEffect, useState } from 'react';
import { api } from '../api';
import type { HistoryEntry } from '../api';

interface Props {
  decisionId: string;
  onJumpToHistory: (entry: HistoryEntry) => void;
  onError: (msg: string | null) => void;
}

const fmt = (ts: number) =>
  new Date(ts * 1000).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

export default function DecisionHistory({ decisionId, onJumpToHistory, onError }: Props) {
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      setEntries(await api.historyList(decisionId));
    } catch (e) {
      onError(String((e as Error).message));
    }
  };
  useEffect(() => { void load(); /* eslint-disable-next-line */ }, [decisionId]);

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

  const remove = async (hid: string) => {
    try { await api.historyDelete(hid); await load(); }
    catch (e) { onError(String((e as Error).message)); }
  };

  return (
    <aside
      className="flex flex-col gap-2 p-3 overflow-y-auto scroll-gold"
      style={{ width: 280, minWidth: 280, borderRight: '1px solid #F3E8C0', background: '#FFFEF9', height: '100%' }}
    >
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold" style={{ color: '#B8860B' }}>Past Decisions</h2>
        <span className="chip">{entries.length}</span>
      </div>
      <button className="btn-gold text-xs px-3 py-1.5" disabled={saving} onClick={() => void save()}>
        {saving ? 'Saving…' : '⬇ Save Current Decision'}
      </button>

      {entries.map((h) => (
        <div
          key={h.id}
          onClick={() => { setActiveId(h.id); onJumpToHistory(h); }}
          className="card p-2.5 cursor-pointer transition-all hover:shadow-md"
          style={activeId === h.id ? { borderLeft: '4px solid #B8860B' } : undefined}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] text-[#6B7280]">{fmt(h.timestamp)}</span>
            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
              h.decision_yes_no === 'YES' ? 'bg-[#D1FAE5] text-[#065F46]' : 'bg-[#FECACA] text-[#991B1B]'}`}>
              {h.decision_yes_no}
            </span>
          </div>
          <p className="text-[11px] font-medium text-[#1A1A1A] leading-snug mt-0.5 line-clamp-2" title={h.title}>
            {h.title}
          </p>
          <div className="flex items-center gap-1.5 mt-1">
            <span className="chip">R {h.robustness_score}/100</span>
            <span className="chip">Cov {h.coverage}</span>
            {h.auto ? <span className="chip">auto</span> : null}
          </div>
          <MiniSparkline hash={h.hash} score={h.robustness_score} />
          <div className="flex items-center justify-between mt-1">
            <span className="font-mono text-[9px] text-[#6B7280]" title={h.hash}>#{h.hash.slice(0, 10)}</span>
            <button
              className="text-[#DC2626] text-[10px] font-semibold hover:underline"
              onClick={(e) => { e.stopPropagation(); void remove(h.id); }}
            >
              delete
            </button>
          </div>
        </div>
      ))}
      {!entries.length && (
        <p className="text-xs text-[#6B7280] text-center mt-4">No past decisions yet.<br />Save appears here with SHA256 hash.</p>
      )}
    </aside>
  );
}

/** deterministic mini sparkline from hash — decorative, gold line */
function MiniSparkline({ hash, score }: { hash: string; score: number }) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const c = hash.charCodeAt(i % hash.length);
    return 14 - ((c % 10) + (i === 9 ? score / 12 : 0)) / 1.7;
  });
  const d = pts.map((y, i) => `${i === 0 ? 'M' : 'L'}${i * 10},${Math.max(1, Math.min(15, y))}`).join(' ');
  return (
    <svg width="100" height="16" className="mt-1.5 mx-auto block" aria-hidden>
      <path d={d} fill="none" stroke="#B8860B" strokeWidth="1.5" />
    </svg>
  );
}
