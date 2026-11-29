import { describe, expect, it } from 'vitest';
import { format } from 'date-fns';
import { parse, type Parsed } from './intent';

// Tuesday, 1 December 2026, 10:00 AM (device local time)
const NOW = new Date(2026, 11, 1, 10, 0);
const fmt = (d?: Date) => (d ? format(d, 'yyyy-MM-dd HH:mm') : undefined);
const day = (d?: Date) => (d ? format(d, 'yyyy-MM-dd') : undefined);

interface Expect {
  intent?: Parsed['intent'];
  type?: Parsed['type'];
  title?: string;
  start?: string; // yyyy-MM-dd HH:mm
  end?: string;
  due?: string; // yyyy-MM-dd or yyyy-MM-dd HH:mm
  day?: string; // yyyy-MM-dd of start or due
  allDay?: boolean;
  repeat?: string; // "weekly:0" | "monthly:15,30" | "daily" | "yearly"
  reminders?: number[];
  guessed?: boolean;
  query?: string;
  time?: string; // HH:mm for move
}

const cases: [string, Expect][] = [
  // ── Examples from the plan ───────────────────────────────────────
  ['Paalala bukas alas tres ng hapon, meeting with client', { type: 'event', title: 'Meeting with client', start: '2026-12-02 15:00' }],
  ['Paalala bukas 3pm meeting with client, remind me 30 minutes before', { type: 'event', title: 'Meeting with client', start: '2026-12-02 15:00', reminders: [30] }],
  ['Meeting sa Lunes 10am with finance team', { type: 'event', title: 'Meeting with finance team', start: '2026-12-07 10:00', end: '2026-12-07 11:00' }],
  ['Paalala mamayang alas otso, inom gamot', { type: 'reminder', title: 'Inom gamot', start: '2026-12-01 20:00', reminders: [0] }],
  ['Task: submit report bago Biyernes', { type: 'task', title: 'Submit report', due: '2026-12-04', allDay: true }],
  ['Tuwing 15 at 30, bayad renta', { title: 'Bayad renta', repeat: 'monthly:15,30', day: '2026-12-15', allDay: true }],
  ['Every Sunday 9am mass', { type: 'event', title: 'Mass', repeat: 'weekly:0', start: '2026-12-06 09:00' }],
  ['Meeting bukas 2pm, paalalahanan mo ako 30 minutes bago', { type: 'event', start: '2026-12-02 14:00', reminders: [30] }],
  ['Dentist tomorrow 4pm remind me 1 hour before', { type: 'event', title: 'Dentist', start: '2026-12-02 16:00', reminders: [60] }],
  ['Paalala in 1 minute, test', { type: 'reminder', title: 'Test', start: '2026-12-01 10:01', reminders: [0] }],

  // ── Days ─────────────────────────────────────────────────────────
  ['Paalala ngayon 5pm tawagan si mama', { title: 'Tawagan si mama', start: '2026-12-01 17:00' }],
  ['Remind me today at 3pm to buy milk', { title: 'Buy milk', start: '2026-12-01 15:00' }],
  ['Remind me tomorrow 8am to water the plants', { title: 'Water the plants', start: '2026-12-02 08:00' }],
  ['Bukas alas siyete ng umaga, jogging', { title: 'Jogging', start: '2026-12-02 07:00' }],
  ['Sa makalawa alas dos ng hapon, haircut', { title: 'Haircut', start: '2026-12-03 14:00' }],
  ['Day after tomorrow 6pm dinner with barkada', { type: 'event', title: 'Dinner with barkada', start: '2026-12-03 18:00' }],
  ['Sa Lunes 9am, team meeting', { type: 'event', title: 'Team meeting', start: '2026-12-07 09:00' }],
  ['Martes 1pm lunch with Ana', { type: 'event', start: '2026-12-08 13:00' }],
  ['Miyerkules alas kwatro ng hapon, piano lesson', { title: 'Piano lesson', start: '2026-12-02 16:00' }],
  ['Huwebes 7pm movie night', { title: 'Movie night', start: '2026-12-03 19:00' }],
  ['Biyernes 5:30pm happy hour', { start: '2026-12-04 17:30' }],
  ['Sabado 10am palengke', { title: 'Palengke', start: '2026-12-05 10:00' }],
  ['Linggo alas nuwebe ng umaga, simba', { type: 'event', title: 'Simba', start: '2026-12-06 09:00' }],
  ['Monday 8am standup meeting', { type: 'event', start: '2026-12-07 08:00' }],
  ['Next Friday 2pm call with supplier', { type: 'event', title: 'Call with supplier', start: '2026-12-04 14:00' }],
  ['this coming saturday 3pm birthday party ni Lolo', { type: 'event', start: '2026-12-05 15:00' }],
  ['sa susunod na Lunes alas diyes, enrollment', { start: '2026-12-07 10:00' }],
  ['next week team building', { type: 'task', due: '2026-12-07' }],
  ['Dec 5 2pm wedding ni Carla', { type: 'event', start: '2026-12-05 14:00' }],
  ['December 24 7pm noche buena', { title: 'Noche buena', start: '2026-12-24 19:00' }],
  ['ika-5 ng Disyembre alas tres, client visit', { start: '2026-12-05 15:00' }],
  ['Enero 1 bagong taon party 8pm', { type: 'event', start: '2027-01-01 20:00' }],
  ['Jan 15 renew passport', { day: '2027-01-15', allDay: true }],
  ['12/20 christmas party 6pm', { type: 'event', start: '2026-12-20 18:00' }],
  ['Nov 3 doctor appointment 9am', { type: 'event', start: '2027-11-03 09:00' }],
  ['Pebrero 14 dinner date 7pm', { type: 'event', start: '2027-02-14 19:00' }],
  ['15 December 10am board meeting', { type: 'event', start: '2026-12-15 10:00' }],
  ['Hunyo 12 2027 independence day parade 8am', { start: '2027-06-12 08:00' }],
  ['sa ika-10 alas onse, bayad kuryente', { title: 'Bayad kuryente', start: '2026-12-10 11:00' }],
  ['on the 28th 4pm car service', { start: '2026-12-28 16:00' }],

  // ── Times ────────────────────────────────────────────────────────
  ['Paalala 3pm kain', { start: '2026-12-01 15:00' }],
  ['Paalala 3:30 pm sundo kay Mia', { start: '2026-12-01 15:30' }],
  ['remind me 11am check email', { start: '2026-12-01 11:00' }],
  ['remind me at 9am tomorrow to pay bills', { start: '2026-12-02 09:00' }],
  ['bukas alas otso y medya ng umaga, exam', { type: 'event', start: '2026-12-02 08:30' }],
  ['bukas alas singko y kinse ng hapon, sundo sa school', { start: '2026-12-02 17:15' }],
  ['alas dose ng tanghali bukas, lunch', { type: 'event', start: '2026-12-02 12:00' }],
  ['bukas tanghali, tanghalian kasama si lola', { start: '2026-12-02 12:00' }],
  ['bukas ng hatinggabi, new year countdown', { start: '2026-12-02 00:00' }],
  ['tomorrow at noon, lunch meeting', { type: 'event', start: '2026-12-02 12:00' }],
  ['bukas alas dos ng madaling araw, flight to Cebu', { type: 'event', start: '2026-12-02 02:00' }],
  ['bukas alas dose ng gabi, bantay', { start: '2026-12-02 00:00' }],
  ['alas-tres bukas, merienda', { start: '2026-12-02 15:00', guessed: true }],
  ['alas 4:30 bukas, practice', { type: 'event', start: '2026-12-02 16:30' }],
  ['bukas 15:30 seminar', { type: 'event', start: '2026-12-02 15:30' }],
  ['bukas 7:45am briefing', { start: '2026-12-02 07:45' }],
  ['tomorrow at 7 in the evening dinner', { type: 'event', start: '2026-12-02 19:00' }],
  ['tomorrow 9 in the morning gym', { type: 'event', start: '2026-12-02 09:00' }],
  ['bukas ng umaga, mag-grocery', { start: '2026-12-02 08:00' }],
  ['mamayang gabi, labhan ang uniform', { start: '2026-12-01 19:00' }],
  ['tonight 9pm watch the game', { start: '2026-12-01 21:00' }],
  ['tomorrow at seven pm family dinner', { type: 'event', start: '2026-12-02 19:00' }],
  ['tomorrow three thirty pm parent teacher conference', { type: 'event', start: '2026-12-02 15:30' }],
  ['bukas 1030am interview', { type: 'event', start: '2026-12-02 10:30' }],
  ['bukas 2-4pm workshop', { start: '2026-12-02 14:00', end: '2026-12-02 16:00' }],
  ['meeting bukas 10am to 12pm', { type: 'event', start: '2026-12-02 10:00', end: '2026-12-02 12:00' }],
  ['meeting bukas 3pm for 2 hours', { type: 'event', start: '2026-12-02 15:00', end: '2026-12-02 17:00' }],
  ['Meeting bukas alas dos ng hapon ng isang oras', { start: '2026-12-02 14:00', end: '2026-12-02 15:00' }],
  ['sabado mula 9 hanggang 11am volunteer', { start: '2026-12-05 09:00', end: '2026-12-05 11:00' }],
  ['bukas 8 o\'clock breakfast meeting', { type: 'event', start: '2026-12-02 08:00' }],
  ['bukas bandang alas tres, meryenda', { start: '2026-12-02 15:00' }],
  ['bukas mga alas siyete ng gabi, inuman', { start: '2026-12-02 19:00' }],
  ['Lunes alas otso ng gabi, zoom with team', { type: 'event', start: '2026-12-07 20:00' }],
  ['Huwebes alas una ng hapon, konsulta', { type: 'event', start: '2026-12-03 13:00' }],
  ['Bukas alas onse ng umaga, pa-renew lisensya', { start: '2026-12-02 11:00' }],

  // ── Ambiguous hours ──────────────────────────────────────────────
  ['Paalala alas tres, kunin ang laundry', { start: '2026-12-01 15:00', guessed: true }],
  ['Paalala alas otso, uminom ng vitamins', { start: '2026-12-01 20:00', guessed: true }],
  ['Paalala alas nuwebe, check oven', { start: '2026-12-01 21:00', guessed: true }],
  ['Paalala alas onse, kuha ng anak', { start: '2026-12-01 11:00', guessed: true }],
  ['bukas alas otso, pasok', { start: '2026-12-02 08:00', guessed: true }],
  ['bukas alas dos, bayad tuition', { start: '2026-12-02 14:00', guessed: true }],
  ['Lunes alas sais, aerobics', { start: '2026-12-07 18:00', guessed: true }],
  ['remind me at 4 to call dad', { start: '2026-12-01 16:00', title: 'Call dad', guessed: true }],
  ['remind me at 7 to feed the dog', { start: '2026-12-01 19:00', guessed: true }],
  ['mamaya alas sais, luto ng hapunan', { start: '2026-12-01 18:00' }],
  ['mamaya alas otso, inom gamot', { start: '2026-12-01 20:00' }],
  ['remind me 9am buy pandesal', { start: '2026-12-02 09:00' }],
  ['paalala 8:30 meeting prep', { start: '2026-12-01 20:30', guessed: true }],
  ['alas tres', { start: '2026-12-01 15:00', title: 'Paalala' }],

  // ── Relative times ───────────────────────────────────────────────
  ['remind me in 10 minutes to check the rice', { start: '2026-12-01 10:10', title: 'Check the rice' }],
  ['in 2 hours call the bank', { start: '2026-12-01 12:00', title: 'Call the bank' }],
  ['paalala sa loob ng 30 minuto, patayin ang kalan', { start: '2026-12-01 10:30', title: 'Patayin ang kalan' }],
  ['paalala pagkalipas ng isang oras, kunin ang sinampay', { start: '2026-12-01 11:00' }],
  ['paalala sa loob ng kalahating oras, tawagan si Ben', { start: '2026-12-01 10:30' }],
  ['in an hour stretch break', { start: '2026-12-01 11:00' }],
  ['remind me in 1 day to follow up', { start: '2026-12-02 10:00' }],
  ['15 minutes from now take medicine', { start: '2026-12-01 10:15' }],
  ['remind me in 5 mins turn off the stove', { start: '2026-12-01 10:05' }],

  // ── Repeat ───────────────────────────────────────────────────────
  ['araw-araw alas siyete ng umaga, inom vitamins', { repeat: 'daily', start: '2026-12-02 07:00' }],
  ['araw araw 9pm skincare', { repeat: 'daily', start: '2026-12-01 21:00' }],
  ['every day 6am walk', { repeat: 'daily', start: '2026-12-02 06:00' }],
  ['daily 8pm journal', { repeat: 'daily', start: '2026-12-01 20:00', title: 'Journal' }],
  ['tuwing Lunes 7am, staff meeting', { type: 'event', repeat: 'weekly:1', start: '2026-12-07 07:00' }],
  ['tuwing Martes 11am, labhan', { repeat: 'weekly:2', start: '2026-12-01 11:00' }],
  ['tuwing Martes 9am, report', { repeat: 'weekly:2', start: '2026-12-08 09:00' }],
  ['tuwing Lunes at Huwebes 6pm, badminton', { repeat: 'weekly:1,4', start: '2026-12-03 18:00' }],
  ['every monday, wednesday and friday 6am gym', { type: 'event', repeat: 'weekly:1,3,5', start: '2026-12-02 06:00' }],
  ['every weekday 8am standup', { repeat: 'weekly:1,2,3,4,5', start: '2026-12-02 08:00' }],
  ['weekends 9am pancake breakfast', { type: 'event', repeat: 'weekly:0,6', start: '2026-12-05 09:00' }],
  ['tuwing Sabado alas otso ng umaga, palengke', { repeat: 'weekly:6', start: '2026-12-05 08:00' }],
  ['tuwing Linggo alas diyes, misa', { type: 'event', repeat: 'weekly:0', start: '2026-12-06 10:00' }],
  ['tuwing 15 at 30 alas nuwebe ng umaga, sweldo check', { repeat: 'monthly:15,30', start: '2026-12-15 09:00' }],
  ['every 15th and 30th pay credit card', { repeat: 'monthly:15,30', day: '2026-12-15' }],
  ['tuwing ika-5 ng buwan, bayad internet', { repeat: 'monthly:5', day: '2026-12-05', title: 'Bayad internet' }],
  ['every 1st of the month 9am pay rent', { type: 'task', repeat: 'monthly:1', due: '2027-01-01 09:00' }],
  ['tuwing 31, transfer savings', { repeat: 'monthly:31', day: '2026-12-31' }],
  ['buwan-buwan bayad tubig sa ika-20', { repeat: 'monthly:20', day: '2026-12-20' }],
  ['monthly team lunch Dec 18 12pm', { repeat: 'monthly:18', type: 'event', start: '2026-12-18 12:00' }],
  ['weekly review biyernes 4pm', { repeat: 'weekly:5', start: '2026-12-04 16:00' }],
  ['taon-taon Dec 25 christmas', { repeat: 'yearly', day: '2026-12-25' }],
  ['yearly birthday ni nanay Mayo 10', { repeat: 'yearly', type: 'event', day: '2027-05-10' }],
  ['gabi-gabi 10pm lock the gate', { repeat: 'daily', start: '2026-12-01 22:00' }],
  ['kada Biyernes alas singko, payday treat', { repeat: 'weekly:5', start: '2026-12-04 17:00' }],

  // ── Reminder lead time ───────────────────────────────────────────
  ['Flight bukas 6am remind me 2 hours before', { start: '2026-12-02 06:00', reminders: [120] }],
  ['Exam sa Biyernes 8am, paalalahanan mo ako isang araw bago', { start: '2026-12-04 08:00', reminders: [1440] }],
  ['Interview Lunes 10am, 45 minutes before', { start: '2026-12-07 10:00', reminders: [45] }],
  ['bukas 3pm meeting, remind me the day before', { reminders: [1440] }],
  ['bukas 9am call, kalahating oras bago', { reminders: [30] }],
  ['checkup bukas 2pm remind me 15 mins before', { reminders: [15] }],
  ['bukas 4pm sundo, on time', { reminders: [0] }],
  ['bukas 10am meeting', { reminders: [15] }],

  // ── Type detection ───────────────────────────────────────────────
  ['Gawin: linisin ang kwarto', { type: 'task', title: 'Linisin ang kwarto', allDay: true }],
  ['task linisin ang garahe sa Sabado', { type: 'task', due: '2026-12-05' }],
  ['todo buy gift for Ana', { type: 'task', title: 'Buy gift for Ana' }],
  ['submit report by Friday', { type: 'task', title: 'Submit report', due: '2026-12-04' }],
  ['tapusin ang thesis bago Dec 15', { type: 'task', due: '2026-12-15' }],
  ['bayaran ang meralco bago ika-10', { type: 'task', due: '2026-12-10' }],
  ['submit expense report bukas 5pm', { type: 'task', due: '2026-12-02 17:00' }],
  ['deadline ng proposal sa Huwebes', { type: 'task', due: '2026-12-03' }],
  ['pay electric bill until December 20', { type: 'task', due: '2026-12-20' }],
  ['buy groceries', { type: 'task', title: 'Buy groceries', allDay: true }],
  ['zoom call with Japan team bukas 7am', { type: 'event' }],
  ['pa-checkup sa doktor Sabado 9am', { type: 'event' }],
  ['remind me tomorrow 7am to bring umbrella', { type: 'reminder', title: 'Bring umbrella' }],
  ['wag kalimutan ang susi bukas 7am', { type: 'reminder' }],
  ['klase sa Lunes 1pm', { type: 'event', title: 'Klase' }],

  // ── Ask day / free time ──────────────────────────────────────────
  ['Ano schedule ko ngayon?', { intent: 'ask_day', day: '2026-12-01' }],
  ['Ano schedule ko bukas?', { intent: 'ask_day', day: '2026-12-02' }],
  ["What's on today?", { intent: 'ask_day', day: '2026-12-01' }],
  ["What's on tomorrow?", { intent: 'ask_day', day: '2026-12-02' }],
  ['Anong lakad ko sa Sabado?', { intent: 'ask_day', day: '2026-12-05' }],
  ['Read my day', { intent: 'ask_day', day: '2026-12-01' }],
  ['what is my schedule on friday', { intent: 'ask_day', day: '2026-12-04' }],
  ['Kailan ako free this week?', { intent: 'free_time' }],
  ['Kailan ako bakante bukas?', { intent: 'free_time', day: '2026-12-02' }],
  ['when am I free on monday', { intent: 'free_time', day: '2026-12-07' }],

  // ── Move / cancel / done ─────────────────────────────────────────
  ['Ilipat yung meeting sa 4pm', { intent: 'move', query: 'meeting', time: '16:00' }],
  ['Ilipat ang dentist bukas', { intent: 'move', query: 'dentist', day: '2026-12-02' }],
  ['Move the client call to Friday 3pm', { intent: 'move', query: 'client call', day: '2026-12-04', time: '15:00' }],
  ['reschedule gym to 7am', { intent: 'move', query: 'gym', time: '07:00' }],
  ['Palitan ng 4pm', { intent: 'move', query: '', time: '16:00' }],
  ['Cancel yung dentist', { intent: 'cancel', query: 'dentist' }],
  ['Tanggalin ang meeting bukas', { intent: 'cancel', query: 'meeting', day: '2026-12-02' }],
  ['delete the gym reminder', { intent: 'cancel', query: 'gym reminder' }],
  ['Tapos na yung report', { intent: 'done', query: 'report' }],
  ['done laundry', { intent: 'done', query: 'laundry' }],
  ['report is done', { intent: 'done', query: 'report' }],
  ['nagawa ko na ang assignment', { intent: 'done', query: 'assignment' }],

  // ── Confirm / deny ───────────────────────────────────────────────
  ['Oo', { intent: 'confirm' }],
  ['Save', { intent: 'confirm' }],
  ['sige po', { intent: 'confirm' }],
  ['yes save it', { intent: 'confirm' }],
  ['hindi', { intent: 'deny' }],
  ['cancel', { intent: 'deny' }],
  ['wag na', { intent: 'deny' }]
];

