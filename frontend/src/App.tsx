import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
import type { HistoryEntry } from './api';
import type { Assumption, Claim, DecisionState } from './types';
import { useStore } from './store/useStore';
import EvidencePanel from './components/EvidencePanel';
import DecisionModel from './components/DecisionModel';
import TimelineChart from './components/TimelineChart';
import AssumptionRegistry from './components/AssumptionRegistry';
import RedTeamPanel from './components/RedTeamPanel';
import ChatPanel from './components/ChatPanel';
import SettingsModal from './components/SettingsModal';
import ClaimModal from './components/ClaimModal';
import DecisionHistory from './components/DecisionHistory';
import RealityCheckDiff from './components/RealityCheckDiff';
import Branches from './components/Branches';
import EvidenceGaps from './components/EvidenceGaps';
import ShareAudit from './components/ShareAudit';
import SharedAuditView from './components/SharedAuditView';
import Heatmap from './components/Heatmap';
import ModelCompare from './components/ModelCompare';
import Notifications from './components/Notifications';

export interface FocusTarget {
  claim?: Claim | null;
  assumption?: Assumption | null;
}

export default function App() {
  // public share view route (/share/{token}) — no auth, read-only
  const shareToken = typeof window !== 'undefined' && window.location.pathname.startsWith('/share/')
    ? window.location.pathname.split('/')[2] : null;
  if (shareToken) return <SharedAuditView token={shareToken} />;

  const [state, setState] = useState<DecisionState | null>(null);
  const [decisions, setDecisions] = useState<{ id: string; question: string }[]>([]);
  const [did, setDid] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [focus, setFocus] = useState<FocusTarget>({});
  const [highlightEvidence, setHighlightEvidence] = useState<string | null>(null);
  const [rcAssumption, setRcAssumption] = useState<Assumption | null>(null);
  const refreshTimer = useRef<number | null>(null);
  const pushNotification = useStore((s) => s.pushNotification);
  const setShareOpen = useStore((s) => s.setShareOpen);
  const shareOpen = useStore((s) => s.shareOpen);
  const setJumpToEventId = useStore((s) => s.setJumpToEventId);
  const lastSeenEventId = useRef<string | null>(null);

  const refresh = useCallback(async (id: string) => {
    try {
      const st = await api.getState(id);
      setState(st);
    } catch (e) {
      setError(String((e as Error).message));
    }
  }, []);

  // generate notifications for big timeline changes
  useEffect(() => {
    if (!state?.timeline?.length) return;
    const last = state.timeline[state.timeline.length - 1];
    if (lastSeenEventId.current === null) {
      lastSeenEventId.current = last.id;
      return;
    }
    if (last.id === lastSeenEventId.current) return;
    lastSeenEventId.current = last.id;
    const drop = last.from_robustness - last.to_robustness;
    if (drop > 10) {
      pushNotification({
        title: `Robustness dropped ${last.from_robustness}→${last.to_robustness}`,
        cause: `Due to ${last.cause}`,
        source_id: last.source_id,
        type: last.type,
        timestamp: Date.now(),
        timeline_event_id: last.id,
      });
    } else if (last.to_robustness > last.from_robustness && last.type === 'assumption_verified') {
      pushNotification({
        title: `Evidence Gap verified — Timeline ${last.from_robustness}→${last.to_robustness}`,
        cause: last.cause,
        source_id: last.source_id,
        type: last.type,
        timestamp: Date.now(),
        timeline_event_id: last.id,
      });
    }
  }, [state?.timeline, pushNotification]);

  const bootstrap = useCallback(async () => {
    setBusy('Loading decision lab…');
    try {
      const list = await api.listDecisions();
      setDecisions(list);
      let id = list[0]?.id;
      if (!id) {
        const created = await api.createDecision('Should Balasar Primary School install solar?');
        id = created.decision_id;
        setDecisions(await api.listDecisions());
      }
      setDid(id);
      await refresh(id);
    } catch (e) {
      setError(String((e as Error).message));
    } finally {
      setBusy(null);
    }
  }, [refresh]);

  useEffect(() => { void bootstrap(); }, [bootstrap]);

  const pollSoon = useCallback((id: string) => {
    if (refreshTimer.current) window.clearTimeout(refreshTimer.current);
    refreshTimer.current = window.setTimeout(() => void refresh(id), 600);
  }, [refresh]);

  const loadDemo = async () => {
    if (!did) return;
    setBusy('Seeding demo: 5 files, extraction, timeline history…');
    setError(null);
    try {
      await api.seedDemo(did);
      await refresh(did);
    } catch (e) {
      setError(String((e as Error).message));
    } finally {
      setBusy(null);
    }
  };

  const newDecision = async () => {
    setBusy('Creating decision…');
    try {
      const created = await api.createDecision('Should we install solar?');
      setDid(created.decision_id);
      setDecisions(await api.listDecisions());
      await refresh(created.decision_id);
    } catch (e) {
      setError(String((e as Error).message));
    } finally {
      setBusy(null);
    }
  };

  const focusClaim = (claim: Claim | null) => {
    setFocus({ claim });
    if (claim) setHighlightEvidence(claim.evidence_id);
  };

  const runScenario = async (variable: string, value: number) => {
    if (!did) return;
    try {
      await api.scenario(did, variable, value);
      pollSoon(did);
    } catch (e) {
      setError(String((e as Error).message));
    }
  };

  if (!state && busy) {
    return (
      <div className="h-full flex items-center justify-center text-[#B8860B] text-lg font-semibold">
        {busy}
      </div>
    );
  }

  return (
    <div className="min-h-full flex flex-col" style={{ background: 'var(--cream)' }}>
      {/* HEADER — logo absolute top-right 80px, bell beside it */}
      <header className="relative bg-white border-b border-[#F3E8C0] px-6 py-4">
        <img
          src="/verdict_logo_gold.png"
          alt="VERDICT logo"
          className="absolute object-contain"
          style={{ top: 16, right: 60, width: 80, height: 80 }}
        />
        <div className="absolute" style={{ top: 18, right: 14 }}>
          <Notifications onJump={(eventId) => setJumpToEventId(eventId)} />
        </div>
        <div className="pr-28">
          <h1 className="text-2xl font-bold" style={{ color: 'var(--gold)' }}>
            VERDICT <span className="text-[#1A1A1A] font-medium">decision lab</span>
          </h1>
          <p className="text-sm text-[#6B7280] mt-0.5">
            Don't just make a decision. See if it survives reality.
          </p>
        </div>
        <div className="flex items-center gap-2 mt-3 flex-wrap">
          <select
            className="text-sm border border-[#F3E8C0] rounded-lg px-2 py-1.5 bg-white"
            value={did || ''}
            onChange={(e) => { setDid(e.target.value); void refresh(e.target.value); }}
          >
            {decisions.map((d) => (
              <option key={d.id} value={d.id}>{d.question.slice(0, 50)} · {d.id.slice(0, 10)}</option>
            ))}
          </select>
          <button className="btn-gold text-xs px-3 py-1.5" onClick={loadDemo}>
            Load Demo: School Solar
          </button>
          <button className="btn-outline text-xs px-3 py-1.5" onClick={newDecision}>+ New Decision</button>
          <button className="btn-outline text-xs px-3 py-1.5" onClick={() => setSettingsOpen(true)}>
            ⚙ Settings / BYOK
          </button>
          <button className="btn-gold text-xs px-3 py-1.5" onClick={() => setShareOpen(true)}>
            🔗 Share Audit
          </button>
          <div className="flex items-center gap-1.5 ml-auto pr-28">
            <span className="text-xs text-[#6B7280] font-semibold">EXPORT:</span>
            {(['pdf', 'xlsx', 'md', 'csv'] as const).map((fmt) => (
              <a
                key={fmt}
                href={did ? api.exportUrl(did, fmt) : '#'}
                className="chip hover:brightness-95 uppercase"
                download
              >
                {fmt}
              </a>
            ))}
          </div>
        </div>
      </header>

      {busy && (
        <div className="mx-6 mt-3 text-sm font-semibold text-[#B8860B] bg-[#FEF3C7] border border-[#F3E8C0] rounded-lg px-4 py-2">
          ⏳ {busy}
        </div>
      )}
      {error && (
        <div className="mx-6 mt-3 text-sm text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-4 py-2">
          ⚠ {error}
        </div>
      )}

      <div className="flex-1 flex" style={{ minHeight: 0 }}>
        {state && did && (
          <>
            {/* LEFT — Decision History sidebar 280px */}
            <DecisionHistory
              decisionId={did}
              onJumpToHistory={(h: HistoryEntry) => {
                void api.historyGet(h.id).then((full) => {
                  if (full?.timeline_events?.length) {
                    setJumpToEventId(full.timeline_events[full.timeline_events.length - 1].id);
                  }
                }).catch(() => undefined);
              }}
              onError={setError}
            />

            {/* MAIN */}
            <main className="flex-1 p-4 grid grid-cols-12 gap-4 max-w-[1600px] mx-auto overflow-y-auto scroll-gold"
                  style={{ minWidth: 0 }}>
              {/* Sources */}
              <section className="col-span-12 lg:col-span-3 flex flex-col gap-4">
                <EvidencePanel
                  state={state}
                  did={did}
                  highlight={highlightEvidence}
                  onHighlight={setHighlightEvidence}
                  onFocusClaim={focusClaim}
                  onRefresh={() => pollSoon(did)}
                  onError={setError}
                  setBusy={setBusy}
                />
                <EvidenceGaps state={state} did={did} onRefresh={() => pollSoon(did)} onError={setError} />
              </section>

              {/* Center: Model + Timeline + Branches + Heatmap + Compare + Red Team */}
              <section className="col-span-12 lg:col-span-6 flex flex-col gap-4">
                <DecisionModel state={state} did={did} onRefresh={() => pollSoon(did)} onError={setError} />
                <TimelineChart
                  events={state.timeline}
                  assumptions={state.assumptions}
                  onFocusAssumption={(a) => setFocus({ assumption: a })}
                />
                <Branches state={state} did={did} onRefresh={() => pollSoon(did)} onError={setError} />
                <Heatmap state={state} did={did} onRunScenario={runScenario} onError={setError} />
                <ModelCompare state={state} did={did} onError={setError} />
                <RedTeamPanel
                  state={state}
                  did={did}
                  onRefresh={() => pollSoon(did)}
                  onError={setError}
                  setBusy={setBusy}
                  onFocusClaim={focusClaim}
                />
              </section>

              {/* Right — Assumptions + Chat */}
              <section className="col-span-12 lg:col-span-3 flex flex-col gap-4">
                <AssumptionRegistry
                  state={state}
                  did={did}
                  onFocusClaim={focusClaim}
                  onRefresh={() => pollSoon(did)}
                  onError={setError}
                  onRealityCheck={(a) => setRcAssumption(a)}
                />
                <ChatPanel did={did} onRefresh={() => pollSoon(did)} onError={setError} />
              </section>
            </main>
          </>
        )}
      </div>

      <footer className="text-center text-xs text-[#6B7280] py-4 border-t border-[#F3E8C0] bg-white">
        VERDICT Nano · React + Python FastAPI · Deterministic engine — every number has provenance ·
        Light theme only · Keys encrypted at rest (Fernet) · History SHA256-verified · PWA
      </footer>

      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
      {shareOpen && did && <ShareAudit decisionId={did} onClose={() => setShareOpen(false)} onError={setError} />}
      {rcAssumption && state && (
        <RealityCheckDiff
          decisionId={did!}
          assumption={rcAssumption}
          claims={state.claims}
          timeline={state.timeline}
          onClose={() => setRcAssumption(null)}
          onApplied={() => pollSoon(did!)}
          onError={setError}
        />
      )}
      <ClaimModal
        claim={focus.claim ?? null}
        assumption={focus.assumption ?? null}
        state={state}
        onClose={() => setFocus({})}
      />
    </div>
  );
}
