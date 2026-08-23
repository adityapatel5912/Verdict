import { useEffect, useState } from 'react';
import { api } from '../api';
import type { ProviderStatus, SavedKey } from '../types';

interface Props {
  onClose: () => void;
}

export default function SettingsModal({ onClose }: Props) {
  const [providers, setProviders] = useState<Record<string, ProviderStatus>>({});
  const [keys, setKeys] = useState<SavedKey[]>([]);
  const [provider, setProvider] = useState('groq');
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [model, setModel] = useState('');
  const [headers, setHeaders] = useState<{ k: string; v: string }[]>([]);
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setProviders(await api.providers());
    setKeys(await api.keys());
  };
  useEffect(() => { void load(); }, []);

  const save = async () => {
    const isLocal = provider === 'ollama' || (provider === 'custom' && (baseUrl.includes('localhost') || baseUrl.includes('127.0.0.1')));
    const effectiveKey = apiKey.trim() || (isLocal ? 'ollama' : '');
    if (!effectiveKey) { setResult('Enter an API key (or select Ollama for local zero-key mode)'); return; }
    setBusy(true);
    setResult(null);
    try {
      const custom_headers = headers.filter((h) => h.k.trim()).reduce<Record<string, string>>((acc, h) => {
        acc[h.k.trim()] = h.v; return acc;
      }, {});
      const effectiveBaseUrl = provider === 'ollama'
        ? (baseUrl.trim() || 'http://localhost:11434/v1')
        : (provider === 'custom' ? baseUrl.trim() || undefined : undefined);

      const res = await api.saveKey(
        provider, effectiveKey,
        effectiveBaseUrl,
        model.trim() || undefined,
        Object.keys(custom_headers).length ? custom_headers : undefined,
      );
      setResult(res.test.is_valid
        ? `✅ Valid — ${res.test.models?.length ?? 0} models detected. ${isLocal ? '🔒 Runs 100% Locally (Zero Cloud Egress).' : 'Stored ENCRYPTED (Fernet).'}`
        : `⚠ Connection test: ${res.test.error ?? 'not reachable'} — make sure the service is running.`);
      setApiKey('');
      await load();
    } catch (e) {
      setResult(`❌ ${String((e as Error).message)}`);
    } finally {
      setBusy(false);
    }
  };

  const del = async (id: string) => { await api.deleteKey(id); await load(); };
  const p = providers[provider];
  const isLocalSelected = provider === 'ollama' || (provider === 'custom' && (baseUrl.includes('localhost') || baseUrl.includes('127.0.0.1')));

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-2 sm:p-4" onClick={onClose}>
      <div
        className="bg-white p-4 sm:p-5 w-full max-w-xl max-h-[92vh] overflow-y-auto"
        style={{ border: '1px solid #F3E8C0', borderRadius: 12, boxShadow: '0 8px 24px rgba(184,134,11,0.15)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base sm:text-lg font-bold" style={{ color: '#B8860B' }}>⚙ LLM Provider Settings (BYOK & Local LLMs)</h2>
          <button className="text-[#6B7280] hover:text-[#1A1A1A]" onClick={onClose}>✕</button>
        </div>
        <p className="text-[11px] text-[#6B7280] mt-1">
          Precedence: your encrypted key &gt; server env key &gt; free fallback. All calculations and decision trees run on your local CPU.
          When using <strong>Ollama Local</strong>, extraction data <strong>never leaves your machine</strong>.
        </p>

        {/* provider status */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3">
          {Object.entries(providers).map(([pid, ps]) => (
            <div key={pid} className={`border rounded-lg p-2 text-xs ${ps.available ? 'border-[#F3E8C0] bg-[#FFFEF9]' : 'border-[#FECACA] bg-[#FEF2F2]'}`}>
              <div className="flex items-center justify-between">
                <span className="font-semibold">{ps.label}</span>
                <span className={`chip ${ps.available ? 'chip-green' : 'chip-red'}`}>
                  {ps.available ? 'configured' : 'no key'}
                </span>
              </div>
              <p className="text-[10px] text-[#6B7280] mt-0.5 truncate" title={ps.base_url}>{ps.base_url}</p>
              {ps.key_mask && <p className="text-[10px] font-mono text-[#B8860B] mt-0.5">{ps.key_mask}</p>}
              <p className="text-[10px] text-[#6B7280]">{ps.has_byok ? 'BYOK' : ps.has_env ? 'server env' : '—'}</p>
            </div>
          ))}
        </div>

        {/* add key */}
        <div className="border border-[#F3E8C0] rounded-lg p-3 mt-3 bg-[#FFFEF9]">
          <div className="flex items-center justify-between flex-wrap gap-1">
            <h3 className="text-xs font-bold text-[#B8860B]">ADD / CONFIGURE PROVIDER</h3>
            {isLocalSelected && (
              <span className="chip chip-green text-[10px]">🔒 100% Local (Zero Cloud Egress)</span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
            <label className="text-[11px] flex flex-col gap-1">
              Provider
              <select
                className="border border-[#F3E8C0] rounded-lg px-2 py-1.5 bg-white text-xs"
                value={provider}
                onChange={(e) => {
                  setProvider(e.target.value);
                  setBaseUrl(providers[e.target.value]?.base_url ?? '');
                  setModel(providers[e.target.value]?.default_model ?? '');
                }}
              >
                {Object.entries(providers).map(([pid, ps]) => <option key={pid} value={pid}>{ps.label}</option>)}
              </select>
            </label>
            <label className="text-[11px] flex flex-col gap-1">
              API Key {provider === 'ollama' ? '(optional for local Ollama)' : '(never shown again)'}
              <input type="password" className="border border-[#F3E8C0] rounded-lg px-2 py-1.5 text-xs"
                     value={apiKey} onChange={(e) => setApiKey(e.target.value)}
                     placeholder={provider === 'ollama' ? 'Not required for local Ollama' : 'sk-… / gsk_… / nvapi-…'} />
            </label>
            <label className="text-[11px] flex flex-col gap-1 sm:col-span-2">
              Base URL (OpenAI-compatible)
              <input className="border border-[#F3E8C0] rounded-lg px-2 py-1.5 text-xs font-mono"
                     value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)}
                     placeholder={providers[provider]?.base_url || 'http://localhost:11434/v1'} />
            </label>
            <label className="text-[11px] flex flex-col gap-1 sm:col-span-2">
              Model {p?.models?.length ? '(suggestions below)' : ''}
              <input className="border border-[#F3E8C0] rounded-lg px-2 py-1.5 text-xs font-mono"
                     value={model} onChange={(e) => setModel(e.target.value)}
                     placeholder={p?.default_model || (provider === 'ollama' ? 'llama3.2:3b / mistral:7b' : 'gpt-4o-mini')} />
            </label>
          </div>
          {p?.models?.length ? (
            <div className="flex flex-wrap gap-1 mt-1.5">
              {p.models.slice(0, 8).map((m) => (
                <button key={m} className="chip hover:brightness-95" onClick={() => setModel(m)}>{m}</button>
              ))}
            </div>
          ) : null}
          {/* custom headers */}
          <div className="mt-2">
            <p className="text-[11px] font-semibold">Custom Headers (optional, e.g. HTTP-Referer, X-Title)</p>
            {headers.map((h, i) => (
              <div key={i} className="flex gap-1.5 mt-1">
                <input className="flex-1 border border-[#F3E8C0] rounded-lg px-2 py-1 text-[11px]" placeholder="Header-Name"
                       value={h.k} onChange={(e) => setHeaders((hs) => hs.map((x, j) => j === i ? { ...x, k: e.target.value } : x))} />
                <input className="flex-1 border border-[#F3E8C0] rounded-lg px-2 py-1 text-[11px]" placeholder="value"
                       value={h.v} onChange={(e) => setHeaders((hs) => hs.map((x, j) => j === i ? { ...x, v: e.target.value } : x))} />
                <button className="text-[#DC2626] text-xs px-1" onClick={() => setHeaders((hs) => hs.filter((_, j) => j !== i))}>✕</button>
              </div>
            ))}
            <button className="chip mt-1" onClick={() => setHeaders((hs) => [...hs, { k: '', v: '' }])}>+ header</button>
          </div>
          <div className="flex items-center gap-2 mt-3">
            <button className="btn-gold text-xs px-3 py-1.5" disabled={busy} onClick={() => void save()}>
              {busy ? 'Testing…' : 'Test Connection & Save Encrypted'}
            </button>
            <span className="chip chip-green">🔐 Encrypted at rest (Fernet)</span>
          </div>
          {result && <p className="text-[11px] mt-2 text-[#1A1A1A]">{result}</p>}
        </div>

        {/* saved keys */}
        {keys.length > 0 && (
          <div className="mt-3">
            <h3 className="text-xs font-bold text-[#B8860B]">SAVED KEYS</h3>
            {keys.map((k) => (
              <div key={k.id} className="flex items-center justify-between border border-[#F3E8C0] rounded-lg px-2.5 py-1.5 mt-1.5 text-xs bg-white">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold capitalize">{k.provider}</span>
                  <span className="font-mono text-[10px] text-[#B8860B]">{k.key_mask}</span>
                  <span className={`chip ${k.is_valid ? 'chip-green' : 'chip-red'}`}>{k.is_valid ? 'Valid' : 'Invalid'}</span>
                  {k.model && <span className="chip">{k.model}</span>}
                  <span className="chip chip-green">encrypted</span>
                </div>
                <button className="text-[#DC2626] font-semibold hover:underline" onClick={() => void del(k.id)}>delete</button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
