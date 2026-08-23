import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { useStore } from '../store/useStore';
import type { ChatToolCall } from '../types';

// minimal Web Speech API typings
interface SpeechRecognitionEventLike {
  results: { 0: { 0: { transcript: string } } };
}
interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getRecognition(): SpeechRecognitionLike | null {
  const w = window as unknown as { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) return null;
  const rec = new Ctor();
  rec.continuous = false;
  rec.interimResults = false;
  rec.lang = 'en-US';
  return rec;
}

function speak(text: string): SpeechSynthesisUtterance | null {
  if (!('speechSynthesis' in window)) return null;
  const utterance = new SpeechSynthesisUtterance(text.replace(/[*#|`]/g, '').slice(0, 600));
  utterance.lang = 'en-US';
  utterance.rate = 1;
  window.speechSynthesis.speak(utterance);
  return utterance;
}

interface Props {
  did: string;
  onRefresh: () => void;
  onError: (msg: string | null) => void;
}

interface Msg {
  role: 'user' | 'assistant';
  content: string;
  tool_calls?: ChatToolCall[] | null;
  engine?: string;
  provider?: string;
}

const TOOL_ICON: Record<string, string> = {
  run_scenario: '▶️ ran run_scenario (Python)',
  get_claim: '🔎 fetched claim',
  get_assumption: '📌 fetched assumption',
  get_what_would_change_mind: '🧮 computed flip thresholds',
  list_evidence_gaps: '⚠️ listed evidence gaps',
  add_reality_check: '💥 added reality check',
};

/** Render markdown-ish answer: **bold**, tables kept as monospace, citation chips clickable-look */
function renderAnswer(text: string) {
  return text.split('\n').map((line, i) => {
    if (line.startsWith('|') || line.startsWith('**|')) {
      return (
        <p key={i} className="font-mono text-[10px] text-[#1A1A1A] whitespace-pre overflow-x-auto scroll-gold">
          {line}
        </p>
      );
    }
    const parts = line.split(/(\*\*[^*]+\*\*|\[claim:[^\]]+\]|\[assumption:[^\]]+\]|\[calc[^\]]*\]|\[Timeline\]|\[decision\]|\[threshold\]|\[evidence_gap\]|\[robustness\])/g);
    return (
      <p key={i} className="leading-relaxed">
        {parts.map((p, j) => {
          if (p.startsWith('**') && p.endsWith('**')) return <b key={j}>{p.slice(2, -2)}</b>;
          if (p.startsWith('[claim:') || p.startsWith('[assumption:') || p === '[Timeline]' || p === '[decision]' ||
              p === '[threshold]' || p === '[evidence_gap]' || p === '[robustness]' || p.startsWith('[calc'))
            return <span key={j} className="chip mr-1 inline-block">{p}</span>;
          return <span key={j}>{p}</span>;
        })}
      </p>
    );
  });
}

