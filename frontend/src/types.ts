// VERDICT Nano — shared types mirroring backend Pydantic/SQLite rows
export interface EvidenceFile {
  id: string;
  filename: string;
  type: string;
  size: number;
  pages: number | null;
  sheets: number | null;
  uploaded_at: number;
}

export interface NumberVal {
  value: number;
  unit: string;
}

export interface Claim {
  id: string;
  evidence_id: string;
  evidence_filename?: string;
  page: number | null;
  sheet: string | null;
  text: string;
  numbers: NumberVal[];
  method: string;
  confidence: number;
}

export interface Assumption {
  id: string;
  statement: string;
  source_claim_id: string | null;
  variable: string | null;
  value: number | null;
  status: 'verified' | 'unverified' | 'challenged';
  note: string | null;
}

export interface CalcResult {
  effective_kwh: number;
  gross_benefit?: number;
  annual_saving: number;
  payback_years: number | null;
  npv: number;
  decision: 'YES' | 'NO';
  reason: string;
  formula: string;
  formula_breakdown?: string;
}

export interface TimelineEvent {
  id: string;
  ts: number;
  type: 'evidence_added' | 'assumption_verified' | 'assumption_edited' | 'scenario_run' |
        'reality_check' | 'red_team' | 'evidence_removed';
  cause: string;
  from_robustness: number;
  to_robustness: number;
  source_id: string | null;
  assumption_id: string | null;
  meta: Record<string, unknown>;
}

export interface FlipBinding {
  variable: string;
  current: number;
  threshold: number;
  direction: 'above' | 'below';
  flips_if: string;
  margin_pct: number;
  method: string;
}

export interface Robustness {
  robustness: number;
  tier: string;
  evidence_coverage: { verified: number; total: number; pct: number };
  stability_margin_pct: number;
  conflicts_count: number;
  binding_flip: FlipBinding | null;
  formula: string;
}

export interface RedTeamFinding {
  title: string;
  severity: string;
  assumption_id?: string | null;
  claim_id?: string | null;
  math_check?: string;
  recommendation?: string;
  why_unsupported?: string;
  evidence_needed?: string;
  externality?: string;
  quantified_impact?: string;
}

export interface RedTeamCritic {
  critic: string;
  method: string;
  _provider?: string;
  _id?: string;
  findings: RedTeamFinding[];
  math_summary?: string;
  unsupported_count?: number;
  externalities_summary?: string;
}

export interface ChatToolCall {
  tool: string;
  args: Record<string, unknown>;
  result_summary: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  tool_calls?: ChatToolCall[] | null;
}

export interface DecisionState {
  decision_id: string;
  question: string;
  inputs: Record<string, number>;
  slider_ranges: Record<string, [number, number, number]>;
  assumptions: Assumption[];
  claims: Claim[];
  evidence: EvidenceFile[];
  timeline: TimelineEvent[];
  calc: CalcResult;
  robustness: Robustness;
  what_would_change_mind: { current_decision: string; bindings: FlipBinding[]; binding: FlipBinding | null; note: string };
  gaps: { assumption_id?: string; claim_id?: string; statement: string; status: string; needed: string }[];
  engine: string;
  redteam: RedTeamCritic[];
  chat: ChatMessage[];
}

export interface ProviderStatus {
  label: string;
  base_url: string;
  models: string[];
  default_model: string;
  has_byok: boolean;
  has_env: boolean;
  key_mask: string | null;
  available: boolean;
}

export interface SavedKey {
  id: string;
  provider: string;
  base_url: string | null;
  model: string | null;
  custom_headers: Record<string, string>;
  key_mask: string;
  is_valid: boolean;
  encrypted_at_rest: boolean;
}

// ---- Phase 1-3 additions ----

export interface RCPreview {
  assumption: Assumption;
  source_claim: { id: string; page: number | null; text: string } | null;
  old: { value: number; payback: number | null; npv: number; saving: number; decision: string; robustness: number };
  new: { value: number; payback: number | null; npv: number; saving: number; decision: string; robustness: number };
  robustness_drop: number;
  flips_decision: boolean;
  engine: string;
  timeline_preview: { from: number; to: number; type: string; cause: string };
}

export interface BranchResult {
  base: { inputs: Record<string, number>; payback: number | null; npv: number; saving: number; decision: string; robustness: number; what_would_change_mind: FlipBinding | null };
  branch: { inputs: Record<string, number>; payback: number | null; npv: number; saving: number; decision: string; robustness: number; what_would_change_mind: FlipBinding | null };
  overrides: Record<string, number>;
  flips_decision: boolean;
  robustness_delta: number;
  engine: string;
}

