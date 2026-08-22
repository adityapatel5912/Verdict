import { useState } from 'react';
import { useStore } from '../store/useStore';

/** Bell with red unread badge; dropdown lists robustness-drop / verification notifications. */
export default function Notifications({ onJump }: { onJump: (eventId: string) => void }) {
  const [open, setOpen] = useState(false);
  const notifications = useStore((s) => s.notifications);
  const unread = useStore((s) => s.notifications.filter((n) => !n.read).length);
  const markAllRead = useStore((s) => s.markAllRead);
  const markRead = useStore((s) => s.markRead);

  const ago = (ts: number) => {
    const s = Math.floor(Date.now() - ts) / 1000;
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.floor(s / 60)} min ago`;
    return `${Math.floor(s / 3600)}h ago`;
  };

  return (
    <div className="relative">
      <button
        className="relative"
        style={{ color: '#B8860B' }}
        title="Notifications"
        onClick={() => setOpen(!open)}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unread > 0 && (
          <span
            className="absolute font-semibold text-white"
            style={{ top: -4, right: -4, width: 16, height: 16, borderRadius: 999, background: '#DC2626', fontSize: 11, lineHeight: '16px', textAlign: 'center' }}
          >
            {unread}
          </span>
        )}
      </button>

      {open && (
        <div
          className="absolute right-0 mt-2 z-50 bg-white overflow-y-auto scroll-gold"
          style={{ width: 350, maxHeight: 400, border: '1px solid #F3E8C0', borderRadius: 8, boxShadow: '0 8px 24px rgba(184,134,11,0.15)' }}
        >
          <div className="flex items-center justify-between px-3 py-2" style={{ borderBottom: '1px solid #F3E8C0' }}>
            <span className="text-sm font-semibold" style={{ color: '#B8860B' }}>Notifications</span>
            <button className="text-[11px] font-semibold text-[#B8860B] hover:underline" onClick={markAllRead}>
              Mark all read
            </button>
          </div>
          <div className="p-3 flex flex-col gap-2">
            {notifications.map((n) => (
              <button
                key={n.id}
                className="text-left rounded-md p-2 transition-colors hover:bg-[#FFFEF9]"
                style={{ background: '#FFFFFF', borderLeft: `4px solid ${n.read ? '#F3E8C0' : '#B8860B'}` }}
                onClick={() => { markRead(n.id); onJump(n.timeline_event_id); setOpen(false); }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{n.title}</span>
                  <span className="text-[10px] text-[#6B7280] whitespace-nowrap">{ago(n.timestamp)}</span>
                </div>
                <p className="text-[11px] text-[#6B7280] mt-0.5 leading-snug">{n.cause}</p>
                <div className="flex items-center gap-1.5 mt-1">
                  <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                    n.type === 'reality_check' || n.type === 'red_team' ? 'bg-[#FECACA] text-[#991B1B]'
                    : n.type === 'assumption_verified' ? 'bg-[#D1FAE5] text-[#065F46]'
                    : 'bg-[#FEF3C7] text-[#92400E]'}`}>
                    {n.type}
                  </span>
                  {n.source_id && <span className="chip">{n.source_id.slice(0, 18)}</span>}
                </div>
              </button>
            ))}
            {!notifications.length && (
              <div className="text-center py-6">
                <div style={{ color: '#B8860B', fontSize: 32 }}>🔔</div>
                <p className="text-sm text-[#6B7280]">No notifications</p>
                <p className="text-[10px] text-[#6B7280]">Big robustness drops and verifications appear here.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
