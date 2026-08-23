// VERDICT Nano — API client. All calls go through the vite proxy to FastAPI :8000.
const BASE = '/api';

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
  });
  if (!res.ok) {
    let detail = res.statusText;
    try {
      detail = (await res.json()).detail || detail;
    } catch { /* keep statusText */ }
    throw new Error(detail);
  }
  const ct = res.headers.get('content-type') || '';
  return (ct.includes('json') ? res.json() : res.text()) as Promise<T>;
}

export const api = {
  listDecisions: () => req<{ id: string; question: string }[]>('/decisions'),

  createDecision: (question: string) =>
    req<{ decision_id: string }>(`/decisions?question=${encodeURIComponent(question)}`, { method: 'POST' }),

  deleteDecision: (did: string) =>
    req<{ deleted: string }>(`/decisions/${did}`, { method: 'DELETE' }),

  resetDecisions: () =>
    req<{ reset: boolean; decision_id: string }>('/decisions/reset', { method: 'POST' }),

  clearChat: (did: string) =>
    req<{ cleared: boolean }>(`/decisions/${did}/chat`, { method: 'DELETE' }),

  getState: (did: string) => req<import('./types').DecisionState>(`/decisions/${did}`),

  seedDemo: (did: string) =>
    req<{ seeded: boolean }>(`/decisions/${did}/demo`, { method: 'POST' }),

  uploadEvidence: async (did: string, files: File[]) => {
    const fd = new FormData();
    files.forEach((f) => fd.append('files', f));
    const res = await fetch(`${BASE}/decisions/${did}/evidence`, { method: 'POST', body: fd });
    if (!res.ok) throw new Error((await res.json()).detail || 'upload failed');
    return res.json();
  },

  deleteEvidence: (did: string, eid: string) =>
    req<{ deleted: string }>(`/decisions/${did}/evidence/${eid}`, { method: 'DELETE' }),

  downloadUrl: (did: string, eid: string) => `${BASE}/decisions/${did}/download/${eid}`,

  createTestFile: (did: string, kind: string) =>
    req<{ evidence_id: string; filename: string; already_existed?: boolean }>(
      `/decisions/${did}/create/${kind}`, { method: 'POST' }),

  extract: (did: string, useLlm = true) =>
    req<{ claims: number; assumptions: number; method: string }>(
      `/decisions/${did}/extract?use_llm=${useLlm}`, { method: 'POST' }),

  scenario: (did: string, variable: string, value: number) =>
    req<import('./types').DecisionState['calc'] & { event: import('./types').TimelineEvent }>(
      `/decisions/${did}/scenario`, {
        method: 'POST',
        body: JSON.stringify({ variable, value }),
      }),

  editAssumption: (did: string, aid: string, patch: { value?: number; status?: string }) =>
    req<import('./types').Assumption[]>(`/decisions/${did}/assumptions/${aid}`, {
      method: 'PATCH', body: JSON.stringify(patch),
    }),

  realityCheck: (did: string, assumption_id: string, new_value: number, source_note: string) =>
    req<Record<string, unknown>>(`/decisions/${did}/reality-check`, {
      method: 'POST',
      body: JSON.stringify({ assumption_id, new_value, source_note }),
    }),

  redteam: (did: string) =>
    req<{ critics: import('./types').RedTeamCritic[]; event: import('./types').TimelineEvent | null }>(
      `/decisions/${did}/redteam`, { method: 'POST' }),

  chat: (did: string, message: string) =>
    req<import('./types').DecisionState['chat'] extends never ? never : {
      answer: string; tool_calls: import('./types').ChatToolCall[];
      engine: string; provider: string;
      timeline: import('./types').TimelineEvent[];
    }>(`/decisions/${did}/chat`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),

  exportUrl: (did: string, fmt: 'pdf' | 'xlsx' | 'md' | 'csv') => `${BASE}/decisions/${did}/export/${fmt}`,

  providers: () => req<Record<string, import('./types').ProviderStatus>>('/settings/providers'),

  keys: () => req<import('./types').SavedKey[]>('/settings/keys'),

  saveKey: (provider: string, api_key: string, base_url?: string, model?: string, custom_headers?: Record<string, string>) =>
    req<{ saved: import('./types').SavedKey; test: { is_valid: boolean; error?: string; models?: string[] } }>(
      `/settings/keys?provider=${provider}&api_key=${encodeURIComponent(api_key)}` +
      (base_url ? `&base_url=${encodeURIComponent(base_url)}` : '') +
      (model ? `&model=${encodeURIComponent(model)}` : '') +
      (custom_headers ? `&custom_headers=${encodeURIComponent(JSON.stringify(custom_headers))}` : ''),
      { method: 'POST' }),

  deleteKey: (keyId: string) => req<{ deleted: string }>(`/settings/keys/${keyId}`, { method: 'DELETE' }),

  // ---- Phase 1: history / reality-check diff / branches ----
  historyList: (did: string) =>
    req<HistoryEntry[]>(`/history/list?decision_id=${did}`),

  historyGet: (hid: string) => req<HistoryEntry>(`/history/${hid}`),

  historySave: (did: string, title?: string) =>
    req<HistoryEntry>(`/history/save?decision_id=${did}${title ? `&title=${encodeURIComponent(title)}` : ''}`,
      { method: 'POST' }),

  historyDelete: (hid: string) => req<{ deleted: string }>(`/history/${hid}`, { method: 'DELETE' }),

  rcPreview: (did: string, assumption_id: string, new_value: number, source_note: string) =>
    req<import('./types').RCPreview>(`/reality-check/preview?decision_id=${did}`, {
      method: 'POST', body: JSON.stringify({ assumption_id, new_value, source_note }),
    }),

  rcApply: (did: string, assumption_id: string, new_value: number, source_note: string, source_id?: string) =>
    req<Record<string, unknown>>(`/reality-check/apply?decision_id=${did}`, {
      method: 'POST',
      body: JSON.stringify({ assumption_id, new_value, source_note, source_id }),
    }),

  branchCalculate: (did: string, name: string, overrides: Record<string, number>) =>
    req<import('./types').BranchResult>(`/branches/calculate?decision_id=${did}`, {
      method: 'POST', body: JSON.stringify({ name, overrides }),
    }),

  branchTimeline: (did: string, name: string, overrides: Record<string, number>) =>
    req<{ event: import('./types').TimelineEvent }>(`/branches/timeline?decision_id=${did}`, {
      method: 'POST', body: JSON.stringify({ name, overrides }),
    }),

  // ---- Phase 2: gaps / share ----
  gapsList: (did: string) => req<import('./types').EvidenceGap[]>(`/gaps/list?decision_id=${did}`),

  gapResearch: (did: string, gapId: string) =>
    req<import('./types').GapResearchResult>(`/gaps/research/${gapId}?decision_id=${did}`, { method: 'POST' }),

  shareCreate: (decision_id: string, include_files: boolean, expiry: string) =>
    req<import('./types').ShareResult>('/share/create', {
      method: 'POST', body: JSON.stringify({ decision_id, include_files, expiry }),
    }),

  shareView: (token: string) => req<import('./types').SharedAudit>(`/share/${token}`),

  // ---- Phase 3: heatmap / compare ----
  heatmapCalculate: (did: string, body: { x_var: string; x_range: number[]; y_var: string; y_range: number[]; fixed?: Record<string, number> }) =>
    req<import('./types').HeatmapResult>(`/heatmap/calculate?decision_id=${did}`, {
      method: 'POST', body: JSON.stringify(body),
    }),

  compareRun: (did: string, evidenceId: string) =>
    req<import('./types').CompareResult>('/compare/run', {
      method: 'POST', body: JSON.stringify({ decision_id: did, evidence_id: evidenceId }),
    }),

  // ---- Universal Decision Classification & Page Customization ----
  classifyDecision: (did: string) =>
    req<import('./types').ClassificationResult>('/classify-decision', {
      method: 'POST', body: JSON.stringify({ decision_id: did }),
    }),

  // ---- Watchdog & System Logs ----
  watchdogStatus: () => req<import('./types').WatchdogStatus>('/watchdog/status'),

  watchdogLogs: (params?: import('./types').LogFilterParams) => {
    const q = new URLSearchParams();
    if (params?.limit) q.set('limit', String(params.limit));
    if (params?.offset) q.set('offset', String(params.offset));
    if (params?.level) q.set('level', params.level);
    if (params?.source) q.set('source', params.source);
    if (params?.search) q.set('search', params.search);
    if (params?.start_time) q.set('start_time', String(params.start_time));
    if (params?.end_time) q.set('end_time', String(params.end_time));
    const qs = q.toString() ? `?${q.toString()}` : '';
    return req<{ logs: import('./types').SystemLogEntry[]; total: number; limit: number; offset: number }>(`/watchdog/logs${qs}`);
  },

  watchdogStats: () => req<import('./types').WatchdogStats>('/watchdog/stats'),

  watchdogSendClientLog: (body: { level?: string; source?: string; message: string; endpoint?: string; stack?: string; details?: Record<string, unknown> }) =>
    req<{ recorded: boolean }>('/watchdog/client-log', {
      method: 'POST', body: JSON.stringify(body),
    }),

  watchdogClearLogs: () => req<{ cleared: boolean; timestamp: number }>('/watchdog/logs', { method: 'DELETE' }),

  watchdogTriggerTestError: (message?: string) =>
    req<{ triggered: boolean; message: string }>(`/watchdog/trigger-test-error${message ? `?message=${encodeURIComponent(message)}` : ''}`, { method: 'POST' }),

  watchdogDownloadUrl: (kind: 'all' | 'errors' = 'all') => `${BASE}/watchdog/download?kind=${kind}`,
};

export interface HistoryEntry {
  id: string;
  decision_id: string;
  timestamp: number;
  title: string;
  robustness_score: number;
  coverage: string;
  decision_yes_no: string;
  hash: string;
  auto: boolean;
  hash_verified?: boolean;
  timeline_events?: import('./types').TimelineEvent[];
}
