import { useEffect, useRef, useState } from 'react';
import { Area, ComposedChart, Line, ResponsiveContainer } from 'recharts';
import { api } from '../api';
import type { Assumption, Claim, RCPreview, TimelineEvent } from '../types';

interface Props {
  decisionId: string;
  assumption: Assumption | null;
  claims: Claim[];
  timeline: TimelineEvent[];
  presetValue?: number | null;
  presetNote?: string;
  onClose: () => void;
  onApplied: () => void;
  onError: (msg: string | null) => void;
}

const PRESETS: { label: string; note: string; value: number | null }[] = [
  { label: 'Maintenance_Log.csv reality: $1,140/y', note: 'Maintenance_Log.csv Rs 95,000/y 2024', value: 1140 },
  { label: 'Bill rate reality: $0.096/kWh', note: 'School_Energy_Bills.pdf tariff Rs 8.0/kWh', value: 0.096 },
  { label: 'Dust reality Balasar: 18%', note: 'Balasar climate soiling 15-20%', value: 0.18 },
];

export default function RealityCheckDiff({ decisionId, assumption, claims, timeline, presetValue, presetNote, onClose, onApplied, onError }: Props) {
  const [newValue, setNewValue] = useState('');
  const [note, setNote] = useState('');
  const [preview, setPreview] = useState<RCPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const debounce = useRef<number | null>(null);

  useEffect(() => {
    if (assumption) {
      setNewValue(presetValue != null ? String(presetValue) : String(assumption.value ?? ''));
      setNote(presetNote ?? '');
    }
  }, [assumption, presetValue, presetNote]);

  // live Python preview (debounced)
  useEffect(() => {
    if (!assumption || newValue === '') { setPreview(null); return; }
    if (debounce.current) window.clearTimeout(debounce.current);
    debounce.current = window.setTimeout(async () => {
      const v = parseFloat(newValue);
      if (Number.isNaN(v)) { setPreview(null); return; }
      setLoading(true);
      try {
        setPreview(await api.rcPreview(decisionId, assumption.id, v, note));
      } catch (e) {
        onError(String((e as Error).message));
      } finally {
        setLoading(false);
      }
    }, 350);
    return () => { if (debounce.current) window.clearTimeout(debounce.current); };
  }, [assumption, newValue, note, decisionId, onError]);

  const apply = async () => {
    if (!assumption) return;
    const v = parseFloat(newValue);
    if (Number.isNaN(v)) return;
    setApplying(true);
    try {
      await api.rcApply(decisionId, assumption.id, v, note || 'reality check via diff modal',
        claims.find((c) => /maintenance|95000|95,000|1140|8\.0|0\.096/i.test(c.text))?.id);
      onApplied();
      onClose();
    } catch (e) {
      onError(String((e as Error).message));
    } finally {
      setApplying(false);
    }
  };

  if (!assumption) return null;
  const srcClaim = preview?.source_claim;
  const realClaim = claims.find((c) => /maintenance|95000|95,000/i.test(c.text)) ?? null;
  const fmtPayback = (p: number | null) => (p !== null ? `${p.toFixed(1)}y` : '∞');
const unitOf = (v: string | null) =>
  v === 'rate' ? '/kWh' : v === 'maintenance' ? '/y' : v === 'dust_loss' || v === 'escalation' || v === 'net_metering' ? '' : '';

  const miniData = [
    ...(timeline.slice(-5).map((e) => ({ r: e.to_robustness, drop: false }))),
    ...(preview ? [{ r: preview.new.robustness, drop: preview.robustness_drop > 0 }] : []),
  ];

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-2 sm:p-4" onClick={onClose}>
      <div
        className="bg-white p-4 sm:p-5 w-full max-h-[92vh] overflow-y-auto"
        style={{ maxWidth: 700, border: '1px solid #F3E8C0', borderRadius: 12, boxShadow: '0 8px 24px rgba(184,134,11,0.15)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg sm:text-xl font-semibold" style={{ color: '#B8860B' }}>Reality Check: What Changed?</h3>
          <button className="text-[#B8860B] hover:text-[#1A1A1A] text-lg" onClick={onClose}>✕</button>
        </div>
        <p className="text-xs text-[#6B7280] mt-0.5">
          {assumption.statement} — {assumption.id} · impact computed by Python <b>calculate_solar()</b>, not LLM
        </p>

        {/* presets */}
        <div className="flex flex-wrap gap-1.5 mt-3">
          {PRESETS.map((p) => (
            <button key={p.label} className="chip hover:brightness-95"
                    onClick={() => { if (p.value !== null && assumption.variable === 'maintenance') { setNewValue('1140'); setNote(p.note); }
                                      else if (assumption.variable === 'rate') { setNewValue('0.096'); setNote(p.note); }
                                      else if (assumption.variable === 'dust_loss') { setNewValue('0.18'); setNote(p.note); } }}>
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 mt-4">
          {/* OLD */}
          <div>
            <p className="text-sm font-semibold text-center py-1.5" style={{ background: '#FEF3C7', color: '#D97706', borderRadius: 6 }}>
              OLD — brochure assumption
            </p>
            <p className="text-2xl font-bold text-center mt-2" style={{ color: '#D97706' }}>
              {assumption.value}{unitOf(assumption.variable)}
            </p>
            <div className="flex flex-col gap-1.5 mt-2 items-center">
              {srcClaim ? (
                <span className="chip">src: {srcClaim.id.slice(0, 14)} {srcClaim.page ? `p.${srcClaim.page}` : ''}</span>
              ) : (
                <span className="chip chip-amber">no source — unverified</span>
              )}
              <span className="chip chip-amber">{assumption.status.toUpperCase()}</span>
            </div>
          </div>
          {/* NEW */}
          <div>
            <p className="text-sm font-semibold text-center py-1.5" style={{ background: '#FECACA', color: '#DC2626', borderRadius: 6 }}>
              NEW — observed reality
            </p>
            <input
              className="w-full text-center text-2xl font-bold mt-1 border rounded-lg py-1"
              style={{ color: '#DC2626', borderColor: '#FECACA' }}
              type="number" step="any" value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
            />
            <input
              className="w-full text-[11px] border rounded-lg px-2 py-1.5 mt-1.5 bg-[#FFFEF9]"
              style={{ borderColor: '#FECACA' }}
              placeholder="source note (file + observation)"
              value={note} onChange={(e) => setNote(e.target.value)}
            />
            <div className="flex flex-col gap-1.5 mt-1.5 items-center">
              {realClaim && <span className="chip">{realClaim.evidence_filename} {realClaim.page ? `p.${realClaim.page}` : ''}</span>}
              <span className="chip chip-red">CHALLENGED</span>
            </div>
          </div>
        </div>

        {/* Impact preview */}
        {preview && (
          <div className="mt-4 p-4" style={{ background: '#FFFEF9', border: '1px solid #F3E8C0', borderRadius: 8 }}>
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold" style={{ color: '#B8860B' }}>Impact:</p>
              <span className="chip">{loading ? 'computing…' : 'Python calculate_solar()'}</span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-2">
              <ImpactStat label="Payback" oldV={fmtPayback(preview.old.payback)} newV={fmtPayback(preview.new.payback)} />
              <ImpactStat label="NPV" oldV={`$${(preview.old.npv / 1000).toFixed(0)}k`} newV={`$${(preview.new.npv / 1000).toFixed(0)}k`} />
              <ImpactStat label="Decision" oldV={preview.old.decision} newV={preview.new.decision}
                          flip={preview.flips_decision} />
              <div className="text-center">
                <p className="text-[10px] font-semibold text-[#6B7280] uppercase">Robustness</p>
                <p className="text-base font-bold">
                  {preview.old.robustness} <span className="text-[#6B7280]">→</span>{' '}
                  <span style={{ color: preview.robustness_drop > 0 ? '#DC2626' : '#059669' }}>
                    {preview.new.robustness}
                  </span>{' '}
                  {preview.robustness_drop > 0 && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#FECACA] text-[#991B1B] font-bold">
                      RED DROP −{preview.robustness_drop}
                    </span>
                  )}
                </p>
              </div>
            </div>

            {/* mini timeline preview */}
            <div style={{ height: 80, marginTop: 12 }}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={miniData} margin={{ top: 6, right: 8, left: 8, bottom: 0 }}>
                  <Area type="monotone" dataKey="r" stroke="none" fill="#FEF3C7" isAnimationActive={false} />
                  <Line type="monotone" dataKey="r" stroke="#B8860B" strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <p className="text-[10px] text-[#6B7280] text-center">
              Timeline preview — the new event {preview.timeline_preview.from} → {preview.timeline_preview.to}{' '}
              {preview.robustness_drop > 0 ? 'drops red' : 'rises green'} on confirm
            </p>
          </div>
        )}

        <div className="flex gap-2 mt-4 justify-end">
          <button className="btn-outline text-sm px-4 py-2" onClick={onClose}>Cancel</button>
          <button className="btn-gold text-sm px-4 py-2" disabled={applying || !preview} onClick={() => void apply()}>
            {applying ? 'Applying…' : 'Confirm — Apply Reality Check'}
          </button>
        </div>
      </div>
    </div>
  );
}

function ImpactStat({ label, oldV, newV, flip }: { label: string; oldV: string; newV: string; flip?: boolean }) {
  const changed = oldV !== newV;
  const bad = changed && (label === 'Payback' ? parseFloat(newV) > parseFloat(oldV) : label === 'NPV' ? parseFloat(newV.replace(/[$k]/g, '')) < parseFloat(oldV.replace(/[$k]/g, '')) : false);
  return (
    <div className="text-center" style={flip ? { background: '#FECACA', borderRadius: 6, padding: 4 } : undefined}>
      <p className="text-[10px] font-semibold text-[#6B7280] uppercase">{label}</p>
      <p className={`text-base font-bold ${changed ? '' : 'text-[#6B7280]'}`}>
        <span className={label === 'Decision' && oldV === 'YES' ? 'text-[#059669]' : changed ? '' : ''}>{oldV}</span>
        <span className="text-[#6B7280] mx-1">→</span>
        <span style={{ color: label === 'Decision' ? (newV === 'YES' ? '#059669' : '#DC2626') : bad ? '#DC2626' : changed ? '#D97706' : undefined }}>
          {newV}
        </span>
      </p>
    </div>
  );
}
