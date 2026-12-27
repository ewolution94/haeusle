// What a duty is and when it's due. No Svelte and no DOM, so the tests load it as it is. Every time is
// the device's own clock, and days are counted by the calendar (a clock change makes a day of 23 hours).

export const PROPS = [
  'windows', 'diapers', 'dishwasher', 'laundry', 'bin-black', 'bin-blue', 'bin-yellow', 'bin-brown',
  'vacuum', 'plants', 'bath', 'bed', 'toys', 'note',
] as const;
export type PropId = (typeof PROPS)[number];
/** How many notes the pinboard holds; every other thing stands in the house once. */
export const NOTES = 6;

export type Rhythm =
  | { every: 'times'; times: string[] }
  | { every: 'days'; days: number }
  /** A fixed weekday (0 = Sunday), every so many weeks counted from `from`; `eve`: from the evening before. */
  | { every: 'week'; day: number; weeks: number; from: string; eve: boolean };

export type Duty = {
  id: string;
  prop: PropId;
  /** Empty: the thing's own name, in the app's language. */
  name: string;
  rhythm: Rhythm;
  /** Minutes on the clock once it's started; 0 for none, -1 for airing by the season. */
  timer: number;
  /** Counts as the last time until it has been done once; 0 makes it due straight away. */
  base: number;
  /** When it was done, oldest first. */
  log: number[];
};

export type Status = {
  due: boolean;
  /** Since when it has been due; for one that isn't, when it will be. */
  at: number;
  /** 0 just done, 1 due: how full the bin is. */
  level: number;
  /** Days it has been waiting. */
  late: number;
};

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
export const LOG = 90;

const midnight = (t: number, days = 0) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime();
};
const at = (day: number, h: number, m = 0) => {
  const d = new Date(day);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m).getTime();
};
export const daysBetween = (a: number, b: number) => Math.round((midnight(b) - midnight(a)) / DAY);
const clamp = (n: number) => Math.max(0, Math.min(1, n));

export const lastDone = (d: Duty) => d.log.at(-1) ?? d.base;

/** The day's times as moments, for the days around `now`. */
function slots(times: string[], now: number) {
  const list: number[] = [];
  for (const day of [-1, 0, 1, 2]) {
    for (const time of [...times].sort()) {
      const [h, m] = time.split(':').map(Number);
      list.push(at(midnight(now, day), h, m));
    }
  }
  return list;
}

/** How long before its time a duty may already be done and still count: half the gap, at most 90 minutes. */
const early = (gap: number) => Math.min(90 * MIN, gap / 2);

/** The windows around a pick-up: from the evening before (or that morning) until noon. */
function pickup(r: Extract<Rhythm, { every: 'week' }>, k: number) {
  const [y, m, d] = r.from.split('-').map(Number);
  const day = new Date(y, m - 1, d + k * 7 * r.weeks).getTime();
  return { start: r.eve ? at(midnight(day, -1), 17) : at(day, 6), end: at(day, 12), day };
}

export function status(duty: Duty, now: number): Status {
  const r = duty.rhythm;
  const last = lastDone(duty);

  if (r.every === 'times') {
    const all = slots(r.times, now);
    const i = all.findLastIndex((s) => s <= now);
    const start = all[i];
    const next = all[i + 1];
    // A missed one is gone at the next one, and at three in the night at the latest.
    const over = Math.min(next, midnight(start, 1) + 3 * HOUR);
    const open = now < over && last < start - early(start - all[i - 1]);
    if (open) return { due: true, at: start, level: 1, late: 0 };
    // Done shortly before its time: the next one is the one after.
    const skip = last >= next - early(next - start) && last <= now;
    return { due: false, at: skip ? all[i + 2] : next, level: clamp((now - Math.max(last, start)) / (next - start)) * 0.9, late: 0 };
  }

  if (r.every === 'days') {
    if (!last) return { due: true, at: now, level: 1, late: 0 };
    const when = midnight(last, r.days);
    const late = daysBetween(when, now);
    if (now >= when) return { due: true, at: when, level: 1, late };
    return { due: false, at: when, level: clamp((now - last) / (when - last)) * 0.9, late: 0 };
  }

  const [y, m, d] = r.from.split('-').map(Number);
  let k = Math.floor(daysBetween(new Date(y, m - 1, d).getTime(), now) / (7 * r.weeks));
  while (pickup(r, k).end <= now) k++;
  const next = pickup(r, k);
  if (now >= next.start && last < next.start) return { due: true, at: next.start, level: 1, late: 0 };
  const coming = last >= next.start ? pickup(r, k + 1) : next;
  const since = Math.max(last, pickup(r, last >= next.start ? k : k - 1).start);
  return { due: false, at: coming.start, level: clamp((now - since) / (coming.start - since)) * 0.9, late: 0 };
}

