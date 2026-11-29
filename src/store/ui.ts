import { create } from 'zustand';
import type { Parsed } from '../voice/parser/intent';

export type Tab = 'today' | 'calendar' | 'tasks' | 'history' | 'settings';

export interface Toast {
  id: number;
  text: string;
  undo?: boolean;
}

export interface Confirm {
  text: string;
  onYes: () => void;
}

export interface Alert {
  key: string;
  itemId: string;
  title: string;
  body: string;
}

interface UIState {
  tab: Tab;
  listening: boolean;
  transcript: string;
  preview: (Parsed & { logId: string; source: 'voice' | 'typed' }) | null;
  answer: { title: string; text: string } | null;
  confirm: Confirm | null;
  toast: Toast | null;
  sheetItem: { id: string; day?: string } | null;
  /** next voice/typed command applies to this item ("Edit by voice") */
  editTarget: string | null;
  alerts: Alert[];
  calendarDay: string | null;
  lastSavedId: string | null;
  set: (p: Partial<UIState>) => void;
  showToast: (text: string, undo?: boolean) => void;
  pushAlert: (a: Alert) => void;
  dropAlert: (key: string) => void;
}

export const useUI = create<UIState>((set) => ({
  tab: 'today',
  listening: false,
  transcript: '',
  preview: null,
  answer: null,
  confirm: null,
  toast: null,
  sheetItem: null,
  editTarget: null,
  alerts: [],
  calendarDay: null,
  lastSavedId: null,
  set: (p) => set(p),
  showToast: (text, undo = false) => set({ toast: { id: Date.now(), text, undo } }),
  pushAlert: (a) => set((s) => ({ alerts: s.alerts.some((x) => x.key === a.key) ? s.alerts : [...s.alerts, a] })),
  dropAlert: (key) => set((s) => ({ alerts: s.alerts.filter((x) => x.key !== key) }))
}));