function check(p: Parsed, e: Expect) {
  if (e.intent) expect(p.intent).toBe(e.intent);
  else expect(p.intent).toBe('add');
  if (e.type) expect(p.type).toBe(e.type);
  if (e.title !== undefined) expect(p.title).toBe(e.title);
  if (e.start) expect(fmt(p.start)).toBe(e.start);
  if (e.end) expect(fmt(p.end)).toBe(e.end);
  if (e.due) expect(e.due.length > 10 ? fmt(p.due) : day(p.due)).toBe(e.due);
  if (e.day) expect(day(p.start ?? p.due ?? p.date)).toBe(e.day);
  if (e.allDay !== undefined) expect(p.allDay).toBe(e.allDay);
  if (e.reminders) expect(p.reminders).toEqual(e.reminders);
  if (e.guessed !== undefined) expect(p.timeGuessed).toBe(e.guessed);
  if (e.query !== undefined) expect(p.query).toBe(e.query);
  if (e.time) expect(p.time ? `${String(p.time.h).padStart(2, '0')}:${String(p.time.m).padStart(2, '0')}` : undefined).toBe(e.time);
  if (e.repeat) {
    const r = p.repeat;
    const s = !r
      ? 'none'
      : r.freq === 'weekly'
        ? `weekly:${r.days.join(',')}`
        : r.freq === 'monthly'
          ? `monthly:${r.monthDays.join(',')}`
          : r.freq;
    expect(s).toBe(e.repeat);
  }
}

