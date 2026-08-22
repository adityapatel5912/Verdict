import { useEffect, useState } from 'react';
import { Area, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import QRCode from 'qrcode';
import { api } from '../api';
import type { SharedAudit } from '../types';

/** Public read-only audit view for /share/{token}. Hash verification green/red. */
export default function SharedAuditView({ token }: { token: string }) {
  const [audit, setAudit] = useState<SharedAudit | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [qr, setQr] = useState('');

  useEffect(() => {
    api.shareView(token)
      .then((a) => {
        setAudit(a);
        return QRCode.toDataURL(`VERDICT-AUDIT:${token}:${a.hash_short}`,
          { width: 200, margin: 1, color: { dark: '#B8860B', light: '#FFFFFF' } });
      })
      .then(setQr)
      .catch((e) => setError(String((e as Error).message)));
  }, [token]);

  if (error) {
    return (
      <div className="min-h-full flex items-center justify-center" style={{ background: '#FFFEF9' }}>
        <div className="card p-8 text-center">
          <p className="text-lg font-bold text-[#DC2626]">Audit unavailable</p>
          <p className="text-sm text-[#6B7280] mt-1">{error}</p>
          <a href="/" className="btn-gold inline-block text-sm px-4 py-2 mt-4 no-underline">Open VERDICT</a>
        </div>
      </div>
    );
  }
  if (!audit) {
    return <div className="min-h-full flex items-center justify-center text-[#B8860B] font-semibold"
                 style={{ background: '#FFFEF9' }}>Verifying audit…</div>;
  }

  const d = audit.decision;
  const r = d.robustness;
  const data = d.timeline.map((e, i) => ({
    name: `#${i + 1}`, r: e.to_robustness, delta: e.to_robustness - e.from_robustness, cause: e.cause,
  }));

  return (
    <div className="min-h-full pb-10" style={{ background: '#FFFEF9' }}>
      {/* top bar */}
      <header className="flex items-center justify-between px-6 py-3 bg-white" style={{ borderBottom: '1px solid #F3E8C0' }}>
        <div className="flex items-center gap-2">
          <img src="/verdict_logo_gold.png" alt="VERDICT" style={{ width: 40, height: 40 }} />
          <span className="text-xl font-bold" style={{ color: '#B8860B' }}>VERDICT</span>
          <span className="chip">Verified Audit</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold px-3 py-1 rounded-md" style={{ background: '#F3E8C0', color: '#B8860B' }}>
            Verified by VERDICT
          </span>
          <span className="font-mono text-xs text-[#6B7280]">{audit.hash_short}</span>
          {qr && <img src={qr} alt="QR" width={40} height={40} />}
        </div>
      </header>

      <div className="max-w-[900px] mx-auto px-6 mt-6 flex flex-col gap-5">
        <div>
          <h1 className="text-2xl font-bold text-[#1A1A1A]">{d.question}</h1>
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            <span className="chip">Robustness {r.robustness}/100</span>
            <span className="chip">Coverage {r.evidence_coverage.verified}/{r.evidence_coverage.total}</span>
            <span className={`text-xs font-bold px-2 py-1 rounded ${
              d.calc.decision === 'YES' ? 'bg-[#D1FAE5] text-[#065F46]' : 'bg-[#FECACA] text-[#991B1B]'}`}>
              DECISION {d.calc.decision}
            </span>
            <span className="chip">🐍 Calculated in Python, reproducible</span>
            <span className="text-[11px] text-[#6B7280]">{audit.view_count} views</span>
          </div>
        </div>

        {/* hash verification */}
        <div className="rounded-xl p-4 flex items-center gap-3"
             style={audit.verified
               ? { background: '#D1FAE5', border: '1px solid #059669' }
               : { background: '#FECACA', border: '1px solid #DC2626' }}>
          <span className="text-2xl">{audit.verified ? '✅' : '⛔'}</span>
          <div>
            <p className="font-bold" style={{ color: audit.verified ? '#065F46' : '#991B1B' }}>
              {audit.verified ? 'Hash verified — audit matches original' : 'Tampered — hash mismatch'}
            </p>
            <p className="font-mono text-[10px] break-all text-[#1A1A1A]">{audit.hash}</p>
          </div>
        </div>

        {/* read-only timeline */}
        <section className="card p-4">
          <h2 className="font-bold text-[#B8860B] mb-2">CONFIDENCE TIMELINE (read-only)</h2>
          <div style={{ width: '100%', height: 300 }}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} margin={{ top: 8, right: 16, left: -14, bottom: 4 }}>
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#6B7280' }} stroke="#F3E8C0" />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#6B7280' }} stroke="#F3E8C0" />
                <Tooltip
                  content={({ active, payload }) => {
                    const p = payload?.[0]?.payload as (typeof data)[number] | undefined;
                    if (!active || !p) return null;
                    return (
                      <div className="bg-white border border-[#F3E8C0] rounded-lg shadow p-2 max-w-[260px] text-[11px]">
                        <p>{p.cause}</p>
                        <b className={p.delta < 0 ? 'text-[#DC2626]' : 'text-[#059669]'}>{p.r} ({p.delta > 0 ? '+' : ''}{p.delta})</b>
                      </div>
                    );
                  }}
                />
                <Area type="monotone" dataKey="r" stroke="none" fill="#FEF3C7" />
                <Line type="monotone" dataKey="r" stroke="#B8860B" strokeWidth={3}
                      dot={{ r: 3, fill: '#B8860B' }} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* assumptions read-only */}
        <section className="card p-4">
          <h2 className="font-bold text-[#B8860B] mb-2">ASSUMPTION REGISTRY (read-only)</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {d.assumptions.map((a) => (
              <div key={a.id} className="border border-[#F3E8C0] rounded-lg p-2 text-xs flex items-center justify-between gap-2">
                <span>{a.statement}</span>
                <span className="flex gap-1 items-center shrink-0">
                  <span className="chip">{a.value}</span>
                  <span className={`chip ${a.status === 'verified' ? 'chip-green' : a.status === 'challenged' ? 'chip-red' : 'chip-amber'}`}>
                    {a.status}
                  </span>
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* model read-only */}
        <section className="card p-4">
          <h2 className="font-bold text-[#B8860B] mb-1">DECISION MODEL (read-only)</h2>
          <div className="bg-[#FFFEF9] border border-[#F3E8C0] rounded-lg p-3 font-mono text-[11px] leading-relaxed">
            saving = annual_kwh × (1 − dust) × rate − maintenance<br />
            payback = install_cost / saving · npv = −cost + Σ saving/(1+r)^t<br />
            <span className="text-[#B8860B] font-semibold">
              = {d.inputs.annual_kwh.toLocaleString()} × (1−{d.inputs.dust_loss}) × {d.inputs.rate} − {d.inputs.maintenance}
              → ${d.calc.annual_saving.toLocaleString()}/y · payback {d.calc.payback_years}y · NPV ${d.calc.npv.toLocaleString()} · {d.calc.decision}
            </span>
          </div>
          {d.what_would_change_mind.binding && (
            <p className="text-xs mt-2">
              Flips if <b className="text-[#B8860B]">{d.what_would_change_mind.binding.flips_if}</b> (Python binary search)
            </p>
          )}
        </section>

        <footer className="text-center text-xs text-[#6B7280]">
          Generated by VERDICT Nano — Don't just make a decision. See if it survives reality. ·{' '}
          <a href="/" className="text-[#B8860B] font-semibold hover:underline">Open the lab</a>
        </footer>
      </div>
    </div>
  );
}