export interface EvidenceGap {
  id: string;
  question: string;
  assumption_id: string | null;
  status: 'open' | 'researching' | 'verified';
  verified_value: number | null;
  source_url: string | null;
  tavily_result: { url: string; content: string; score: number }[] | null;
  assumption: { id: string; statement: string; value: number | null; status: string; variable: string | null } | null;
}

export interface GapResearchResult {
  gap_id: string;
  status: string;
  verified_value: number | null;
  tavily_ref: string | null;
  source_url: string | null;
  summary: string;
  results: { url: string; content: string; score: number }[];
  event: TimelineEvent | null;
}

export interface ShareResult {
  token: string;
  link: string;
  hash: string;
  hash_short: string;
  qr_data: string;
  expiry: string;
  include_files: boolean;
}

export interface SharedAudit {
  token: string;
  hash: string;
  hash_short: string;
  verified: boolean;
  view_count: number;
  created_at: number;
  decision: {
    question: string;
    timeline: TimelineEvent[];
    assumptions: Assumption[];
    calc: CalcResult;
    robustness: Robustness;
    inputs: Record<string, number>;
    what_would_change_mind: { bindings: FlipBinding[]; binding: FlipBinding | null };
    claims: { id: string; page: number | null; text: string }[];
  };
}

export interface HeatmapCell {
  xi: number; yi: number; x: number; y: number;
  payback: number | null; npv: number; decision: 'YES' | 'NO';
}

export interface HeatmapResult {
  cells: HeatmapCell[];
  threshold: { yi: number; xi?: number; x: number; y: number }[];
  xn: number; yn: number;
  x_var: string; y_var: string;
  current: { x: number; y: number };
  cached?: boolean;
}

export interface CompareModelResult {
  provider: string;
  label: string;
  model: string;
  response_time_ms: number;
  claims_extracted: number;
  assumptions_generated: number;
  tokens: number;
  cost_usd: number;
  accuracy_pct: number;
  error: string | null;
}

export interface CompareResult {
  results: CompareModelResult[];
  winner_fastest: { model: string; label: string; ms: number } | null;
  winner_accurate: { model: string; label: string; accuracy: number } | null;
  note: string;
}

// ---- Universal Decision & Page Customization ----
export interface PageConfig {
  title: string;
  hero_stats: { label: string; value: string; claim?: string }[];
  decision_formula_visible: boolean;
  timeline_label: string;
  branches_labels: string[];
  heatmap_axes: { x: string; y: string; x_label: string; y_label: string };
  evidence_gaps_examples: string[];
}

export interface ClassificationResult {
  decision_type: string;
  title: string;
  decision_model: {
    formula: string;
    variables: { id: string; statement: string; variable: string; value: number; unit: string; source_claim_id: string | null; status: 'verified' | 'unverified' | 'challenged' }[];
    decision_rule: string;
    thresholds: { flips_to_NO_if: string };
  };
  page_config: PageConfig;
  _free_llm?: string;
}

// ---- Watchdog & System Logs ----
export interface SystemLogEntry {
  id: string;
  timestamp: number;
  level: 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL' | 'AUDIT';
  source: string;
  message: string;
  endpoint?: string | null;
  method?: string | null;
  status_code?: number | null;
  duration_ms?: number | null;
  trace_id?: string | null;
  details?: Record<string, unknown>;
  created_at: number;
}

export interface WatchdogStatus {
  status: 'HEALTHY' | 'DEGRADED' | 'CRITICAL';
  uptime_seconds: number;
  uptime_formatted: string;
  db: {
    connected: boolean;
    latency_ms: number;
    db_size_kb: number;
    error: string | null;
  };
  memory_mb: number;
  system: {
    platform: string;
    release: string;
    python_version: string;
  };
  stats: {
    total_logs: number;
    total_requests: number;
    errors_5m: number;
    errors_1h: number;
    errors_24h: number;
    error_rate_pct: number;
    avg_latency_ms: number;
    by_level: Record<string, number>;
    by_source: Record<string, number>;
  };
  alerts: string[];
  timestamp: number;
}

export interface WatchdogStats {
  total_logs: number;
  total_requests: number;
  errors_5m: number;
  errors_1h: number;
  errors_24h: number;
  error_rate_pct: number;
  avg_latency_ms: number;
  by_level: Record<string, number>;
  by_source: Record<string, number>;
}

export interface LogFilterParams {
  limit?: number;
  offset?: number;
  level?: string;
  source?: string;
  search?: string;
  start_time?: number;
  end_time?: number;
}

