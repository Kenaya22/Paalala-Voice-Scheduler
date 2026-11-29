export type ItemType = 'event' | 'reminder' | 'task';

export interface Repeat {
  freq: 'daily' | 'weekly' | 'monthly' | 'yearly';
  /** 0 = Sunday … 6 = Saturday (weekly) */
  days: number[];
  /** 1–31 (monthly); days past the month's end fall on its last day */
  monthDays: number[];
}

export interface Item {
  id: string;
  type: ItemType;
  title: string;
  /** ISO strings. Events and reminders use start (and end); tasks use due. */
  start?: string;
  end?: string;
  due?: string;
  allDay: boolean;
  repeat?: Repeat;
  /** minutes before start/due to remind */
  reminders: number[];
  done: boolean;
  /** For repeating items: yyyy-MM-dd of occurrences marked done */
  doneDates?: string[];
  notes?: string;
  source: 'voice' | 'typed';
  heard?: string;
  /** manual sort order for the Tasks tab */
  order?: number;
  /** 'high' items are flagged, sorted first and ring until dismissed */
  priority?: 'high' | 'normal';
  /** shared with this family (cloud) */
  familyId?: string;
  /** who it's for ("Ben"), set by "Paalala kay Ben…" */
  assignee?: string;
  /** last edit, for sync */
  updatedAt?: string;
  createdAt: string;
}

export interface VoiceLog {
  id: string;
  heard: string;
  parsed: string;
  itemId?: string;
  source: 'voice' | 'typed';
  createdAt: string;
}

export interface Settings {
  version: number;
  name: string;
  lang: 'fil-PH' | 'en-PH';
  defaultReminder: number;
  quietHours: { enabled: boolean; start: string; end: string };
  briefingEnabled: boolean;
  briefingTime: string;
  voiceReplies: boolean;
  theme: 'system' | 'light' | 'dark';
  /** Ask again when something is missing (time, repeat, priority) */
  followUps: { time: boolean; repeat: boolean; priority: boolean };
  /** After Paalala asks a question out loud, listen for the answer */
  autoListen: boolean;
}

export type MoneyKind = 'expense' | 'income';

export interface Expense {
  id: string;
  kind: MoneyKind;
  /** pesos */
  amount: number;
  category: string;
  note: string;
  /** ISO date-time it was spent */
  date: string;
  source: 'voice' | 'typed';
  heard?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Budget {
  /** a category id, or 'all' for the overall budget */
  category: string;
  amount: number;
  period: 'week' | 'month';
  updatedAt?: string;
}
