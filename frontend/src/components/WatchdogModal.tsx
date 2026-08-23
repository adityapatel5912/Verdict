import { useEffect, useState, useCallback, useRef } from 'react';
import { api } from '../api';
import type { LogFilterParams, SystemLogEntry, WatchdogStatus } from '../types';

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function WatchdogModal({ open, onClose }: Props) {
  const [status, setStatus] = useState<WatchdogStatus | null>(null);
  const [logs, setLogs] = useState<SystemLogEntry[]>([]);
  const [totalLogs, setTotalLogs] = useState(0);
  const [loading, setLoading] = useState(false);
  const [levelFilter, setLevelFilter] = useState<string>('ALL');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [copiedTraceId, setCopiedTraceId] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  const fetchStatus = useCallback(async () => {
    try {
      const data = await api.watchdogStatus();
      setStatus(data);
    } catch {
      // ignore
    }
  }, []);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params: LogFilterParams = {
        limit: 100,
        level: levelFilter,
        source: sourceFilter,
        search: searchQuery.trim() || undefined,
      };
      const res = await api.watchdogLogs(params);
      setLogs(res.logs);
      setTotalLogs(res.total);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [levelFilter, sourceFilter, searchQuery]);

  const refreshAll = useCallback(() => {
    void fetchStatus();
    void fetchLogs();
  }, [fetchStatus, fetchLogs]);

  useEffect(() => {
    if (!open) return;
    refreshAll();
  }, [open, refreshAll]);

  useEffect(() => {
    if (!open || !autoRefresh) return;
    timerRef.current = window.setInterval(() => {
      void fetchStatus();
      void fetchLogs();
    }, 3000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [open, autoRefresh, fetchStatus, fetchLogs]);

  if (!open) return null;

  const handleTriggerTest = async () => {
    try {
      const res = await api.watchdogTriggerTestError('Operator test error from Watchdog Console');
      setActionMessage(res.message);
      setTimeout(() => setActionMessage(null), 4000);
      refreshAll();
    } catch (e) {
      setActionMessage(`Failed to trigger test error: ${(e as Error).message}`);
    }
  };

  const handleClearLogs = async () => {
    if (!window.confirm('Are you sure you want to clear all system logs?')) return;
    try {
      await api.watchdogClearLogs();
      setActionMessage('System logs cleared successfully.');
      setTimeout(() => setActionMessage(null), 3000);
      refreshAll();
    } catch (e) {
      setActionMessage(`Clear failed: ${(e as Error).message}`);
    }
  };

  const handleExportJson = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(logs, null, 2));
    const a = document.createElement('a');
    a.href = dataStr;
    a.download = `verdict_logs_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`;
    a.click();
  };

  const copyTraceId = (traceId: string) => {
    navigator.clipboard.writeText(traceId);
    setCopiedTraceId(traceId);
    setTimeout(() => setCopiedTraceId(null), 2000);
  };

  const statusColor =
    status?.status === 'HEALTHY'
      ? '#059669'
      : status?.status === 'DEGRADED'
      ? '#D97706'
      : '#DC2626';

  const statusBg =
    status?.status === 'HEALTHY'
      ? '#ECFDF5'
      : status?.status === 'DEGRADED'
      ? '#FFFBEB'
      : '#FEF2F2';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div className="bg-[#FFFEF9] border-2 border-[#B8860B] rounded-2xl w-full max-w-5xl max-h-[90vh] shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-4 border-b border-[#F3E8C0] bg-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🛡️</span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-extrabold text-[#B8860B] text-lg">VERDICT WATCHDOG & LOGS</h2>
                {status && (
                  <span
                    className="px-2 py-0.5 text-xs font-bold rounded-full border"
                    style={{ color: statusColor, background: statusBg, borderColor: statusColor }}
                  >
                    ● {status.status}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#6B7280]">
                Real-time health telemetry, error diagnostics & full-stack audit logs
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-[#6B7280] hover:text-[#1A1A1A] text-xl font-bold rounded-lg hover:bg-gray-100"
          >
            ✕
          </button>
        </div>

        {/* Health Telemetry Cards */}
        <div className="p-4 bg-[#FFFDF7] border-b border-[#F3E8C0] grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
          <div className="bg-white p-3 rounded-xl border border-[#F3E8C0] shadow-xs">
            <p className="text-[10px] uppercase font-bold text-[#6B7280]">Server Uptime</p>
            <p className="text-base font-extrabold text-[#1A1A1A] mt-0.5">
              {status?.uptime_formatted || '—'}
            </p>
            <p className="text-[10px] text-[#9CA3AF] mt-0.5">{status?.system?.platform} · Python {status?.system?.python_version}</p>
          </div>
          <div className="bg-white p-3 rounded-xl border border-[#F3E8C0] shadow-xs">
            <p className="text-[10px] uppercase font-bold text-[#6B7280]">Database Health</p>
            <p className="text-base font-extrabold text-[#059669] mt-0.5">
              {status?.db?.connected ? `${status.db.latency_ms}ms` : 'Disconnected'}
            </p>
            <p className="text-[10px] text-[#9CA3AF] mt-0.5">SQLite {status?.db?.db_size_kb ? `${status.db.db_size_kb} KB` : 'WAL'}</p>
          </div>
          <div className="bg-white p-3 rounded-xl border border-[#F3E8C0] shadow-xs">
            <p className="text-[10px] uppercase font-bold text-[#6B7280]">Memory Usage</p>
            <p className="text-base font-extrabold text-[#1A1A1A] mt-0.5">
              {status?.memory_mb ? `${status.memory_mb} MB` : 'Normal'}
            </p>
            <p className="text-[10px] text-[#9CA3AF] mt-0.5">RSS footprint</p>
          </div>
          <div className="bg-white p-3 rounded-xl border border-[#F3E8C0] shadow-xs">
            <p className="text-[10px] uppercase font-bold text-[#6B7280]">Total Requests</p>
            <p className="text-base font-extrabold text-[#B8860B] mt-0.5">
              {status?.stats?.total_requests?.toLocaleString() || 0}
            </p>
            <p className="text-[10px] text-[#9CA3AF] mt-0.5">Avg: {status?.stats?.avg_latency_ms || 0}ms</p>
          </div>
          <div className="bg-white p-3 rounded-xl border border-[#F3E8C0] shadow-xs">
            <p className="text-[10px] uppercase font-bold text-[#6B7280]">Errors (24h)</p>
            <p className={`text-base font-extrabold mt-0.5 ${status?.stats?.errors_24h ? 'text-[#DC2626]' : 'text-[#059669]'}`}>
              {status?.stats?.errors_24h || 0} ({status?.stats?.error_rate_pct || 0}%)
            </p>
            <p className="text-[10px] text-[#9CA3AF] mt-0.5">5m spike: {status?.stats?.errors_5m || 0}</p>
          </div>
        </div>

        {/* Action / Notification Banner */}
        {actionMessage && (
          <div className="bg-[#FEF3C7] border-b border-[#F3E8C0] px-4 py-2 text-xs font-semibold text-[#B8860B] flex items-center justify-between">
            <span>ℹ️ {actionMessage}</span>
            <button onClick={() => setActionMessage(null)} className="text-xs font-bold">✕</button>
          </div>
        )}

        {/* Toolbar & Filters */}
        <div className="p-3 bg-white border-b border-[#F3E8C0] flex flex-wrap items-center justify-between gap-2 text-xs">
          {/* Level Pills */}
          <div className="flex items-center gap-1">
            {['ALL', 'ERROR', 'WARNING', 'INFO', 'AUDIT'].map((lvl) => (
              <button
                key={lvl}
                onClick={() => setLevelFilter(lvl)}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                  levelFilter === lvl
                    ? lvl === 'ERROR'
                      ? 'bg-[#DC2626] text-white shadow-xs'
                      : lvl === 'WARNING'
                      ? 'bg-[#D97706] text-white shadow-xs'
                      : 'bg-[#B8860B] text-white shadow-xs'
                    : 'bg-[#F9FAFB] text-[#6B7280] hover:bg-[#F3F4F6]'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>

          {/* Source Dropdown */}
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="border border-[#F3E8C0] rounded-lg px-2.5 py-1 text-xs bg-[#FFFEF9] font-medium"
          >
            <option value="all">All Sources</option>
            <option value="backend">Backend</option>
            <option value="frontend">Frontend</option>
            <option value="engine">Python Engine</option>
            <option value="free_llm">Free LLM</option>
            <option value="classifier">Classifier</option>
            <option value="watchdog">Watchdog</option>
          </select>

          {/* Search Box */}
          <div className="relative flex-1 min-w-[180px]">
            <input
              type="text"
              placeholder="Search message, endpoint, trace ID…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full border border-[#F3E8C0] rounded-lg px-3 py-1 text-xs bg-[#FFFEF9]"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1 text-[#9CA3AF] hover:text-[#1A1A1A]"
              >
                ✕
              </button>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setAutoRefresh((v) => !v)}
              className={`px-2 py-1 rounded-lg font-semibold border text-xs ${
                autoRefresh ? 'bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]' : 'bg-gray-100 text-[#6B7280] border-gray-300'
              }`}
            >
              {autoRefresh ? '● Live (3s)' : '○ Paused'}
            </button>
            <button
              onClick={refreshAll}
              disabled={loading}
              className="px-2.5 py-1 bg-white border border-[#F3E8C0] rounded-lg font-semibold hover:bg-[#FFFDF7]"
            >
              {loading ? 'Refreshing…' : '🔄 Refresh'}
            </button>
            <button
              onClick={handleTriggerTest}
              className="px-2.5 py-1 bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] rounded-lg font-bold hover:bg-[#FEE2E2]"
              title="Trigger a test error to verify Watchdog monitoring"
            >
              🧪 Test Error
            </button>
            <button
              onClick={handleExportJson}
              className="px-2.5 py-1 bg-white border border-[#F3E8C0] rounded-lg font-semibold hover:bg-[#FFFDF7]"
            >
              📥 Export JSON
            </button>
            <a
              href={api.watchdogDownloadUrl('all')}
              target="_blank"
              rel="noreferrer"
              className="px-2.5 py-1 bg-white border border-[#F3E8C0] rounded-lg font-semibold hover:bg-[#FFFDF7]"
            >
              📄 Log File
            </a>
            <button
              onClick={handleClearLogs}
              className="px-2.5 py-1 bg-white border border-red-200 text-red-600 rounded-lg font-semibold hover:bg-red-50"
            >
              🗑️ Clear
            </button>
          </div>
        </div>

        {/* Logs Table / Stream */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {logs.length === 0 ? (
            <div className="text-center py-12 text-[#6B7280] text-sm">
              <span className="text-3xl block mb-2">📋</span>
              No log entries match your filter. Click <b>"Test Error"</b> to simulate and test real-time monitoring!
            </div>
          ) : (
            logs.map((entry) => {
              const isExpanded = expandedLogId === entry.id;
              const dateStr = new Date(entry.timestamp * 1000).toLocaleTimeString([], {
                hour12: false,
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              }) + '.' + String(Math.floor((entry.timestamp % 1) * 1000)).padStart(3, '0');

              const badgeColor =
                entry.level === 'ERROR' || entry.level === 'CRITICAL'
                  ? 'bg-red-100 text-red-700 border-red-300'
                  : entry.level === 'WARNING'
                  ? 'bg-amber-100 text-amber-700 border-amber-300'
                  : entry.level === 'AUDIT'
                  ? 'bg-purple-100 text-purple-700 border-purple-300'
                  : 'bg-blue-100 text-blue-700 border-blue-300';

              return (
                <div
                  key={entry.id}
                  className={`rounded-xl border transition-all ${
                    entry.level === 'ERROR' ? 'bg-[#FFF9F9] border-red-200' : 'bg-white border-[#F3E8C0]'
                  } shadow-xs`}
                >
                  <div
                    onClick={() => setExpandedLogId(isExpanded ? null : entry.id)}
                    className="p-3 flex items-start justify-between gap-3 cursor-pointer hover:bg-[#FFFEF9]"
                  >
                    <div className="flex items-start gap-2 flex-1 min-w-0">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border uppercase ${badgeColor}`}>
                        {entry.level}
                      </span>
                      <span className="text-[11px] font-mono text-[#6B7280] whitespace-nowrap mt-0.5">
                        {dateStr}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-gray-100 text-gray-600 text-[10px] font-mono whitespace-nowrap">
                        {entry.source}
                      </span>
                      {entry.endpoint && (
                        <span className="px-1.5 py-0.5 rounded bg-[#FEF3C7] text-[#B8860B] text-[10px] font-mono whitespace-nowrap">
                          {entry.method || 'GET'} {entry.endpoint} {entry.status_code ? `(${entry.status_code})` : ''}
                        </span>
                      )}
                      <p className="text-xs font-semibold text-[#1A1A1A] truncate flex-1">
                        {entry.message}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {entry.duration_ms !== undefined && entry.duration_ms !== null && (
                        <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                          entry.duration_ms > 1000 ? 'bg-amber-100 text-amber-800' : 'text-gray-500'
                        }`}>
                          {entry.duration_ms.toFixed(1)}ms
                        </span>
                      )}
                      <span className="text-xs text-[#9CA3AF]">{isExpanded ? '▲' : '▼'}</span>
                    </div>
                  </div>

                  {/* Expanded Diagnostics */}
                  {isExpanded && (
                    <div className="px-4 pb-4 pt-2 border-t border-gray-100 bg-[#FAFAF8] rounded-b-xl text-xs space-y-2">
                      <div className="flex items-center justify-between text-gray-500 font-mono text-[11px]">
                        <span>Trace ID: <strong className="text-gray-800">{entry.trace_id || '—'}</strong></span>
                        {entry.trace_id && (
                          <button
                            onClick={(e) => { e.stopPropagation(); copyTraceId(entry.trace_id!); }}
                            className="px-2 py-0.5 bg-white border rounded hover:bg-gray-50 text-[10px]"
                          >
                            {copiedTraceId === entry.trace_id ? '✓ Copied' : '📋 Copy Trace ID'}
                          </button>
                        )}
                      </div>

                      {entry.details && Object.keys(entry.details).length > 0 && (
                        <div>
                          <p className="text-[10px] font-bold uppercase text-gray-500 mb-1">Details & Diagnostics</p>
                          <pre className="p-3 bg-[#1A1A1A] text-emerald-400 rounded-lg text-[11px] font-mono overflow-x-auto max-h-60">
                            {JSON.stringify(entry.details, null, 2)}
                          </pre>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-3 bg-white border-t border-[#F3E8C0] flex items-center justify-between text-xs text-[#6B7280]">
          <span>Showing {logs.length} of {totalLogs} recorded logs</span>
          <span className="font-mono text-[11px]">Dual disk file & SQLite WAL storage enabled</span>
        </div>
      </div>
    </div>
  );
}