/** How long to air, by the month: the colder it is outside, the faster the air is exchanged. */
export const airing = (month: number) => [5, 5, 10, 15, 20, 25, 25, 25, 20, 15, 10, 5][month];
export const minutes = (duty: Duty, now: number) => (duty.timer === -1 ? airing(new Date(now).getMonth()) : duty.timer);

export const dateKey = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
/** The next such weekday from today on. */
export const nextWeekday = (day: number, now: number) => dateKey(midnight(now, (day - new Date(now).getDay() + 7) % 7));

/** What each thing usually needs. */
export function usual(prop: PropId, now: number): Pick<Duty, 'rhythm' | 'timer'> {
  const days = (n: number, timer = 0) => ({ rhythm: { every: 'days' as const, days: n }, timer });
  const week = (day: number, weeks: number) => ({ rhythm: { every: 'week' as const, day, weeks, from: nextWeekday(day, now), eve: true }, timer: 0 });
  switch (prop) {
    case 'windows': return { rhythm: { every: 'times', times: ['08:00', '20:00'] }, timer: -1 };
    case 'diapers': return days(2);
    case 'dishwasher': return days(1);
    case 'laundry': return days(3, 90);
    case 'bin-black': return week(2, 2);
    case 'bin-blue': return week(4, 4);
    case 'bin-yellow': return week(3, 2);
    case 'bin-brown': return week(1, 2);
    case 'vacuum': return days(3);
    case 'plants': return days(7);
    case 'bath': return days(7);
    case 'bed': return days(14);
    case 'toys': return days(1);
    case 'note': return days(7);
  }
}

/** The house as it is on the first day: a few things are due, the others are on their way. */
export function starters(now: number): Duty[] {
  const ago: [PropId, number][] = [
    ['windows', 0], ['diapers', 0], ['dishwasher', 0], ['laundry', 1], ['vacuum', 2], ['plants', 3], ['bin-black', 0],
  ];
  return ago.map(([prop, days]) => ({ id: prop, prop, name: '', ...usual(prop, now), base: days ? midnight(now, -days) + 10 * HOUR : 0, log: [] }));
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const whole = (n: unknown, min: number, max: number) => typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max;
const object = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function readRhythm(v: unknown): Rhythm | undefined {
  if (!object(v)) return;
  if (v.every === 'times') {
    const times = Array.isArray(v.times) ? [...new Set(v.times.filter((t): t is string => typeof t === 'string' && TIME.test(t)))].sort().slice(0, 6) : [];
    return times.length ? { every: 'times', times } : undefined;
  }
  if (v.every === 'days') return whole(v.days, 1, 365) ? { every: 'days', days: v.days as number } : undefined;
  if (v.every === 'week' && whole(v.day, 0, 6) && whole(v.weeks, 1, 12) && typeof v.from === 'string' && /^\d{4}-\d\d-\d\d$/.test(v.from) && !Number.isNaN(Date.parse(v.from))) {
    return { every: 'week', day: v.day as number, weeks: v.weeks as number, from: v.from, eve: v.eve !== false };
  }
}

/** A duty read back from the device or a backup; undefined when it can't be used. */
export function readDuty(v: unknown): Duty | undefined {
  if (!object(v) || typeof v.id !== 'string' || !v.id) return;
  const rhythm = readRhythm(v.rhythm);
  if (!rhythm) return;
  const time = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0;
  return {
    id: v.id.slice(0, 40),
    prop: PROPS.includes(v.prop as PropId) ? (v.prop as PropId) : 'note',
    name: typeof v.name === 'string' ? v.name.slice(0, 40) : '',
    rhythm,
    timer: whole(v.timer, -1, 600) ? (v.timer as number) : 0,
    base: time(v.base) ? v.base : 0,
    log: Array.isArray(v.log) ? v.log.filter(time).sort((a, b) => a - b).slice(-LOG) : [],
  };
}

/** The whole list: damaged entries go, the others stay; a thing that's there twice becomes a note. */
export function readDuties(v: unknown): Duty[] | undefined {
  if (!Array.isArray(v)) return;
  const ids = new Set<string>();
  const used = new Set<PropId>();
  const list: Duty[] = [];
  for (const entry of v) {
    const duty = readDuty(entry);
    if (!duty || ids.has(duty.id)) continue;
    if (duty.prop !== 'note' && used.has(duty.prop)) duty.prop = 'note';
    if (duty.prop === 'note' && list.filter((d) => d.prop === 'note').length >= NOTES) continue;
    ids.add(duty.id);
    used.add(duty.prop);
    list.push(duty);
  }
  return list;
}

/** Things for the house, and after how many duties each one arrives. */
export const TREASURES = [
  ['gnome', 3], ['flamingo', 8], ['lights', 14], ['cock', 22], ['disco', 32],
  ['balloon', 44], ['duck', 58], ['train', 75], ['rocket', 95], ['ufo', 120],
] as const;
export type TreasureId = (typeof TREASURES)[number][0];
export const earned = (total: number) => TREASURES.filter(([, n]) => total >= n).length;
