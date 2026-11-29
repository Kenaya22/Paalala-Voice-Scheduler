import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Budget, Expense, Item, Settings, VoiceLog } from '../types';
import { dayKey } from '../logic/schedule';

export const STORAGE_KEY = 'paalala:data';
export const DATA_VERSION = 2;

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
  theme: 'system',
  followUps: { time: true, repeat: true, priority: true },
  autoListen: true
};

interface Snapshot {
  items: Item[];
  expenses: Expense[];
  budgets: Budget[];
}

interface DataState {
  items: Item[];
  expenses: Expense[];
  budgets: Budget[];
  logs: VoiceLog[];
  settings: Settings;
  onboarded: boolean;
  fired: string[];
  snoozes: Snooze[];
  lastCheck?: string;
  lastBriefing?: string;
  /** previous data, for Undo (not saved) */
  undoItems: Snapshot | null;
  undoLabel: string;

  addItem: (item: Item) => void;
  addExpense: (e: Expense) => void;
  updateExpense: (id: string, patch: Partial<Expense>) => void;
  removeExpense: (id: string) => void;
  setBudget: (b: Budget) => void;
  removeBudget: (category: string, period: Budget['period']) => void;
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
  importData: (data: { items: Item[]; expenses?: Expense[]; budgets?: Budget[]; logs?: VoiceLog[]; settings?: Partial<Settings> }) => void;
  resetAll: () => void;
}

const snap = (s: Snapshot): Snapshot => ({ items: s.items, expenses: s.expenses, budgets: s.budgets });

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));

export const useData = create<DataState>()(
  persist(
    (set, get) => ({
      items: [],
      expenses: [],
      budgets: [],
      logs: [],
      settings: defaultSettings,
      onboarded: false,
      fired: [],
      snoozes: [],
      undoItems: null,
      undoLabel: '',

      addExpense: (e) => set((s) => ({ undoItems: snap(s), undoLabel: 'Added', expenses: [...s.expenses, e] })),
      updateExpense: (id, patch) =>
        set((s) => ({ undoItems: snap(s), undoLabel: 'Updated', expenses: s.expenses.map((e) => (e.id === id ? { ...e, ...patch } : e)) })),
      removeExpense: (id) => set((s) => ({ undoItems: snap(s), undoLabel: 'Deleted', expenses: s.expenses.filter((e) => e.id !== id) })),
      setBudget: (b) =>
        set((s) => ({
          undoItems: snap(s),
          undoLabel: 'Budget',
          budgets: [...s.budgets.filter((x) => !(x.category === b.category && x.period === b.period)), b]
        })),
      removeBudget: (category, period) =>
        set((s) => ({ undoItems: snap(s), undoLabel: 'Deleted', budgets: s.budgets.filter((x) => !(x.category === category && x.period === period)) })),
      addItem: (item) => set((s) => ({ undoItems: snap(s), undoLabel: 'Added', items: [...s.items, item] })),
      updateItem: (id, patch, label = 'Updated') =>
        set((s) => ({ undoItems: snap(s), undoLabel: label, items: s.items.map((it) => (it.id === id ? { ...it, ...patch } : it)) })),
      removeItem: (id) => set((s) => ({ undoItems: snap(s), undoLabel: 'Deleted', items: s.items.filter((it) => it.id !== id) })),
      toggleDone: (id, day) =>
        set((s) => ({
          undoItems: snap(s),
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
        if (prev) set({ ...prev, undoItems: null });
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
          undoItems: snap(s),
          undoLabel: 'Imported',
          items: data.items,
          expenses: data.expenses ?? s.expenses,
          budgets: data.budgets ?? s.budgets,
          logs: data.logs ?? s.logs,
          settings: { ...s.settings, ...(data.settings ?? {}), version: DATA_VERSION }
        })),
      resetAll: () =>
        set({ items: [], expenses: [], budgets: [], logs: [], settings: defaultSettings, onboarded: false, fired: [], snoozes: [], undoItems: null, lastCheck: undefined, lastBriefing: undefined })
    }),
    {
      name: STORAGE_KEY,
      version: DATA_VERSION,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        items: s.items,
        expenses: s.expenses,
        budgets: s.budgets,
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
        if (version < 2) {
          p.expenses = p.expenses ?? [];
          p.budgets = p.budgets ?? [];
        }
        return p as DataState;
      },
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<DataState>;
        return {
          ...current,
          ...p,
          expenses: p.expenses ?? [],
          budgets: p.budgets ?? [],
          settings: { ...defaultSettings, ...(p.settings ?? {}), followUps: { ...defaultSettings.followUps, ...(p.settings?.followUps ?? {}) }, version: DATA_VERSION }
        };
      }
    }
  )
);
