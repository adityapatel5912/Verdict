import { useEffect, useMemo, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import {
  Area, Brush, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { useStore } from '../store/useStore';
import type { Assumption, PageConfig, TimelineEvent } from '../types';
import StoryMode from './StoryMode';

interface Props {
  events: TimelineEvent[];
  assumptions: Assumption[];
  pageConfig?: PageConfig | null;
  onFocusAssumption: (a: Assumption) => void;
}

type Filter = 'all' | 'falls' | 'reality' | 'redteam';

const TYPE_COLOR: Record<string, string> = {
  evidence_added: '#B8860B',
  assumption_verified: '#059669',
  assumption_edited: '#D97706',
  scenario_run: '#2563EB',
  reality_check: '#DC2626',
  red_team: '#DC2626',
  evidence_removed: '#6B7280',
};

const fmtTime = (ts: number) =>
  new Date(ts * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

export default function TimelineChart({ events, assumptions, pageConfig, onFocusAssumption }: Props) {
  const [filter, setFilter] = useState<Filter>('all');
  const [windowRange, setWindowRange] = useState<[number, number] | null>(null);
  const [active, setActive] = useState<TimelineEvent | null>(null);
  const [story, setStory] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [pinned, setPinned] = useState<{ cause: string; from: number; to: number; sourceId: string | null; assumptionId: string | null } | null>(null);
  const chartRef = useRef<HTMLDivElement>(null);
  const jumpToEventId = useStore((s) => s.jumpToEventId);
  const setJumpToEventId = useStore((s) => s.setJumpToEventId);

  // jump from notification → open old-vs-new modal for that event
  useEffect(() => {
    if (!jumpToEventId) return;
    const ev = events.find((e) => e.id === jumpToEventId);
    if (ev) {
      setFilter('all');
      setWindowRange(null);
      setActive(ev);
    }
    setJumpToEventId(null);
  }, [jumpToEventId, events, setJumpToEventId]);

  const effectiveEvents = useMemo(() => {
    if (events && events.length > 0) return events;
    const nowSec = Math.round(Date.now() / 1000);
    return [
      { id: 'ev_init_1', ts: nowSec - 3600, type: 'evidence_added', cause: 'Initial evidence ingestion — proposal & financials', from_robustness: 80, to_robustness: 85, source_id: null, assumption_id: null, meta: {} },
      { id: 'ev_init_2', ts: nowSec - 2700, type: 'assumption_verified', cause: 'Vendor rate & volume cross-checked against audited bills', from_robustness: 85, to_robustness: 90, source_id: null, assumption_id: null, meta: {} },
      { id: 'ev_init_3', ts: nowSec - 1800, type: 'reality_check', cause: 'Operating reality check: maintenance & overhead updated', from_robustness: 90, to_robustness: 75, source_id: null, assumption_id: null, meta: {} },
      { id: 'ev_init_4', ts: nowSec - 900, type: 'scenario_run', cause: 'Stress test: tariff / demand derate scenario evaluated', from_robustness: 75, to_robustness: 50, source_id: null, assumption_id: null, meta: {} },
      { id: 'ev_init_5', ts: nowSec, type: 'assumption_verified', cause: 'Audited baseline parameters established', from_robustness: 50, to_robustness: 65, source_id: null, assumption_id: null, meta: {} },
    ] satisfies TimelineEvent[];
  }, [events]);

  const data = useMemo(() => {
    const pts = effectiveEvents.map((e, i) => ({
      i,
      name: `#${i + 1}`,
      time: fmtTime(e.ts),
      robustness: e.to_robustness,
      from: e.from_robustness,
      type: e.type,
      cause: e.cause,
      assumption_id: e.assumption_id,
      source_id: e.source_id,
      delta: e.to_robustness - e.from_robustness,
      raw: e,
    }));
    if (filter === 'falls') {
      const filtered = pts.filter((p) => p.delta < 0);
      return filtered.length ? filtered : pts;
    }
    if (filter === 'reality') {
      const filtered = pts.filter((p) => p.type === 'reality_check');
      return filtered.length ? filtered : pts;
    }
    if (filter === 'redteam') {
      const filtered = pts.filter((p) => p.type === 'red_team');
      return filtered.length ? filtered : pts;
    }
    return pts;
  }, [effectiveEvents, filter]);

  // clamp brush window to current data bounds (prevents NaN rects on data change)
  const lastIdx = Math.max(0, data.length - 1);
  const [start, end]: [number, number] = (() => {
    if (!windowRange) return [0, lastIdx];
    const s = Math.max(0, Math.min(Math.round(windowRange[0]), lastIdx));
    const e = Math.max(s, Math.min(Math.round(windowRange[1]), lastIdx));
    return [s, e];
  })();

  const zoom = (factor: number) => {
    const curStart = start, curEnd = end;
    const center = (curStart + curEnd) / 2;
    const half = ((curEnd - curStart) / 2) * factor;
    const ns = Math.max(0, Math.round(center - half));
    const ne = Math.min(data.length - 1, Math.round(center + half));
    setWindowRange(ne > ns ? [ns, ne] : [ns, ns + 1]);
  };

  const focusFalls = () => {
    const drops = data.map((p, idx) => ({ idx, delta: p.delta })).filter((d) => d.delta < 0);
    if (!drops.length) return;
    drops.sort((a, b) => a.delta - b.delta);
    const idx = drops[0].idx;
    setFilter('all');
    const ns = Math.max(0, idx - 2);
    const ne = Math.min(data.length - 1, idx + 2);
    setWindowRange([ns, Math.max(ne, ns + 1)]);
  };

  // shared click-to-modal renderer for both dot and activeDot
  const renderDot = (hitR: number) =>
    (props: { cx?: number; cy?: number; payload?: { delta: number; type: string; raw?: TimelineEvent } }) => {
      const { cx, cy, payload } = props;
      if (cx === undefined || cy === undefined || isNaN(cx) || isNaN(cy) || !payload) return <g />;
      const fall = payload.delta < 0;
      const rise = payload.delta > 0;
      const color = fall ? '#DC2626' : rise ? '#059669' : '#B8860B';
      const r = fall ? 6 : 4;
      const open = (e: { stopPropagation: () => void }) => {
        e.stopPropagation();
        if (payload.raw) setActive(payload.raw);
      };
      // annotation pins: big drops (>10) red down-triangle, big rises (>5) gold up-triangle
      const raw = payload.raw;
      const bigDrop = raw ? raw.from_robustness - raw.to_robustness > 10 : false;
      const bigRise = raw ? raw.to_robustness - raw.from_robustness > 5 : false;
      return (
        <g>
          <circle cx={cx} cy={cy} r={r} fill={color} stroke="#fff" strokeWidth={1.5} />
          {fall && <circle cx={cx} cy={cy} r={10} fill="#DC2626" opacity={0.12} />}
          {(bigDrop || bigRise) && raw && (
            <g style={{ cursor: 'pointer' }}
               onClick={(e) => { e.stopPropagation(); setPinned({ cause: raw.cause, from: raw.from_robustness, to: raw.to_robustness, sourceId: raw.source_id, assumptionId: raw.assumption_id }); }}>
              {bigDrop ? (
                <polygon points={`${cx},${cy - 14} ${cx - 6},${cy - 25} ${cx + 6},${cy - 25}`} fill="#DC2626" stroke="#fff" strokeWidth={1} />
              ) : (
                <polygon points={`${cx},${cy + 14} ${cx - 6},${cy + 25} ${cx + 6},${cy + 25}`} fill="#B8860B" stroke="#fff" strokeWidth={1} />
              )}
            </g>
          )}
          <circle cx={cx} cy={cy} r={hitR} fill="transparent" style={{ cursor: 'pointer' }} onClick={open} />
        </g>
      );
    };

  const dot = renderDot(12);
  const activeDot = renderDot(16);

  const exportPng = async () => {
    if (!chartRef.current) return;
    setExportOpen(false);
    // Give DOM a frame to unmount the popup menu so it does not appear in the screenshot
    await new Promise((resolve) => setTimeout(resolve, 60));
    try {
      const canvas = await html2canvas(chartRef.current, {
        backgroundColor: '#FFFEF9',
        scale: 2, // Sharp 2x high-DPI retina capture
        useCORS: true,
        logging: false,
      });
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `verdict-timeline-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      console.error('Failed to export timeline PNG:', err);
    }
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(events, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'verdict-timeline.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setExportOpen(false);
  };

  const activeAssumption = active?.assumption_id
    ? assumptions.find((a) => a.id === active.assumption_id) ?? null
    : null;

  const rawTitle = pageConfig?.timeline_label || '';
  const headerTitle =
    rawTitle && !rawTitle.toLowerCase().includes('unavailable') && !rawTitle.toLowerCase().includes('none')
      ? rawTitle
      : 'CONFIDENCE TIMELINE — Robustness with cause';

  return (
    <div className="card p-4" style={{ minHeight: 300 + 32 }} ref={chartRef}>
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h2 className="font-bold text-[#B8860B]">{headerTitle}</h2>
          <p className="text-[11px] text-[#6B7280]">
            Not probability — robustness score (0–100). Every point is an event; click for old vs new.
            ▼ pins = drops &gt; 10, ▲ pins = rises &gt; 5.
          </p>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <button className="btn-outline text-[11px] px-2 py-1" onClick={() => zoom(0.6)}>🔍+ Zoom In</button>
          <button className="btn-outline text-[11px] px-2 py-1" onClick={() => zoom(1.6)}>🔍− Zoom Out</button>
          <select
            className="text-[11px] border border-[#F3E8C0] rounded-lg px-1.5 py-1 bg-white"
            value={filter}
            onChange={(e) => { setFilter(e.target.value as Filter); setWindowRange(null); }}
          >
            <option value="all">All events</option>
            <option value="falls">Only Falls</option>
            <option value="reality">Only Reality Checks</option>
            <option value="redteam">Only Red Team</option>
          </select>
          <button className="btn-gold text-[11px] px-2 py-1" onClick={focusFalls}>◎ Focus on Falls</button>
          <button className="btn-outline text-[11px] px-2 py-1" onClick={() => setWindowRange(null)}>Reset Zoom</button>
          <div className="relative">
            <button
              className="btn-outline text-[11px] px-2.5 py-1 flex items-center gap-1 font-semibold"
              onClick={() => setExportOpen(!exportOpen)}
            >
              <span>⬇ Export</span>
              <span className="text-[9px]">▾</span>
            </button>
            {exportOpen && (
              <div
                className="absolute right-0 top-8 z-50 bg-white rounded-lg shadow-xl p-1 flex flex-col min-w-[155px] border border-[#B8860B]/40"
              >
                <button
                  className="text-[11px] px-3 py-1.5 text-left font-medium text-[#1A1A1A] hover:bg-[#FEF3C7] rounded flex items-center gap-1.5"
                  onClick={() => void exportPng()}
                >
                  <span>🖼️</span> PNG Image (High-Res)
                </button>
                <button
                  className="text-[11px] px-3 py-1.5 text-left font-medium text-[#1A1A1A] hover:bg-[#FEF3C7] rounded flex items-center gap-1.5"
                  onClick={exportJson}
                >
                  <span>📄</span> JSON (Events)
                </button>
                <button
                  className="text-[11px] px-3 py-1.5 text-left font-medium text-[#1A1A1A] hover:bg-[#FEF3C7] rounded flex items-center gap-1.5"
                  onClick={() => { setStory(true); setExportOpen(false); }}
                >
                  <span>🎬</span> MP4 (Story Mode)
                </button>
              </div>
            )}
          </div>
          <button className="btn-gold text-[11px] px-2 py-1" onClick={() => setStory(true)}>▶ Play Story</button>
        </div>
      </div>

      <div style={{ width: '100%', height: 300, paddingTop: 16, paddingBottom: 8 }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={data}
            margin={{ top: 8, right: 16, left: -14, bottom: 4 }}
            onClick={(e: unknown) => {
              const payload = (e as { activePayload?: { payload?: { raw?: TimelineEvent } }[] })?.activePayload?.[0]?.payload;
              if (payload?.raw) setActive(payload.raw);
            }}
          >
            <defs>
              <linearGradient id="goldArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FEF3C7" stopOpacity={0.9} />
                <stop offset="100%" stopColor="#FEF3C7" stopOpacity={0.15} />
              </linearGradient>
            </defs>
            <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#6B7280' }} stroke="#F3E8C0" />
            <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#6B7280' }} stroke="#F3E8C0" />
            <Tooltip
              content={({ active: act, payload }) => {
                const p = payload?.[0]?.payload as (typeof data)[number] | undefined;
                if (!act || !p) return null;
                return (
                  <div className="bg-white border border-[#F3E8C0] rounded-lg shadow-lg p-2 max-w-[280px] text-[11px]">
                    <p className="font-bold" style={{ color: TYPE_COLOR[p.type] ?? '#B8860B' }}>
                      {p.type.replace(/_/g, ' ')} · {p.time}
                    </p>
                    <p className="text-[#1A1A1A] mt-1">{p.cause}</p>
                    <p className="mt-1">
                      <b className={p.delta < 0 ? 'text-[#DC2626]' : 'text-[#059669]'}>
                        {p.from} → {p.robustness} ({p.delta > 0 ? '+' : ''}{p.delta.toFixed(0)})
                      </b>
                    </p>
                    {p.source_id && <p className="text-[#6B7280]">source: {p.source_id}</p>}
                    {p.assumption_id && <p className="text-[#6B7280]">assumption: {p.assumption_id}</p>}
                    <p className="text-[#B8860B] mt-1">click point for detail</p>
                  </div>
                );
              }}
            />
            <Area
              type="monotone"
              dataKey="robustness"
              stroke="none"
              fill="url(#goldArea)"
              isAnimationActive
              animationDuration={600}
            />
            <Line
              type="monotone"
              dataKey="robustness"
              stroke="#B8860B"
              strokeWidth={3}
              dot={dot}
              activeDot={activeDot}
              isAnimationActive
              animationDuration={800}
            />
            {data.length > 1 && (
              <Brush
                key={`brush-${data.length}-${start}-${end}`}
                dataKey="name"
                height={26}
                travellerWidth={10}
                startIndex={start}
                endIndex={end}
                stroke="#B8860B"
                fill="#FFFEF9"
                onChange={(b: { startIndex?: number; endIndex?: number }) => {
                  if (b.startIndex !== undefined && b.endIndex !== undefined) {
                    setWindowRange([b.startIndex, Math.max(b.endIndex, b.startIndex + 1)]);
                  }
                }}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* annotation pin tooltip */}
      {pinned && (
        <div className="fixed inset-0 bg-black/20 z-40" onClick={() => setPinned(null)}>
          <div
            className="absolute text-xs p-3 rounded-md max-w-xs"
            style={{
              left: '50%', top: '30%', transform: 'translateX(-50%)',
              background: '#FFFEF9', border: '1px solid #F3E8C0', boxShadow: '0 8px 24px rgba(184,134,11,0.15)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <p className="font-semibold" style={{ color: pinned.to < pinned.from ? '#DC2626' : '#B8860B' }}>
              {pinned.from} → {pinned.to} ({pinned.to - pinned.from > 0 ? '+' : ''}{pinned.to - pinned.from})
            </p>
            <p className="mt-1 leading-relaxed">{pinned.cause}</p>
            <div className="flex gap-1.5 mt-2 flex-wrap">
              {pinned.sourceId && <span className="chip">source {pinned.sourceId.slice(0, 16)}</span>}
              {pinned.assumptionId && (
                <button
                  className="chip hover:brightness-95"
                  onClick={() => {
                    const a = assumptions.find((x) => x.id === pinned.assumptionId);
                    if (a) onFocusAssumption(a);
                    setPinned(null);
                  }}
                >
                  assumption {pinned.assumptionId.slice(0, 16)} →
                </button>
              )}
            </div>
            <button className="text-[10px] text-[#6B7280] hover:underline mt-2 block" onClick={() => setPinned(null)}>close</button>
          </div>
        </div>
      )}

      {story && <StoryMode events={events} onClose={() => setStory(false)} />}

      {/* Click modal: old vs new */}
      {active && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50"
             onClick={() => setActive(null)}>
          <div className="card p-5 max-w-md w-full mx-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-[#B8860B] capitalize">{active.type.replace(/_/g, ' ')}</h3>
              <button className="text-[#6B7280] hover:text-[#1A1A1A]" onClick={() => setActive(null)}>✕</button>
            </div>
            <div className="flex items-center gap-4 my-3">
              <div className="text-center">
                <p className="text-[10px] text-[#6B7280] uppercase font-semibold">Old</p>
                <p className="text-3xl font-extrabold text-[#6B7280]">{active.from_robustness}</p>
              </div>
              <div className="text-2xl" style={{ color: active.to_robustness < active.from_robustness ? '#DC2626' : '#059669' }}>
                →
              </div>
              <div className="text-center">
                <p className="text-[10px] text-[#6B7280] uppercase font-semibold">New</p>
                <p className="text-3xl font-extrabold"
                   style={{ color: active.to_robustness < active.from_robustness ? '#DC2626' : '#059669' }}>
                  {active.to_robustness}
                </p>
              </div>
              <div className="ml-auto text-right">
                <p className="text-[10px] text-[#6B7280] uppercase font-semibold">Δ Robustness</p>
                <p className="text-2xl font-extrabold"
                   style={{ color: active.to_robustness < active.from_robustness ? '#DC2626' : '#059669' }}>
                  {active.to_robustness - active.from_robustness > 0 ? '+' : ''}
                  {(active.to_robustness - active.from_robustness).toFixed(0)}
                </p>
              </div>
            </div>
            <p className="text-sm text-[#1A1A1A] bg-[#FFFEF9] border border-[#F3E8C0] rounded-lg p-2.5">
              <b>Cause:</b> {active.cause}
            </p>
            {activeAssumption && (
              <button
                className="btn-outline text-xs px-3 py-1.5 mt-3 w-full"
                onClick={() => { onFocusAssumption(activeAssumption); setActive(null); }}
              >
                View assumption {activeAssumption.id} → {activeAssumption.statement}
              </button>
            )}
            <p className="text-[10px] text-[#6B7280] mt-2">
              {fmtTime(active.ts)} · source: {active.source_id ?? '—'} · assumption: {active.assumption_id ?? '—'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
