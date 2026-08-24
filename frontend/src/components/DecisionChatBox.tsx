import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import type { ChatToolCall } from '../types';

interface Props {
  did: string;
  onRefresh: () => void;
  onError: (msg: string | null) => void;
}

interface Msg {
  role: 'user' | 'assistant';
  content: string;
  tool_calls?: ChatToolCall[] | null;
}

export default function DecisionChatBox({ did, onRefresh, onError }: Props) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api
      .getState(did)
      .then((st) => {
        setMessages(
          (st.chat || []).map((m) => ({
            role: m.role,
            content: m.content,
            tool_calls: m.tool_calls ?? null,
          }))
        );
      })
      .catch(() => setMessages([]));
  }, [did]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const send = async () => {
    const text = input.trim();
    if (!text || sending) return;
    setInput('');
    setSending(true);
    setMessages((m) => [...m, { role: 'user', content: text }]);

    try {
      const res = await api.chat(did, text);
      setMessages((m) => [
        ...m,
        {
          role: 'assistant',
          content: res.answer,
          tool_calls: res.tool_calls,
        },
      ]);
      if (res.tool_calls?.some((t) => t.tool === 'run_scenario' || t.tool === 'add_reality_check')) {
        onRefresh();
      }
    } catch (e) {
      onError(String((e as Error).message));
      setMessages((m) => [...m, { role: 'assistant', content: 'Chat operator failed to respond.' }]);
    } finally {
      setSending(false);
    }
  };

  const samplePrompts = [
    'What if tariff drops to $0.10?',
    'Check if maintenance assumption is verified',
    'What would flip the decision from YES to NO?',
  ];

  return (
    <div className="card p-3 flex flex-col gap-2 bg-[#FFFEFA]">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold text-[#B8860B] flex items-center gap-1">
          <span>💬</span> Decision Assistant & Operator
        </h3>
        <span className="chip text-[9px]">deterministic tools</span>
      </div>

      <div className="flex-1 overflow-y-auto scroll-gold max-h-48 min-h-[120px] flex flex-col gap-1.5 p-1 bg-white rounded-lg border border-[#F3E8C0]/70 text-xs">
        {!messages.length && (
          <div className="p-2 text-[#6B7280] text-[11px] leading-relaxed">
            <p className="font-medium text-[#1A1A1A]">Ask anything about this decision or evidence:</p>
            <div className="flex flex-col gap-1 mt-1.5">
              {samplePrompts.map((p, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    setInput(p);
                  }}
                  className="text-left text-[10px] text-[#B8860B] hover:underline bg-[#FFFDF0] px-2 py-1 rounded border border-[#F3E8C0]/50"
                >
                  › {p}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.slice(-6).map((m, idx) => (
          <div
            key={idx}
            className={`p-2 rounded-lg leading-relaxed text-[11px] ${
              m.role === 'user'
                ? 'bg-[#B8860B] text-white ml-auto max-w-[85%]'
                : 'bg-[#FFFEF9] border border-[#F3E8C0] text-[#1A1A1A] max-w-[90%]'
            }`}
          >
            {m.content}
          </div>
        ))}

        {sending && (
          <div className="text-[10px] text-[#B8860B] font-semibold animate-pulse px-2 py-1">
            Running scenario tools in Python…
          </div>
        )}
        <div ref={scrollRef} />
      </div>

      <div className="flex gap-1.5 mt-0.5">
        <input
          type="text"
          className="flex-1 text-xs border border-[#F3E8C0] rounded-lg px-2.5 py-1.5 bg-white focus:outline-none focus:border-[#B8860B]"
          placeholder="Ask what-if scenario or challenge claim…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void send();
          }}
        />
        <button
          className="btn-gold text-xs px-3 py-1.5 font-bold"
          onClick={() => void send()}
          disabled={sending || !input.trim()}
        >
          Send
        </button>
      </div>
    </div>
  );
}