describe('Taglish parser', () => {
  it('has at least 150 example sentences', () => {
    expect(cases.length).toBeGreaterThanOrEqual(150);
  });
  for (const [sentence, e] of cases) {
    it(sentence, () => check(parse(sentence, { now: NOW, defaultReminder: 15 }), e));
  }
});

describe('time of day edge cases', () => {
  it('late night: ambiguous hour rolls to tomorrow', () => {
    const late = new Date(2026, 11, 1, 23, 30);
    expect(fmt(parse('paalala alas siyete, gising', { now: late }).start)).toBe('2026-12-02 07:00');
  });
  it('explicit time already passed today moves to tomorrow', () => {
    expect(fmt(parse('paalala 8am stretch', { now: NOW }).start)).toBe('2026-12-02 08:00');
  });
  it('mamaya at night picks the evening', () => {
    const eve = new Date(2026, 11, 1, 18, 0);
    expect(fmt(parse('mamaya alas nuwebe, tulog', { now: eve }).start)).toBe('2026-12-01 21:00');
  });
  it('monthly 31 clamps to end of February', async () => {
    const feb = new Date(2027, 1, 2, 10, 0);
    expect(day(parse('tuwing 31, transfer savings', { now: feb }).start)).toBe('2027-02-28');
  });
});
