import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../api';
import type { CompareResult, DecisionState } from '../types';

interface Props {
  state: DecisionState;
  did: string;
  onError: (msg: string | null) => void;
}

export default function ModelCompare({ state, did, onError }: Props) {
  const [result, setResult] = useState<CompareResult | null>(null);
  const [running, setRunning] = useState(false);

  const run = async () => {
    const ev = state.evidence[0];
    if (!ev) { onError('Upload or create evidence first (need a document to extract).'); return; }
    setRunning(true);
    try {
      setResult(await api.compareRun(did, ev.id));
    } catch (e) {
      onError(String((e as Error).message));
    } finally {
      setRunning(false);
    }
  };

  const chartData = (result?.results ?? [])
    .filter((r) => !r.error)
    .map((r) => ({
      name: `${r.label}\n${r.model.split('/').pop()}`.slice(0, 22),
      'Response (ms)': r.response_time_ms,
      'Accuracy %': r.accuracy_pct,
    }));

  return (
    <div className="card p-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h2 className="font-bold text-[#B8860B]">MODEL PERFORMANCE COMPARE</h2>
          <p className="text-[11px] text-[#6B7280]">
            Same extraction prompt + document across configured providers, in parallel (asyncio.gather).
          </p>
        </div>
        <button className="btn-gold text-xs px-3 py-1.5" disabled={running} onClick={() => void run()}>
          {running ? (
            <span className="inline-flex items-center gap-2">
              <span className="inline-block w-3 h-3 rounded-full animate-spin"
                    style={{ border: '2px solid #fff', borderTopColor: 'transparent' }} />
              Comparing…
            </span>
          ) : '📊 Run Compare'}
        </button>
      </div>

      {result && (
        <>
          <div className="overflow-x-auto mt-3 scroll-gold">
            <table className="w-full text-xs" style={{ borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: '#FFFEF9', color: '#B8860B' }}>
                  {['Model', 'Response Time', 'Claims', 'Assumptions', 'Cost $', 'Accuracy %'].map((h) => (
                    <th key={h} className="text-left py-2 px-2 font-semibold" style={{ borderBottom: '1px solid #F3E8C0' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result.results.map((r) => (
                  <tr key={r.provider} style={{ borderBottom: '1px solid #F3E8C0' }}>
                    <td className="py-2 px-2">
                      <span className="font-semibold">{r.label}</span>
                      <span className="text-[#6B7280] text-[10px] block font-mono">{r.model}</span>
                    </td>
                    <td className="px-2 font-mono">
                      {r.error ? <span className="text-[#DC2626]">{r.error}</span> : `${r.response_time_ms} ms`}
                      {result.winner_fastest && r.provider === result.results.find((x) => x.model === result.winner_fastest!.model)?.provider && (
                        <span className="chip chip-green ml-1">Fastest</span>
                      )}
                    </td>
                    <td className="px-2">{r.claims_extracted}</td>
                    <td className="px-2">{r.assumptions_generated}</td>
                    <td className="px-2 font-mono">{r.cost_usd.toFixed(4)}</td>
                    <td className="px-2">
                      {r.accuracy_pct}%
                      {result.winner_accurate?.model === r.model && <span className="chip chip-green ml-1">Most accurate</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={{ width: '100%', height: 200, marginTop: 16 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 4, right: 8, left: -12, bottom: 4 }}>
                <CartesianGrid stroke="#F3E8C0" strokeDasharray="3 3" />
                <XAxis dataKey="name" tick={{ fontSize: 9, fill: '#6B7280' }} />
                <YAxis tick={{ fontSize: 9, fill: '#6B7280' }} stroke="#F3E8C0" />
                <Tooltip contentStyle={{ fontSize: 11, border: '1px solid #F3E8C0', borderRadius: 8 }} />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <Bar dataKey="Response (ms)" fill="#B8860B" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Accuracy %" fill="#059669" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-[10px] text-[#6B7280] mt-1">{result.note}</p>
        </>
      )}
    </div>
  );
}
