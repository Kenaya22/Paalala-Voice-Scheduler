import { beforeEach, describe, expect, it } from 'vitest';
import { format } from 'date-fns';
import { parse } from '../voice/parser/intent';
import { applyAnswer, nextSlot, readAnswer, type PreviewState } from './followups';
import { useData } from '../store/store';

const NOW = new Date(2026, 11, 1, 10, 0); // Tue Dec 1 2026, 10:00
const pv = (s: string): PreviewState => ({ ...parse(s, { now: NOW }), logId: 'x', source: 'voice', asked: [], asking: null });
const fmt = (d?: Date) => (d ? format(d, 'yyyy-MM-dd HH:mm') : undefined);

beforeEach(() => useData.setState({ onboarded: true }));

describe('what is missing', () => {
  it('"schedule for 12 o\'clock this" has no title → asks the title first', () => {
    const p = pv("schedule for 12 o'clock this");
    expect(p.titleMissing).toBe(true);
    expect(nextSlot(p)).toBe('title');
  });
  it('no time said → asks the time', () => {
    const p = pv('Paalala bukas magsaing');
    expect(p.allDay).toBe(true);
    expect(nextSlot(p)).toBe('time');
  });
  it('time said, repeat not said → asks one time or every day', () => {
    expect(nextSlot(pv('Paalala magsasaing ako 7am'))).toBe('repeat');
  });
  it('everything said → only priority left', () => {
    const p = pv('Paalala araw-araw 7am magsaing');
    expect(p.repeatSaid).toBe(true);
    expect(nextSlot(p)).toBe('priority');
  });
  it('"isang beses lang" counts as answering repeat', () => {
    const p = pv('Paalala bukas 7am magsaing, isang beses lang');
    expect(p.repeatSaid).toBe(true);
    expect(p.repeat).toBeUndefined();
  });
  it('"importante" marks priority and nothing is asked', () => {
    const p = pv('Paalala bukas 9am bayad tuition, importante, isang beses lang');
    expect(p.priority).toBe('high');
    expect(p.title).toBe('Bayad tuition');
    expect(nextSlot(p)).toBeNull();
  });
  it('"in 10 minutes" never asks repeat', () => {
    const p = pv('remind me in 10 minutes check rice');
    expect(nextSlot({ ...p, priority: 'normal' })).toBeNull();
  });
  it('"buong araw" means no time question', () => {
    const p = pv('bukas buong araw seminar');
    expect(nextSlot(p)).toBe('repeat');
  });
  it('settings can turn questions off', () => {
    useData.setState({ settings: { ...useData.getState().settings, followUps: { time: false, repeat: false, priority: false } } });
    expect(nextSlot(pv('Paalala bukas magsaing'))).toBeNull();
    useData.setState({ settings: { ...useData.getState().settings, followUps: { time: true, repeat: true, priority: true } } });
  });
});

describe('reading answers', () => {
  const p = pv('Paalala bukas magsaing');
  it('time: "alas siyete ng umaga"', () => {
    const a = readAnswer('time', 'alas siyete ng umaga', p, NOW)!;
    expect(fmt(applyAnswer(p, a, NOW).start)).toBe('2026-12-02 07:00');
  });
  it("time: \"12 o'clock\" → noon", () => {
    const a = readAnswer('time', "12 o'clock", p, NOW)!;
    expect(fmt(applyAnswer(p, a, NOW).start)).toBe('2026-12-02 12:00');
  });
  it('time: "7 AM" today already passed → tomorrow', () => {
    const q = pv('Paalala magsaing');
    const a = readAnswer('time', '7 AM', q, NOW)!;
    expect(fmt(applyAnswer(q, a, NOW).start)).toBe('2026-12-02 07:00');
  });
  it('time: "buong araw" → all day', () => {
    const a = readAnswer('time', 'buong araw', p, NOW)!;
    expect(applyAnswer(p, a, NOW).allDay).toBe(true);
  });
  it('repeat: "araw-araw" / "every morning" → daily', () => {
    expect(readAnswer('repeat', 'araw-araw', p)).toEqual({ slot: 'repeat', repeat: { freq: 'daily', days: [], monthDays: [] } });
    expect((readAnswer('repeat', 'every morning', p) as { repeat: { freq: string } }).repeat.freq).toBe('daily');
  });
  it('repeat: "isang beses lang" / "hindi" → once', () => {
    expect(readAnswer('repeat', 'isang beses lang', p)).toEqual({ slot: 'repeat', repeat: null });
    expect(readAnswer('repeat', 'hindi', p)).toEqual({ slot: 'repeat', repeat: null });
  });
  it('repeat: "tuwing Lunes" → weekly Monday', () => {
    expect(readAnswer('repeat', 'tuwing Lunes', p)).toEqual({ slot: 'repeat', repeat: { freq: 'weekly', days: [1], monthDays: [] } });
  });
  it('priority: oo / hindi', () => {
    expect(readAnswer('priority', 'oo', p)).toEqual({ slot: 'priority', priority: 'high' });
    expect(readAnswer('priority', 'opo importante', p)).toEqual({ slot: 'priority', priority: 'high' });
    expect(readAnswer('priority', 'hindi', p)).toEqual({ slot: 'priority', priority: 'normal' });
  });
  it('title answer becomes the title', () => {
    const q = pv("schedule for 12 o'clock this");
    const a = readAnswer('title', 'lunch with Ana', q)!;
    expect(applyAnswer(q, a).title).toBe('Lunch with Ana');
  });
  it('gibberish is not an answer', () => {
    expect(readAnswer('priority', 'banana', p)).toBeUndefined();
    expect(readAnswer('time', 'banana', p)).toBeUndefined();
  });
});

describe('assign to a person', () => {
  it('"Paalala kay Ben, bayad tubig bukas"', () => {
    const p = parse('Paalala kay Ben, bayad tubig bukas 9am', { now: NOW });
    expect(p.assignee).toBe('Ben');
    expect(p.title).toBe('Bayad tubig');
  });
  it('"remind Mia to practice piano tomorrow 4pm"', () => {
    const p = parse('remind Mia to practice piano tomorrow 4pm', { now: NOW });
    expect(p.assignee).toBe('Mia');
    expect(p.title).toBe('Practice piano');
  });
  it('"para kay Lola, gamot 8pm"', () => expect(parse('para kay Lola, gamot 8pm', { now: NOW }).assignee).toBe('Lola'));
  it('"remind me" is not a person, "sundo kay Mia" stays in the title', () => {
    expect(parse('remind me tomorrow 7am to bring umbrella', { now: NOW }).assignee).toBeUndefined();
    const p = parse('bukas 3pm sundo kay Mia', { now: NOW });
    expect(p.assignee).toBeUndefined();
    expect(p.title).toBe('Sundo kay Mia');
  });
});
