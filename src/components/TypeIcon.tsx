import { Bell, CalendarDays, CheckSquare } from 'lucide-react';
import type { ItemType } from '../types';

export const TYPE_LABEL: Record<ItemType, string> = { event: 'Event', reminder: 'Reminder', task: 'Task' };

/** Text color class per type (icons and labels, never color alone). */
export const TYPE_TEXT: Record<ItemType, string> = { event: 'text-event-ink', reminder: 'text-reminder-ink', task: 'text-task-ink' };
export const TYPE_BG: Record<ItemType, string> = {
  event: 'bg-gradient-to-br from-event/25 to-event/5',
  reminder: 'bg-gradient-to-br from-reminder/25 to-reminder/5',
  task: 'bg-gradient-to-br from-task/25 to-task/5'
};
export const TYPE_BORDER: Record<ItemType, string> = { event: 'border-event', reminder: 'border-reminder', task: 'border-task' };
export const TYPE_DOT: Record<ItemType, string> = { event: 'bg-event', reminder: 'bg-reminder', task: 'bg-task' };

export function TypeIcon({ type, size = 16, className = '' }: { type: ItemType; size?: number; className?: string }) {
  const Icon = type === 'event' ? CalendarDays : type === 'reminder' ? Bell : CheckSquare;
  return <Icon size={size} className={`${TYPE_TEXT[type]} shrink-0 ${className}`} aria-label={TYPE_LABEL[type]} role="img" />;
}
