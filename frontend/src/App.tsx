import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
import type { HistoryEntry } from './api';
import type { Assumption, Claim, DecisionState, WatchdogStatus } from './types';
import { useStore } from './store/useStore';
import EvidencePanel from './components/EvidencePanel';
import DecisionModel from './components/DecisionModel';
import TimelineChart from './components/TimelineChart';
import AssumptionRegistry from './components/AssumptionRegistry';
import RedTeamPanel from './components/RedTeamPanel';
import ChatPanel from './components/ChatPanel';
import DecisionChatBox from './components/DecisionChatBox';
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
import WatchdogModal from './components/WatchdogModal';
import LandingCards from './components/LandingCards';
import {
  getLastActiveDecisionLocal,
  getPastDecisionsLocal,
  registerLastSavedCallback,
  scheduleAutoSave,
  setLastActiveDecisionLocal,
} from './store/autosave';

export interface FocusTarget {
  claim?: Claim | null;
  assumption?: Assumption | null;
}

export default function App() {
  // Public share view route (/share/{token}) — no auth, read-only
  const shareToken =
    typeof window !== 'undefined' && window.location.pathname.startsWith('/share/')
      ? window.location.pathname.split('/')[2]
      : null;
  if (shareToken) return <SharedAuditView token={shareToken} />;

  const [state, setState] = useState<DecisionState | null>(null);
  const [decisions, setDecisions] = useState<{ id: string; question: string }[]>([]);
  const [did, setDid] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [historyDrawerOpen, setHistoryDrawerOpen] = useState(false);
  const [focus, setFocus] = useState<FocusTarget>({});
  const [highlightEvidence, setHighlightEvidence] = useState<string | null>(null);
  const [rcAssumption, setRcAssumption] = useState<Assumption | null>(null);
  const [watchdogStatus, setWatchdogStatus] = useState<WatchdogStatus | null>(null);
  const [lastSavedTime, setLastSavedTime] = useState<number>(Date.now());
  const [lastSavedLabel, setLastSavedLabel] = useState<string>('Saved just now');
  const [showLanding, setShowLanding] = useState<boolean>(false);

  const refreshTimer = useRef<number | null>(null);
  const pushNotification = useStore((s) => s.pushNotification);
  const setShareOpen = useStore((s) => s.setShareOpen);
  const shareOpen = useStore((s) => s.shareOpen);
  const pageConfig = useStore((s) => s.pageConfig);
  const setPageConfig = useStore((s) => s.setPageConfig);
  const watchdogModalOpen = useStore((s) => s.watchdogModalOpen);
  const setWatchdogModalOpen = useStore((s) => s.setWatchdogModalOpen);
  const setJumpToEventId = useStore((s) => s.setJumpToEventId);
  const lastSeenEventId = useRef<string | null>(null);

  // Poll watchdog status
  useEffect(() => {
    const checkStatus = async () => {
      try {
        const data = await api.watchdogStatus();
        setWatchdogStatus(data);
      } catch {
        // ignore
      }
    };
    void checkStatus();
    const interval = setInterval(checkStatus, 5000);
    return () => clearInterval(interval);
  }, []);

  // Autosave callback registration & ticker
  useEffect(() => {
    registerLastSavedCallback((ts) => {
      setLastSavedTime(ts);
      setLastSavedLabel('Saved just now');
    });

    const ticker = setInterval(() => {
      const diffSec = Math.floor((Date.now() - lastSavedTime) / 1000);
      if (diffSec < 15) {
        setLastSavedLabel('Saved just now');
      } else if (diffSec < 60) {
        setLastSavedLabel(`Saved ${diffSec}s ago`);
      } else {
        const mins = Math.floor(diffSec / 60);
        setLastSavedLabel(`Saved ${mins}m ago`);
      }
    }, 10000);

    return () => clearInterval(ticker);
  }, [lastSavedTime]);

  const refresh = useCallback(
    async (id: string) => {
      try {
        const st = await api.getState(id);
        setState(st);
        setShowLanding(false);
        setLastActiveDecisionLocal(id);
        scheduleAutoSave(st);

        // Auto-classify decision with Free LLM for dynamic page customization
        try {
          const classification = await api.classifyDecision(id);
          if (classification?.page_config) {
            setPageConfig(classification.page_config);
          }
        } catch {
          // keep existing config
        }
      } catch (e) {
        setError(String((e as Error).message));
      }
    },
    [setPageConfig]
  );

  // Auto-Save whenever state changes
  useEffect(() => {
    if (state) {
      scheduleAutoSave(state);
    }
  }, [state]);

  // Generate notifications for big timeline changes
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

  // Auto-load past decisions on browser open (<500ms)
  const bootstrap = useCallback(async () => {
    try {
      const list = await api.listDecisions();
      setDecisions(list);

      const lastActiveId = getLastActiveDecisionLocal();
      const pastLocal = getPastDecisionsLocal();

      // Check if last active exists
      let targetId = lastActiveId && list.some((d) => d.id === lastActiveId) ? lastActiveId : list[0]?.id;

      if (!targetId && pastLocal.length > 0 && list.some((d) => d.id === pastLocal[0].id)) {
        targetId = pastLocal[0].id;
      }

      if (!targetId) {
        if (list.length > 0) {
          targetId = list[0].id;
        } else {
          // Auto-seed canonical default so user immediately sees real interactive decision
          const created = await api.createDecision('Should Balasar Primary School install solar?');
          targetId = created.decision_id;
          await api.seedDemo(targetId);
          setDecisions(await api.listDecisions());
        }
      }

      setDid(targetId);
      await refresh(targetId);
    } catch (e) {
      setError(String((e as Error).message));
    }
  }, [refresh]);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  const pollSoon = useCallback(
    (id: string) => {
      if (refreshTimer.current) window.clearTimeout(refreshTimer.current);
      refreshTimer.current = window.setTimeout(() => void refresh(id), 500);
    },
    [refresh]
  );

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

  const loadSolarDemo = async () => {
    setBusy('Loading Balasar School Solar Capex Demo…');
    setError(null);
    try {
      const created = await api.createDecision('Should Balasar Primary School install solar?');
      setDid(created.decision_id);
      await api.seedDemo(created.decision_id);
      setDecisions(await api.listDecisions());
      await refresh(created.decision_id);
    } catch (e) {
      setError(String((e as Error).message));
    } finally {
      setBusy(null);
    }
  };

  const loadBankDemo = async () => {
    setBusy('Loading HDFC Bank Loan 2026 Kirana Shop Demo…');
    setError(null);
    try {
      const created = await api.createDecision(
        'Should Ramesh Patel take a Rs 10 Lakh Bank Loan for Kirana Shop Expansion?'
      );
      setDid(created.decision_id);
      await api.seedDemo(created.decision_id);
      setDecisions(await api.listDecisions());
      await refresh(created.decision_id);
    } catch (e) {
      setError(String((e as Error).message));
    } finally {
      setBusy(null);
    }
  };

  const createCustomDecision = async (question: string, files?: File[]) => {
    setBusy('Creating decision & analyzing evidence…');
    setError(null);
    try {
      const created = await api.createDecision(question);
      const newDid = created.decision_id;
      setDid(newDid);

      if (files && files.length > 0) {
        await api.uploadEvidence(newDid, files);
        await api.extract(newDid, true);
      }

      setDecisions(await api.listDecisions());
      await refresh(newDid);
    } catch (e) {
      setError(String((e as Error).message));
    } finally {
      setBusy(null);
    }
  };

  const newDecision = () => {
    setShowLanding(true);
  };

  const deleteCurrentDecision = async () => {
    if (!did) return;
    if (!window.confirm('Delete this decision and remove from history?')) return;

    setBusy('Deleting decision…');
    try {
      await api.deleteDecision(did);
      const remaining = await api.listDecisions();
      setDecisions(remaining);
      if (remaining.length > 0) {
        setDid(remaining[0].id);
        await refresh(remaining[0].id);
      } else {
        setShowLanding(true);
        setState(null);
      }
    } catch (e) {
      setError(String((e as Error).message));
    } finally {
      setBusy(null);
    }
  };

  const resetWorkspace = async () => {
    if (!window.confirm('Reset workspace to a fresh clean state? All old test decisions will be cleared.')) return;
    setBusy('Resetting workspace…');
    try {
      const res = await api.resetDecisions();
      const list = await api.listDecisions();
      setDecisions(list);
      setDid(res.decision_id);
      await refresh(res.decision_id);
    } catch (e) {
      setError(String((e as Error).message));
    } finally {
      setBusy(null);
    }
  };

  const focusClaim = (claim: Claim | null) => {
    setFocus({ claim: claim ?? undefined });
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

  const watchdogIndicatorColor =
    watchdogStatus?.status === 'HEALTHY'
      ? '#059669'
      : watchdogStatus?.status === 'DEGRADED'
      ? '#D97706'
      : '#DC2626';

  return (
    <div className="min-h-full flex flex-col" style={{ background: 'var(--cream)' }}>
      {/* HEADER — responsive logo, autosave indicator, export chips */}
      <header className="relative bg-white border-b border-[#F3E8C0] px-3 sm:px-6 py-3 sm:py-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 pr-2 sm:pr-24">
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold" style={{ color: 'var(--gold)' }}>
                VERDICT{' '}
                <span className="text-[#1A1A1A] font-medium">
                  {pageConfig?.title ? pageConfig.title.replace('Verdict : ', '').toLowerCase() : 'decision lab'}
                </span>
              </h1>
              <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FEF3C7] text-[#B8860B] border border-[#F3E8C0]">
                ⚡ FREE LLMs
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#6B7280] mt-0.5">
              Don't just make a decision. See if it survives reality.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {/* Last Saved Indicator */}
            <div className="hidden sm:flex items-center gap-1 text-[11px] font-medium text-[#6B7280] bg-[#FFFDF0] border border-[#F3E8C0] px-2.5 py-1 rounded-full">
              <span className="w-2 h-2 rounded-full bg-[#059669]" />
              <span>{lastSavedLabel}</span>
            </div>

            {/* Watchdog & Logs Button */}
            <button
              onClick={() => setWatchdogModalOpen(true)}
              className="btn-outline text-xs px-2.5 py-1 flex items-center gap-1.5 font-bold shadow-xs hover:border-[#B8860B]"
              title="Open Watchdog & System Logs"
            >
              <span style={{ color: watchdogIndicatorColor }}>●</span>
              <span>🛡️ Watchdog</span>
              {watchdogStatus?.stats?.errors_24h ? (
                <span className="px-1.5 py-0.2 rounded-full bg-red-100 text-red-700 text-[10px] font-extrabold">
                  {watchdogStatus.stats.errors_24h}
                </span>
              ) : null}
            </button>

            <button
              className="btn-outline text-xs px-2.5 py-1 lg:hidden"
              onClick={() => setHistoryDrawerOpen(true)}
              title="Open past decisions"
            >
              📜 History
            </button>
            <Notifications onJump={(eventId) => setJumpToEventId(eventId)} />
            <img
              src="/verdict_logo_gold.png"
              alt="Verdict logo"
              className="hidden sm:block object-contain"
              style={{ width: 80, height: 80 }}
            />
          </div>
        </div>

        {/* Action toolbar */}
        <div className="flex items-center gap-2 mt-3 flex-wrap">
          <div className="flex items-center gap-1">
            <select
              className="text-xs sm:text-sm border border-[#F3E8C0] rounded-lg px-2 py-1.5 bg-white max-w-full sm:max-w-xs font-medium"
              value={did || ''}
              onChange={(e) => {
                const selected = e.target.value;
                setDid(selected);
                void refresh(selected);
              }}
            >
              {decisions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.question.slice(0, 45)} · {d.id.slice(0, 8)}
                </option>
              ))}
            </select>
            {decisions.length > 0 && (
              <button
                className="btn-outline text-xs px-2 py-1.5 text-red-600 hover:bg-red-50 hover:border-red-300"
                title="Delete current decision"
                onClick={() => void deleteCurrentDecision()}
              >
                🗑
              </button>
            )}
          </div>
          <button
            className="btn-gold text-xs px-2.5 sm:px-3 py-1.5 shadow-xs font-bold"
            onClick={loadDemo}
            title="Populate realistic demo data for this decision"
          >
            ⚡ Load Demo
          </button>
          <button className="btn-outline text-xs px-2.5 sm:px-3 py-1.5 font-bold" onClick={newDecision}>
            + New Decision
          </button>
          <button
            className="btn-outline text-xs px-2.5 sm:px-3 py-1.5 text-[#6B7280] hover:text-black"
            onClick={resetWorkspace}
            title="Reset all decisions to a clean slate"
          >
            🧹 Reset
          </button>
          <button className="btn-outline text-xs px-2.5 sm:px-3 py-1.5" onClick={() => setSettingsOpen(true)}>
            ⚙ Settings
          </button>
          <button className="btn-gold text-xs px-2.5 sm:px-3 py-1.5" onClick={() => setShareOpen(true)}>
            🔗 Share Audit
          </button>
          <div className="flex items-center gap-1.5 sm:ml-auto flex-wrap">
            <span className="text-[11px] sm:text-xs text-[#6B7280] font-semibold">EXPORT:</span>
            {(['pdf', 'xlsx', 'md', 'csv'] as const).map((fmt) => (
              <a
                key={fmt}
                href={did ? api.exportUrl(did, fmt) : '#'}
                className="chip hover:brightness-95 uppercase text-[10px] sm:text-xs"
                download
              >
                {fmt}
              </a>
            ))}
          </div>
        </div>
      </header>

      {busy && (
        <div className="mx-3 sm:mx-6 mt-3 text-xs sm:text-sm font-semibold text-[#B8860B] bg-[#FEF3C7] border border-[#F3E8C0] rounded-lg px-3 py-2 animate-pulse">
          ⏳ {busy}
        </div>
      )}
      {error && (
        <div className="mx-3 sm:mx-6 mt-3 text-xs sm:text-sm text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2 flex items-center justify-between">
          <span>⚠️ {error}</span>
          <button onClick={() => setError(null)} className="font-bold text-red-700 ml-2">
            ✕
          </button>
        </div>
      )}

      {/* Mobile History Drawer */}
      {historyDrawerOpen && did && (
        <div className="fixed inset-0 bg-black/40 z-50 lg:hidden flex" onClick={() => setHistoryDrawerOpen(false)}>
          <div
            className="w-[300px] max-w-[85vw] bg-white h-full shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-3 border-b border-[#F3E8C0] flex items-center justify-between">
              <h3 className="font-bold text-[#B8860B]">Past Decisions</h3>
              <button
                className="text-gray-500 font-bold px-2 py-1 text-sm hover:text-black"
                onClick={() => setHistoryDrawerOpen(false)}
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <DecisionHistory
                decisionId={did}
                onSelectDecision={(targetDid) => {
                  setHistoryDrawerOpen(false);
                  setDid(targetDid);
                  void refresh(targetDid);
                }}
                onJumpToHistory={(h: HistoryEntry) => {
                  setHistoryDrawerOpen(false);
                  void api
                    .historyGet(h.id)
                    .then((full) => {
                      if (full?.timeline_events?.length) {
                        setJumpToEventId(full.timeline_events[full.timeline_events.length - 1].id);
                      }
                    })
                    .catch(() => undefined);
                }}
                onError={setError}
              />
            </div>
          </div>
        </div>
      )}

      {/* LANDING VIEW OR MAIN DECISION LAB */}
      <div className="flex-1 flex overflow-hidden" style={{ minHeight: 0 }}>
        {showLanding ? (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            <div className="flex justify-end max-w-4xl mx-auto mb-2">
              {decisions.length > 0 && (
                <button
                  onClick={() => setShowLanding(false)}
                  className="btn-outline text-xs px-3 py-1 text-[#6B7280] hover:text-black"
                >
                  ← Back to Current Decision
                </button>
              )}
            </div>
            <LandingCards
              onLoadSolarDemo={loadSolarDemo}
              onLoadBankDemo={loadBankDemo}
              onCreateCustomDecision={createCustomDecision}
              isBusy={Boolean(busy)}
            />
          </div>
        ) : state && did ? (
          <>
            {/* Desktop Left Sidebar: Past Decisions (<500ms auto-loaded) */}
            <div className="hidden lg:block h-full shrink-0">
              <DecisionHistory
                decisionId={did}
                onSelectDecision={(targetDid) => {
                  setDid(targetDid);
                  void refresh(targetDid);
                }}
                onJumpToHistory={(h: HistoryEntry) => {
                  void api
                    .historyGet(h.id)
                    .then((full) => {
                      if (full?.timeline_events?.length) {
                        setJumpToEventId(full.timeline_events[full.timeline_events.length - 1].id);
                      }
                    })
                    .catch(() => undefined);
                }}
                onError={setError}
              />
            </div>

            {/* MAIN RESPONSIVE WORKSPACE */}
            <main
              className="flex-1 p-2 sm:p-4 grid grid-cols-12 gap-3 sm:gap-4 max-w-[1680px] mx-auto overflow-y-auto scroll-gold"
              style={{ minWidth: 0 }}
            >
              {/* Left Column: Evidence Upload + Embedded Decision Chat + Evidence Gaps */}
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
                  isExtracting={Boolean(busy && busy.includes('Extracting'))}
                />
                <DecisionChatBox did={did} onRefresh={() => pollSoon(did)} onError={setError} />
                <EvidenceGaps state={state} did={did} onRefresh={() => pollSoon(did)} onError={setError} />
              </section>

              {/* Center Column: 60fps Decision Model + Timeline Chart + Heatmap (400px) + Branches + Compare + Red Team */}
              <section className="col-span-12 lg:col-span-6 flex flex-col gap-4">
                <DecisionModel
                  state={state}
                  did={did}
                  pageConfig={pageConfig}
                  onRefresh={() => pollSoon(did)}
                  onError={setError}
                />
                <TimelineChart
                  events={state.timeline}
                  assumptions={state.assumptions}
                  pageConfig={pageConfig}
                  onFocusAssumption={(a) => setFocus({ assumption: a })}
                />
                <Heatmap state={state} did={did} pageConfig={pageConfig} onRunScenario={runScenario} onError={setError} />
                <Branches state={state} did={did} pageConfig={pageConfig} onRefresh={() => pollSoon(did)} onError={setError} />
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

              {/* Right Column: Assumption Registry + Advanced Chat Operator */}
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
        ) : null}
      </div>

      <footer className="text-center text-xs text-[#6B7280] py-3 border-t border-[#F3E8C0] bg-white">
        Verdict · Decision Lab · Deterministic Python Engine + 60fps Web Worker · Auto-saved & SHA256-verified
      </footer>

      {/* Modals */}
      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
      {watchdogModalOpen && <WatchdogModal open={watchdogModalOpen} onClose={() => setWatchdogModalOpen(false)} />}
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
