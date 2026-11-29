import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Item, Settings, VoiceLog } from '../types';
import { dayKey } from '../logic/schedule';

export const STORAGE_KEY = 'paalala:data';
export const DATA_VERSION = 1;

export interface Snooze {
  id: string;
  itemId: string;
  title: string;
  fireAt: string;
}

export const defaultSettings: Settings = {
  version: DATA_VERSION,
  name: '',
  lang: 'fil-PH',
  defaultReminder: 15,
  quietHours: { enabled: true, start: '22:00', end: '07:00' },
  briefingEnabled: false,
  briefingTime: '07:00',
  voiceReplies: true,
  theme: 'system'
};

interface DataState {
  items: Item[];
  logs: VoiceLog[];
  settings: Settings;
  onboarded: boolean;
  fired: string[];
  snoozes: Snooze[];
  lastCheck?: string;
  lastBriefing?: string;
  /** previous items, for Undo (not saved) */
  undoItems: Item[] | null;
  undoLabel: string;

  addItem: (item: Item) => void;
  updateItem: (id: string, patch: Partial<Item>, label?: string) => void;
  removeItem: (id: string) => void;
  toggleDone: (id: string, day?: Date) => void;
  reorder: (ids: string[]) => void;
  undo: () => void;
  addLog: (log: VoiceLog) => void;
  updateLog: (id: string, patch: Partial<VoiceLog>) => void;
  removeLog: (id: string) => void;
  clearLogs: () => void;
  updateSettings: (patch: Partial<Settings>) => void;
  setOnboarded: (v: boolean) => void;
  markFired: (keys: string[], at: Date) => void;
  addSnooze: (s: Snooze) => void;
  removeSnooze: (id: string) => void;
  setLastBriefing: (day: string) => void;
  importData: (data: { items: Item[]; logs?: VoiceLog[]; settings?: Partial<Settings> }) => void;
  resetAll: () => void;
}

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));

export const useData = create<DataState>()(
  persist(
    (set, get) => ({
      items: [],
      logs: [],
      settings: defaultSettings,
      onboarded: false,
      fired: [],
      snoozes: [],
      undoItems: null,
      undoLabel: '',

      addItem: (item) => set((s) => ({ undoItems: s.items, undoLabel: 'Added', items: [...s.items, item] })),
      updateItem: (id, patch, label = 'Updated') =>
        set((s) => ({ undoItems: s.items, undoLabel: label, items: s.items.map((it) => (it.id === id ? { ...it, ...patch } : it)) })),
      removeItem: (id) => set((s) => ({ undoItems: s.items, undoLabel: 'Deleted', items: s.items.filter((it) => it.id !== id) })),
      toggleDone: (id, day) =>
        set((s) => ({
          undoItems: s.items,
          undoLabel: 'Marked',
          items: s.items.map((it) => {
            if (it.id !== id) return it;
            if (it.repeat) {
              const k = dayKey(day ?? new Date());
              const list = it.doneDates ?? [];
              return { ...it, doneDates: list.includes(k) ? list.filter((x) => x !== k) : [...list, k] };
            }
            return { ...it, done: !it.done };
          })
        })),
      reorder: (ids) =>
        set((s) => ({ items: s.items.map((it) => (ids.includes(it.id) ? { ...it, order: ids.indexOf(it.id) } : it)) })),
      undo: () => {
        const prev = get().undoItems;
        if (prev) set({ items: prev, undoItems: null });
      },
      addLog: (log) => set((s) => ({ logs: [log, ...s.logs].slice(0, 300) })),
      updateLog: (id, patch) => set((s) => ({ logs: s.logs.map((l) => (l.id === id ? { ...l, ...patch } : l)) })),
      removeLog: (id) => set((s) => ({ logs: s.logs.filter((l) => l.id !== id) })),
      clearLogs: () => set({ logs: [] }),
      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      setOnboarded: (v) => set({ onboarded: v }),
      markFired: (keys, at) => set((s) => ({ fired: [...s.fired, ...keys].slice(-500), lastCheck: at.toISOString() })),
      addSnooze: (sn) => set((s) => ({ snoozes: [...s.snoozes, sn] })),
      removeSnooze: (id) => set((s) => ({ snoozes: s.snoozes.filter((x) => x.id !== id) })),
      setLastBriefing: (day) => set({ lastBriefing: day }),
      importData: (data) =>
        set((s) => ({
          undoItems: s.items,
          undoLabel: 'Imported',
          items: data.items,
          logs: data.logs ?? s.logs,
          settings: { ...s.settings, ...(data.settings ?? {}), version: DATA_VERSION }
        })),
      resetAll: () =>
        set({ items: [], logs: [], settings: defaultSettings, onboarded: false, fired: [], snoozes: [], undoItems: null, lastCheck: undefined, lastBriefing: undefined })
    }),
    {
      name: STORAGE_KEY,
      version: DATA_VERSION,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        items: s.items,
        logs: s.logs,
        settings: s.settings,
        onboarded: s.onboarded,
        fired: s.fired,
        snoozes: s.snoozes,
        lastCheck: s.lastCheck,
        lastBriefing: s.lastBriefing
      }),
      // Future data versions add their upgrade steps here.
      migrate: (persisted, version) => {
        const p = (persisted ?? {}) as Partial<DataState>;
        if (version < 1) p.settings = { ...defaultSettings, ...(p.settings ?? {}) };
        return p as DataState;
      },
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<DataState>;
        return { ...current, ...p, settings: { ...defaultSettings, ...(p.settings ?? {}) } };
      }
    }
  )
);