export default function ChatPanel({ did, onRefresh, onError }: Props) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [speakingId, setSpeakingId] = useState<number | null>(null);
  const recognition = useRef<SpeechRecognitionLike | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const autoSpeak = useStore((s) => s.voiceAutoSpeak);

  const startListening = () => {
    if (listening) { recognition.current?.stop(); return; }
    const rec = getRecognition();
    if (!rec) { onError('Voice input not supported in this browser (Web Speech API).'); return; }
    recognition.current = rec;
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onresult = (e) => setInput(e.results[0][0].transcript);
    rec.start();
  };

  const speakMessage = (idx: number, text: string) => {
    if (speakingId === idx) { window.speechSynthesis.cancel(); setSpeakingId(null); return; }
    window.speechSynthesis.cancel();
    const u = speak(text);
    if (!u) return;
    setSpeakingId(idx);
    u.onend = () => setSpeakingId(null);
  };

  useEffect(() => {
    api.getState(did).then((st) => {
      setMessages((st.chat || []).map((m) => ({ role: m.role, content: m.content, tool_calls: m.tool_calls ?? null })));
    }).catch(() => setMessages([]));
  }, [did]);

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const handleClearChat = async () => {
    try {
      await api.clearChat(did);
      setMessages([]);
    } catch (e) {
      onError(String((e as Error).message));
    }
  };

  const send = async () => {
    const text = input.trim();
    if (!text || sending) return;
    setInput('');
    setSending(true);
    setMessages((m) => [...m, { role: 'user', content: text }]);
    try {
      const res = await api.chat(did, text);
      setMessages((m) => [...m, {
        role: 'assistant', content: res.answer,
        tool_calls: res.tool_calls, engine: res.engine, provider: res.provider,
      }]);
      if (autoSpeak) speak(res.answer.replace(/[*#|`]/g, '').slice(0, 600));
      if (res.tool_calls?.some((t) => t.tool === 'run_scenario' || t.tool === 'add_reality_check')) {
        onRefresh(); // timeline animated with new event
      }
    } catch (e) {
      onError(String((e as Error).message));
      setMessages((m) => [...m, { role: 'assistant', content: 'Chat failed — see error above.' }]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="card p-4 flex flex-col" style={{ height: '40vh', minHeight: 360 }}>
      <div className="flex items-center justify-between flex-wrap gap-1">
        <div className="flex items-center gap-2">
          <h2 className="font-bold text-[#B8860B]">CHAT — Operator</h2>
          {messages.length > 0 && (
            <button
              onClick={() => void handleClearChat()}
              className="text-[10px] text-[#DC2626] font-semibold hover:underline border border-[#FECACA] bg-[#FEF2F2] px-1.5 py-0.5 rounded"
              title="Clear current conversation"
            >
              + New Chat
            </button>
          )}
        </div>
        <span className="chip text-[10px]">anti-faking · tools only</span>
      </div>

      <div className="flex-1 overflow-y-auto scroll-gold mt-2 pr-1 flex flex-col gap-2">
        {!messages.length && (
          <div className="text-[11px] text-[#6B7280] bg-[#FFFEF9] border border-[#F3E8C0] rounded-lg p-2.5">
            <p className="font-semibold text-[#B8860B]">Try:</p>
            <p>• What if rate drops to $0.10?</p>
            <p>• Is maintenance $200 correct?</p>
            <p>• Should we install?</p>
            <p>• What would change your mind?</p>
            <p className="mt-1">The LLM must call run_scenario (Python) — it never calculates itself.</p>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[92%] rounded-xl px-3 py-2 text-xs ${
                m.role === 'user'
                  ? 'bg-[#B8860B] text-white'
                  : 'bg-white border border-[#F3E8C0] text-[#1A1A1A]'
              }`}
            >
              {m.role === 'assistant' && m.tool_calls && m.tool_calls.length > 0 && (
                <div className="flex flex-wrap gap-1 mb-1.5">
                  {m.tool_calls.map((t, j) => (
                    <span key={j} className="chip" title={t.result_summary}>
                      {TOOL_ICON[t.tool] ?? `⚙ ${t.tool}`}
                    </span>
                  ))}
                </div>
              )}
              <div className="flex flex-col gap-0.5">{renderAnswer(m.content)}</div>
              {m.role === 'assistant' && (
                <div className="flex items-center gap-2 mt-1">
                  <button
                    onClick={() => speakMessage(i, m.content)}
                    title={speakingId === i ? 'Stop speaking' : 'Speak this answer'}
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] transition-colors ${speakingId === i ? 'animate-pulse' : ''}`}
                    style={speakingId === i
                      ? { background: '#B8860B', color: '#fff',  }
                      : { background: '#F3E8C0', color: '#B8860B' }}
                  >
                    🔊
                  </button>
                  {m.engine && (
                    <p className="text-[9px] text-[#6B7280] border-t border-[#F3E8C0]/60 pt-1 flex-1">
                      engine: {m.engine}{m.provider ? ` · ${m.provider}` : ''}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
        {sending && (
          <div className="text-[11px] text-[#B8860B] font-semibold animate-pulse">operator is calling Python tools…</div>
        )}
        <div ref={bottom} />
      </div>

      <div className="flex gap-2 mt-2 items-center">
        <button
          onClick={startListening}
          title={listening ? 'Stop listening' : 'Voice input'}
          className={`shrink-0 flex items-center justify-center transition-all ${listening ? 'animate-pulse' : ''}`}
          style={listening
            ? { width: 36, height: 36, borderRadius: '50%', background: '#B8860B', color: '#fff', border: '2px solid #FFD700', boxShadow: '0 0 12px rgba(255,215,0,0.6)',  }
            : { width: 36, height: 36, borderRadius: '50%', background: '#B8860B', color: '#fff' }}
        >
          🎤
        </button>
        <input
          className="flex-1 border border-[#F3E8C0] rounded-lg px-3 py-2 text-xs bg-white focus:outline-none focus:border-[#B8860B]"
          value={input}
          placeholder={listening ? 'Listening…' : 'Ask what-if, verify assumptions, challenge the decision…'}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') void send(); }}
        />
        <button className="btn-gold text-xs px-4" onClick={() => void send()} disabled={sending || !input.trim()}>
          Send ➤
        </button>
      </div>
    </div>
  );
}
