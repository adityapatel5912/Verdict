import { useEffect, useRef, useState } from 'react';
import { Area, ComposedChart, Line, ResponsiveContainer, XAxis, YAxis } from 'recharts';
import type { TimelineEvent } from '../types';

interface Props {
  events: TimelineEvent[];
  onClose: () => void;
}

const NARRATIVE: Record<string, (e: TimelineEvent) => string> = {
  evidence_added: (e) => `Evidence joined the case: ${e.cause}. The lab scored it at ${e.to_robustness}/100.`,
  assumption_verified: (e) => `An assumption earned VERIFIED status: ${e.cause}. Confidence rose to ${e.to_robustness}.`,
  assumption_edited: (e) => `A human corrected the registry: ${e.cause}. Now at ${e.to_robustness}.`,
  scenario_run: (e) => `A what-if scenario ran through the Python engine: ${e.cause}. Robustness now ${e.to_robustness}.`,
  reality_check: (e) => `REALITY CHECK — the assumption met the real world: ${e.cause}. The drop: ${e.from_robustness} → ${e.to_robustness}.`,
  red_team: (e) => `The Red Team attacked: ${e.cause}. Confidence fell to ${e.to_robustness}.`,
  evidence_removed: (e) => `Evidence left the case: ${e.cause}. Now at ${e.to_robustness}.`,
};

/** Story Mode — animates the timeline event by event with narrative. */
export default function StoryMode({ events, onClose }: Props) {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [recording, setRecording] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (!playing) return;
    if (timer.current) window.clearTimeout(timer.current);
    if (step >= events.length - 1) { setPlaying(false); return; }
    timer.current = window.setTimeout(() => setStep((s) => Math.min(s + 1, events.length - 1)), 1600 / speed);
    return () => { if (timer.current) window.clearTimeout(timer.current); };
  }, [playing, step, speed, events.length]);

  const data = events.slice(0, step + 1).map((e, i) => ({
    name: `#${i + 1}`, r: e.to_robustness,
    delta: e.to_robustness - e.from_robustness,
  }));
  const cur = events[step];
  const narrative = cur ? (NARRATIVE[cur.type] ?? ((e: TimelineEvent) => e.cause))(cur) : '';

  // MP4 export: record canvas while story plays
  const recordMp4 = async () => {
    const svgHolder = document.getElementById('story-chart');
    const canvases = svgHolder?.getElementsByTagName('canvas');
    const canvas = canvases?.[0];
    if (!canvas || typeof canvas.captureStream !== 'function') {
      alert('MP4 export needs a canvas — play the story once and retry.');
      return;
    }
    const stream = (canvas as HTMLCanvasElement).captureStream(30);
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
    const rec = new MediaRecorder(stream, { mimeType: mime });
    recorderRef.current = rec;
    const chunks: Blob[] = [];
    rec.ondataavailable = (ev) => { if (ev.data.size) chunks.push(ev.data); };
    rec.onstop = () => {
      const blob = new Blob(chunks, { type: mime });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'verdict-story.webm';
      a.click();
      setRecording(false);
    };
    // restart story from 0 and record the full playback
    setStep(0);
    setPlaying(true);
    setRecording(true);
    rec.start();
    window.setTimeout(() => { rec.stop(); recorderRef.current = null; }, 1600 * events.length / speed + 2500);
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-2 sm:p-4" onClick={onClose}>
      <div
        className="bg-white w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden"
        style={{ border: '1px solid #F3E8C0', borderRadius: 12 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 sm:px-5 py-2.5 sm:py-3" style={{ borderBottom: '1px solid #F3E8C0' }}>
          <h3 className="text-lg sm:text-xl font-semibold" style={{ color: '#B8860B' }}>Story Mode: How Confidence Fell</h3>
          <button className="text-[#B8860B] hover:text-[#1A1A1A] text-lg" onClick={onClose}>✕</button>
        </div>

        <div className="flex-1 p-3 sm:p-5 flex flex-col gap-3 overflow-y-auto">
          <div id="story-chart" className="w-full h-52 sm:h-72 md:h-80 min-h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} margin={{ top: 10, right: 24, left: -10, bottom: 4 }}>
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#6B7280' }} stroke="#F3E8C0" />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#6B7280' }} stroke="#F3E8C0" />
                <Area type="monotone" dataKey="r" stroke="none" fill="#FEF3C7" isAnimationActive={false} />
                <Line
                  type="monotone" dataKey="r" stroke="#B8860B" strokeWidth={3}
                  isAnimationActive animationDuration={900}
                  dot={(p: { cx?: number; cy?: number; payload?: { delta: number } }) => {
                    if (p.cx === undefined || p.cy === undefined || isNaN(p.cx) || isNaN(p.cy) || !p.payload) return <g />;
                    const color = p.payload.delta < 0 ? '#DC2626' : p.payload.delta > 0 ? '#059669' : '#B8860B';
                    return <circle key={`${p.cx}-${p.cy}`} cx={p.cx} cy={p.cy} r={5} fill={color} stroke="#fff" strokeWidth={1.5} />;
                  }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          {/* narrative */}
          <div className="rounded-lg p-3" style={{ background: '#FFFEF9', border: '1px solid #F3E8C0' }}>
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`chip ${cur && cur.to_robustness < cur.from_robustness ? 'chip-red' : 'chip-green'}`}>
                {cur ? `${cur.from_robustness} → ${cur.to_robustness}` : ''}
              </span>
              <span className="chip">{cur?.type.replace(/_/g, ' ')}</span>
              {cur?.source_id && <span className="chip">source {cur.source_id.slice(0, 16)}</span>}
              {cur?.assumption_id && <span className="chip">assumption {cur.assumption_id.slice(0, 16)}</span>}
              <span className="chip">event {step + 1}/{events.length}</span>
            </div>
            <p className="text-sm mt-2 leading-relaxed">{narrative}</p>
          </div>

          {/* progress */}
          <div className="h-1 rounded-full overflow-hidden" style={{ background: '#F3E8C0' }}>
            <div className="h-full transition-all" style={{ width: `${((step + 1) / events.length) * 100}%`, background: '#B8860B' }} />
          </div>
        </div>

        {/* controls */}
        <div className="flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-5 py-2.5 sm:py-3 flex-wrap" style={{ borderTop: '1px solid #F3E8C0' }}>
          <button className="btn-outline text-xs px-3 py-1.5" onClick={() => setStep((s) => Math.max(0, s - 1))}>◀ Prev</button>
          <button className="btn-gold text-xs px-4 py-1.5" onClick={() => setPlaying(!playing)}>
            {playing ? '⏸ Pause' : '▶ Play'}
          </button>
          <button className="btn-outline text-xs px-3 py-1.5" onClick={() => setStep((s) => Math.min(events.length - 1, s + 1))}>Next ▶</button>
          <select className="text-xs border border-[#F3E8C0] rounded-lg px-2 py-1.5 bg-white"
                  value={speed} onChange={(e) => setSpeed(parseFloat(e.target.value))}>
            <option value={1}>1x</option>
            <option value={2}>2x</option>
          </select>
          <button className="btn-outline text-xs px-3 py-1.5" disabled={recording} onClick={() => void recordMp4()}>
            {recording ? '● Recording…' : '⏺ Export MP4'}
          </button>
        </div>
      </div>
    </div>
  );
}
