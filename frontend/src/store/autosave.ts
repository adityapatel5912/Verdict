// Autosave Coordinator for Verdict — debounced local-first auto-save & SHA256 hashing
import type { DecisionState } from '../types';
import { saveDecisionLocal, type StoredDecisionRecord } from './indexedDb';

export interface PastDecisionMeta {
  id: string;
  title: string;
  question: string;
  timestamp: number;
  decision_yes_no: 'YES' | 'NO';
  robustness_score: number;
  hash: string;
  coverage: string;
  auto?: boolean;
}

export async function computeSha256(text: string): Promise<string> {
  try {
    const encoder = new TextEncoder();
    const data = encoder.encode(text);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    // Fallback simple hash if subtle crypto fails
    let hash = 0;
    for (let i = 0; i < text.length; i++) {
      hash = (hash << 5) - hash + text.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash).toString(16).padStart(16, '0');
  }
}

const PAST_DECISIONS_KEY = 'verdict_past_decisions';
const LAST_ACTIVE_KEY = 'verdict_last_active_decision';

export function getPastDecisionsLocal(): PastDecisionMeta[] {
  try {
    const raw = localStorage.getItem(PAST_DECISIONS_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function savePastDecisionsLocal(list: PastDecisionMeta[]): void {
  try {
    localStorage.setItem(PAST_DECISIONS_KEY, JSON.stringify(list));
  } catch (err) {
    console.warn('Failed to save past decisions list to localStorage:', err);
  }
}

export function getLastActiveDecisionLocal(): string | null {
  try {
    return localStorage.getItem(LAST_ACTIVE_KEY);
  } catch {
    return null;
  }
}

export function setLastActiveDecisionLocal(id: string): void {
  try {
    localStorage.setItem(LAST_ACTIVE_KEY, id);
  } catch (err) {
    console.warn('Failed to set last active decision in localStorage:', err);
  }
}

let autoSaveTimer: number | null = null;
let lastSavedCallback: ((timestamp: number) => void) | null = null;

export function registerLastSavedCallback(cb: (ts: number) => void) {
  lastSavedCallback = cb;
}

export function scheduleAutoSave(state: DecisionState): void {
  if (autoSaveTimer) {
    window.clearTimeout(autoSaveTimer);
  }

  autoSaveTimer = window.setTimeout(async () => {
    try {
      const now = Date.now();
      const stateStr = JSON.stringify({
        id: state.decision_id,
        question: state.question,
        inputs: state.inputs,
        calc: state.calc,
        robustness: state.robustness,
        claims_count: state.claims.length,
        assumptions_count: state.assumptions.length,
        timeline_count: state.timeline.length,
      });

      const hash = await computeSha256(stateStr);
      const verified = state.assumptions.filter((a) => a.status === 'verified').length;
      const total = state.assumptions.length;
      const coverage = `${verified}/${total}`;

      const meta: PastDecisionMeta = {
        id: state.decision_id,
        title: state.question,
        question: state.question,
        timestamp: Math.round(now / 1000),
        decision_yes_no: state.calc.decision,
        robustness_score: state.robustness.robustness,
        hash,
        coverage,
        auto: true,
      };

      // 1. Update localStorage past decisions list
      const past = getPastDecisionsLocal();
      const idx = past.findIndex((p) => p.id === state.decision_id);
      if (idx >= 0) {
        past[idx] = meta;
      } else {
        past.unshift(meta);
      }
      savePastDecisionsLocal(past.slice(0, 50));
      setLastActiveDecisionLocal(state.decision_id);

      // 2. Save full record to IndexedDB
      const record: StoredDecisionRecord = {
        id: state.decision_id,
        question: state.question,
        state,
        updated_at: now,
        hash,
      };
      await saveDecisionLocal(record);

      if (lastSavedCallback) {
        lastSavedCallback(now);
      }
    } catch (err) {
      console.warn('Autosave error:', err);
    }
  }, 1000);
}
