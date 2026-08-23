import type { Assumption, Claim, DecisionState } from '../types';

interface Props {
  claim: Claim | null;
  assumption: Assumption | null;
  state: DecisionState | null;
  onClose: () => void;
}

/** Provenance modal — shows a claim (with page ref) or an assumption (with its source claim). */
export default function ClaimModal({ claim, assumption, state, onClose }: Props) {
  if (!claim && !assumption) return null;
  const c = claim ?? (assumption?.source_claim_id
    ? state?.claims.find((x) => x.id === assumption.source_claim_id) ?? null
    : null);
  const a = assumption;
  const evidence = c ? state?.evidence.find((e) => e.id === c.evidence_id) : null;
  const others = a ? (state?.assumptions.filter((x) => x.id === a.id) ?? []) : [];

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-2 sm:p-4" onClick={onClose}>
      <div
        className="bg-white p-4 sm:p-5 max-w-lg w-full max-h-[92vh] overflow-y-auto"
        style={{ border: '1px solid #F3E8C0', borderRadius: 12, boxShadow: '0 8px 24px rgba(184,134,11,0.15)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-[#B8860B]">PROVENANCE</h3>
          <button className="text-[#6B7280] hover:text-[#1A1A1A]" onClick={onClose}>✕</button>
        </div>

        {a && (
          <div className="mt-3 border border-[#F3E8C0] rounded-lg p-3 bg-[#FFFEF9]">
            <p className="text-xs font-semibold">Assumption {a.id}</p>
            <p className="text-sm mt-0.5">{a.statement}</p>
            <div className="flex gap-1.5 mt-1.5 flex-wrap items-center">
              <span className="chip">value: {a.value ?? '—'}</span>
              <span className={`chip ${a.status === 'verified' ? 'chip-green' : a.status === 'challenged' ? 'chip-red' : 'chip-amber'}`}>
                {a.status}
              </span>
              {a.variable && <span className="chip">variable: {a.variable}</span>}
            </div>
            {a.note && <p className="text-[11px] text-[#6B7280] mt-1.5">{a.note}</p>}
            {others.length > 0 && (
              <p className="text-[11px] text-[#6B7280] mt-1">
                Editing or reality-checking this assumption recomputes the Python model and logs a TimelineEvent.
              </p>
            )}
          </div>
        )}

        {c ? (
          <div className="mt-3 border border-[#F3E8C0] rounded-lg p-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="chip">{c.evidence_filename ?? c.evidence_id}</span>
              {c.page !== null && <span className="chip">page {c.page}</span>}
              {c.sheet && <span className="chip">sheet: {c.sheet}</span>}
              <span className="chip">method: {c.method}</span>
              <span className="chip">confidence {c.confidence}</span>
            </div>
            <p className="text-sm mt-2 leading-relaxed text-[#1A1A1A]">{c.text}</p>
            {c.numbers?.length > 0 && (
              <div className="flex gap-1.5 mt-2 flex-wrap">
                {c.numbers.map((n, i) => (
                  <span key={i} className="chip">{n.value.toLocaleString()} {n.unit}</span>
                ))}
              </div>
            )}
            {evidence && (
              <a href={`/api/decisions/${evidence.id && c.evidence_id ? state?.decision_id : ''}/download/${c.evidence_id}`}
                 download className="inline-block mt-2 text-xs font-semibold text-[#B8860B] hover:underline">
                ⬇ download {evidence.filename}
              </a>
            )}
          </div>
        ) : (
          <p className="text-xs text-[#DC2626] mt-3">No source claim — evidence gap. This assumption is unverified.</p>
        )}
      </div>
    </div>
  );
}
