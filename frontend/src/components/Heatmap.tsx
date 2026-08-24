import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import type { DecisionState, HeatmapCell, HeatmapResult } from '../types';


interface Props {
  state: DecisionState;
  did: string;
  pageConfig?: import('../types').PageConfig | null;
  onRunScenario: (variable: string, value: number) => Promise<void>;
  onError: (msg: string | null) => void;
}

const VARS: { id: string; label: string; range: [number, number] }[] = [
  { id: 'install_cost', label: 'Initial Capex / Cost', range: [10000, 80000] },
  { id: 'rate', label: 'Unit Rate / Value', range: [0.05, 0.30] },
  { id: 'dust_loss', label: 'Risk / Loss %', range: [0, 0.4] },
  { id: 'maintenance', label: 'Operating Overhead', range: [0, 5000] },
];

const CELL = 24;

function yesColor(payback: number | null): string {
  // darker green = lower payback (2y -> #065F46, 7.5y -> #6EE7B7)
  const t = Math.max(0, Math.min(1, ((payback ?? 8) - 2) / 5.5));
  const mix = (a: number[], b: number[], f: number) =>
    `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * f)).join(',')})`;
  return mix([6, 95, 70], [110, 231, 183], t);
}

function noColor(npv: number): string {
  // darker red = more negative NPV (-10k -> #FECACA, -50k -> #7F1D1D)
  const t = Math.max(0, Math.min(1, (-npv - 10000) / 40000));
  const mix = (a: number[], b: number[], f: number) =>
    `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * f)).join(',')})`;
  return mix([254, 202, 202], [127, 29, 29], t);
}

