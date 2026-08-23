// VERDICT Nano — global store (zustand). Notifications persist to localStorage.
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface Notification {
  id: string;
  title: string;
  cause: string;
  source_id: string | null;
  type: string;
  timestamp: number;
  read: boolean;
  timeline_event_id: string;
}

interface StoreState {
  notifications: Notification[];
  unreadCount: () => number;
  pushNotification: (n: Omit<Notification, 'id' | 'read'>) => void;
  markAllRead: () => void;
  markRead: (id: string) => void;
  clearNotifications: () => void;
  voiceAutoSpeak: boolean;
  setVoiceAutoSpeak: (v: boolean) => void;
  jumpToEventId: string | null;
  setJumpToEventId: (id: string | null) => void;
  shareOpen: boolean;
  setShareOpen: (v: boolean) => void;
  pageConfig: import('../types').PageConfig | null;
  setPageConfig: (cfg: import('../types').PageConfig | null) => void;
  watchdogModalOpen: boolean;
  setWatchdogModalOpen: (v: boolean) => void;
}

export const useStore = create<StoreState>()(
  persist(
    (set, get) => ({
      notifications: [],
      unreadCount: () => get().notifications.filter((n) => !n.read).length,
      pushNotification: (n) =>
        set((s) => ({
          notifications: [
            { ...n, id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, read: false },
            ...s.notifications,
          ].slice(0, 50),
        })),
      markAllRead: () =>
        set((s) => ({ notifications: s.notifications.map((n) => ({ ...n, read: true })) })),
      markRead: (id) =>
        set((s) => ({ notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) })),
      clearNotifications: () => set({ notifications: [] }),
      voiceAutoSpeak: false,
      setVoiceAutoSpeak: (v) => set({ voiceAutoSpeak: v }),
      jumpToEventId: null,
      setJumpToEventId: (id) => set({ jumpToEventId: id }),
      shareOpen: false,
      setShareOpen: (v) => set({ shareOpen: v }),
      pageConfig: null,
      setPageConfig: (cfg) => set({ pageConfig: cfg }),
      watchdogModalOpen: false,
      setWatchdogModalOpen: (v) => set({ watchdogModalOpen: v }),
    }),
    {
      name: 'verdict_notifications',
      partialize: (s) => ({ notifications: s.notifications, voiceAutoSpeak: s.voiceAutoSpeak }),
    },
  ),
);
