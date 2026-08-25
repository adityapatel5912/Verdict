import { useState } from 'react';
import { api } from '../api';
import type { Assumption, Claim, DecisionState } from '../types';

interface Props {
  state: DecisionState;
  did: string;
  onFocusClaim: (c: Claim | null) => void;
  onRefresh: () => void;
  onError: (msg: string | null) => void;
  onRealityCheck?: (a: Assumption) => void;
}

const STATUS_CHIP: Record<string, string> = {
  verified: 'chip chip-green',
  unverified: 'chip chip-amber',
  challenged: 'chip chip-red',
};

export default function AssumptionRegistry({ state, did, onFocusClaim, onRefresh, onError, onRealityCheck }: Props) {
  const [editing, setEditing] = useState<Assumption | null>(null);
  const [editValue, setEditValue] = useState('');

  const claimOf = (a: Assumption) => state.claims.find((c) => c.id === a.source_claim_id) ?? null;

  const saveEdit = async (status?: string) => {
    if (!editing) return;
    try {
      const patch: { value?: number; status?: string } = {};
      const v = parseFloat(editValue);
      if (!Number.isNaN(v)) patch.value = v;
      if (status) patch.status = status;
      await api.editAssumption(did, editing.id, patch);
      setEditing(null);
      onRefresh();
    } catch (e) {
      onError(String((e as Error).message));
    }
  };


  return (
    <div id="assumption-registry" className="card p-4 flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-[#B8860B]">ASSUMPTION REGISTRY</h2>
        <span className="text-[11px] text-[#6B7280]">
          {state.assumptions.filter((a) => a.status === 'verified').length} verified ·
          {' '}{state.assumptions.filter((a) => a.status === 'challenged').length} challenged
        </span>
      </div>
      <p className="text-[10px] text-[#6B7280] -mt-1">
        verified = claim + page + independent source · challenged = conflicts with evidence · editable
      </p>

      <div className="flex flex-col gap-1.5 max-h-[420px] overflow-y-auto scroll-gold pr-1">
        {state.assumptions.map((a) => {
          const src = claimOf(a);
          return (
            <div key={a.id} className="border border-[#F3E8C0] rounded-lg p-2 text-xs hover:bg-[#FFFEF5] min-w-0 overflow-hidden">
              <div className="flex items-center justify-between gap-1 min-w-0">
                <span className="font-semibold text-[#1A1A1A] leading-tight break-words flex-1 min-w-0">{a.statement}</span>
                <span className={`${STATUS_CHIP[a.status]} shrink-0`}>{a.status}</span>
              </div>
              <div className="flex items-center gap-1.5 mt-1 flex-wrap min-w-0">
                <span className="chip shrink-0">{a.value !== null ? a.value : '—'}</span>
                {src ? (
                  <button
                    className="chip hover:brightness-95 max-w-full truncate text-left"
                    title={`${src.evidence_filename ?? src.evidence_id} ${src.page ? `p.${src.page}` : src.sheet ? `sheet:${src.sheet}` : ''}`}
                    onClick={() => onFocusClaim(src)}
                  >
                    {src.evidence_filename ?? src.evidence_id} {src.page ? `p.${src.page}` : src.sheet ? `sheet:${src.sheet}` : ''}
                  </button>
                ) : (
                  <span className="chip chip-red shrink-0">no source — evidence gap</span>
                )}
              </div>
              {a.note && <p className="text-[10px] text-[#6B7280] mt-1 leading-snug">{a.note}</p>}
              <div className="flex gap-1.5 mt-1.5">
                <button className="text-[10px] font-semibold text-[#B8860B] hover:underline"
                        onClick={() => { setEditing(a); setEditValue(String(a.value ?? '')); }}>
                  edit
                </button>
                <button className="text-[10px] font-semibold text-[#DC2626] hover:underline"
                        onClick={() => onRealityCheck ? onRealityCheck(a) : undefined}>
                  reality check
                </button>
                {a.status !== 'verified' && (
                  <button className="text-[10px] font-semibold text-[#059669] hover:underline"
                          onClick={() => void saveEditFor(a, 'verified')}>
                    mark verified
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {!state.assumptions.length && (
          <p className="text-xs text-[#6B7280]">No assumptions — upload evidence and run extraction.</p>
        )}
      </div>

      {/* edit inline modal */}
      {editing && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={() => setEditing(null)}>
          <div className="card p-5 max-w-sm w-full mx-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-[#B8860B]">Edit assumption</h3>
            <p className="text-xs text-[#6B7280] mt-1">{editing.statement} ({editing.id})</p>
            <input
              className="w-full mt-3 border border-[#F3E8C0] rounded-lg px-3 py-2 text-sm"
              type="number" step="any" value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
            />
            <div className="flex gap-2 mt-3">
              <button className="btn-gold text-xs px-3 py-1.5 flex-1" onClick={() => void saveEdit()}>Save value</button>
              <select
                className="text-xs border border-[#F3E8C0] rounded-lg px-2 py-1.5 bg-white"
                value={editing.status}
                onChange={(e) => { void saveEdit(e.target.value); }}
              >
                <option value="verified">verified</option>
                <option value="unverified">unverified</option>
                <option value="challenged">challenged</option>
              </select>
              <button className="btn-outline text-xs px-3 py-1.5" onClick={() => setEditing(null)}>Cancel</button>
            </div>
            <p className="text-[10px] text-[#6B7280] mt-2">
              Saving recomputes the model in Python and creates a TimelineEvent with cause.
            </p>
          </div>
        </div>
      )}

    </div>
  );

  async function saveEditFor(a: Assumption, status: string) {
    try {
      await api.editAssumption(did, a.id, { status });
      onRefresh();
    } catch (e) {
      onError(String((e as Error).message));
    }
  }
}