export default function Heatmap({ did, pageConfig, onRunScenario, onError }: Props) {
  const [xVar, setXVar] = useState(pageConfig?.heatmap_axes?.x || 'install_cost');
  const [yVar, setYVar] = useState(pageConfig?.heatmap_axes?.y || 'rate');
  const [result, setResult] = useState<HeatmapResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [hover, setHover] = useState<{ cell: HeatmapCell; px: number; py: number } | null>(null);
  const [clicked, setClicked] = useState<HeatmapCell | null>(null);

  useEffect(() => {
    if (pageConfig?.heatmap_axes) {
      setXVar(pageConfig.heatmap_axes.x);
      setYVar(pageConfig.heatmap_axes.y);
    }
  }, [pageConfig]);

  const run = async () => {
    setBusy(true);
    try {
      const xr = VARS.find((v) => v.id === xVar)!.range;
      const yr = VARS.find((v) => v.id === yVar)!.range;
      setResult(await api.heatmapCalculate(did, {
        x_var: xVar, x_range: [xr[0], xr[1], 20],
        y_var: yVar, y_range: [yr[0], yr[1], 20],
      }));
    } catch (e) {
      onError(String((e as Error).message));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => { void run(); }, [did]); // eslint-disable-line

  // find current marker cell
  const currentCell = useMemo(() => {
    if (!result) return null;
    return result.cells.find((c) => c.xi === Math.round(((result.current.x ?? 0) - result.cells[0].x) /
      ((result.cells[result.xn - 1].x - result.cells[0].x) / (result.xn - 1))) &&
      c.yi === Math.round(((result.current.y ?? 0) - result.cells[0].y) /
        ((result.cells[0 + result.xn * (result.yn - 1)].y - result.cells[0].y) / (result.yn - 1)))) ?? null;
  }, [result]);

  const fmt = (v: number) => (xVar === 'install_cost' || xVar === 'maintenance' ? `$${Math.round(v / 100) / 10}k` : v.toFixed(2));
  const fmtY = (v: number) => (yVar === 'install_cost' || yVar === 'maintenance' ? `$${Math.round(v / 100) / 10}k` : v.toFixed(3));

  return (
    <div className="card p-4 min-h-[460px]">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h2 className="font-bold text-[#B8860B]">SENSITIVITY HEATMAP (400 Scenarios)</h2>
          <p className="text-[11px] text-[#6B7280]">Where does YES flip to NO? 400 deterministic model runs across key axes.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <label className="text-[11px] flex items-center gap-1 font-medium">
            X-Axis:
            <select className="border border-[#F3E8C0] rounded-lg px-2 py-1 bg-white font-normal"
                    value={xVar} onChange={(e) => setXVar(e.target.value)}>
              {VARS.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
            </select>
          </label>
          <label className="text-[11px] flex items-center gap-1 font-medium">
            Y-Axis:
            <select className="border border-[#F3E8C0] rounded-lg px-2 py-1 bg-white font-normal"
                    value={yVar} onChange={(e) => setYVar(e.target.value)}>
              {VARS.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
            </select>
          </label>
          <button className="btn-gold text-[11px] px-3 py-1.5 font-bold" disabled={busy} onClick={() => void run()}>
            {busy ? 'Computing 400 runs…' : 'Recalculate Heatmap'}
          </button>
        </div>
      </div>

      {result && (
        <div className="flex gap-4 mt-4 flex-wrap">
          <div className="overflow-x-auto scroll-gold pb-2 max-w-full">
            <div className="relative" style={{ width: result.xn * CELL, height: result.yn * CELL, minWidth: result.xn * CELL }}>
              {result.cells.map((c) => {
                const isCurrent = currentCell?.xi === c.xi && currentCell?.yi === c.yi;
                return (
                  <div
                    key={`${c.xi}-${c.yi}`}
                    onMouseEnter={(e) => setHover({ cell: c, px: e.clientX, py: e.clientY })}
                    onMouseLeave={() => setHover(null)}
                    onClick={() => setClicked(c)}
                    style={{
                      position: 'absolute',
                      left: c.xi * CELL, top: (result.yn - 1 - c.yi) * CELL,
                      width: CELL, height: CELL,
                      background: c.decision === 'YES' ? yesColor(c.payback) : noColor(c.npv),
                      border: '1px solid #F3E8C0',
                      cursor: 'pointer',
                      ...(isCurrent
                        ? { border: '3px solid #FFD700', boxShadow: '0 0 8px rgba(255,215,0,0.5)', zIndex: 2 }
                        : {}),
                    }}
                    title={`${fmt(c.x)} / ${fmtY(c.y)}: ${c.decision}`}
                  />
                );
              })}
              {/* threshold gold dashed — boundary cells between YES/NO per row */}
              {result.threshold.map((t) => (
                <div
                  key={`t-${t.yi}`}
                  style={{
                    position: 'absolute',
                    left: 0, right: 0,
                    top: (result.yn - 1 - t.yi) * CELL + CELL / 2,
                    borderTop: '2px dashed #B8860B',
                    width: ((t.xi ?? result.xn - 1) + 1) * CELL,
                    pointerEvents: 'none',
                  }}
                />
              ))}
            </div>
          </div>

          {/* axes labels + legend */}
          <div className="flex flex-col gap-2 text-[10px] text-[#6B7280] max-w-[220px]">
            <p><b style={{ color: '#B8860B' }}>X:</b> {VARS.find((v) => v.id === xVar)?.label} {fmt(result.cells[0].x)} → {fmt(result.cells[result.xn - 1].x)}</p>
            <p><b style={{ color: '#B8860B' }}>Y:</b> {VARS.find((v) => v.id === yVar)?.label} {fmtY(result.cells[0].y)} → {fmtY(result.cells[0 + result.xn * (result.yn - 1)].y)} (top → bottom)</p>
            <div className="flex items-center gap-2"><span className="w-3 h-3 inline-block" style={{ background: '#059669' }} /> YES (payback &lt; 8y)</div>
            <div className="flex items-center gap-2"><span className="w-3 h-3 inline-block" style={{ background: '#FECACA' }} /> NO (NPV ≤ 0 or payback ≥ 8y)</div>
            <div className="flex items-center gap-2"><span className="w-4 inline-block" style={{ borderTop: '2px dashed #B8860B' }} /> Threshold (YES↔NO boundary)</div>
            <div className="flex items-center gap-2"><span className="w-3 h-3 inline-block" style={{ border: '2px solid #FFD700' }} /> Current inputs</div>
            <p className="mt-1">Click a cell to run that scenario (updates model + timeline). {result.cached ? '(cached)' : ''}</p>
          </div>
        </div>
      )}

      {/* hover tooltip */}
      {hover && (
        <div
          className="fixed z-50 pointer-events-none text-[11px] p-2 rounded-md"
          style={{ left: hover.px + 12, top: hover.py - 10, background: '#FFFEF9', border: '1px solid #F3E8C0' }}
        >
          <p className="font-semibold" style={{ color: '#B8860B' }}>
            {xVar} {fmt(hover.cell.x)} · {yVar} {fmtY(hover.cell.y)}
          </p>
          <p>Payback {hover.cell.payback !== null ? `${hover.cell.payback.toFixed(1)}y` : '∞'} · NPV ${hover.cell.npv.toLocaleString()}</p>
          <p className="font-bold" style={{ color: hover.cell.decision === 'YES' ? '#059669' : '#DC2626' }}>
            {hover.cell.decision} — click to run
          </p>
        </div>
      )}

      {/* click modal */}
      {clicked && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={() => setClicked(null)}>
          <div className="card p-5 max-w-sm w-full mx-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-[#B8860B]">Run this scenario?</h3>
            <p className="text-sm mt-2">
              {xVar} = <b>{fmt(clicked.x)}</b> · {yVar} = <b>{fmtY(clicked.y)}</b>
            </p>
            <p className="text-xs text-[#6B7280] mt-1">
              Python preview: payback {clicked.payback !== null ? clicked.payback.toFixed(1) : '∞'}y ·
              NPV ${clicked.npv.toLocaleString()} · decision {clicked.decision}
            </p>
            <span className="chip mt-2 inline-block">🐍 Calculated in Python, reproducible</span>
            <div className="flex gap-2 mt-4">
              <button
                className="btn-gold text-xs px-3 py-1.5 flex-1"
                onClick={async () => {
                  await onRunScenario(xVar, clicked.x);
                  await onRunScenario(yVar, clicked.y);
                  setClicked(null);
                }}
              >
                Run scenario → Timeline
              </button>
              <button className="btn-outline text-xs px-3 py-1.5" onClick={() => setClicked(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
