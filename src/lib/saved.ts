// What's kept on the device, read back field by field: a damaged part goes, the rest stays. No DOM here.
import { readBuilding, type Building } from './plan.ts';
import { earned, readDuties, starters, TREASURES, type Duty, type TreasureId } from './duties.ts';

export type Timer = { duty: string; start: number; end: number };
export type Saved = {
  v: 1;
  duties: Duty[];
  /** Duties done, ever. */
  total: number;
  /** Parcels opened; the first so many treasures are in the house. */
  opened: number;
  /** Treasures put away. */
  hidden: TreasureId[];
  timers: Timer[];
};
/** `facade` is the front door's colour. */
export type Taste = { facade: number; number: string; building: Building; light: 'real' | 'day' | 'night'; sound: boolean; calm: boolean };

const object = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const count = (v: unknown, max = 1e6) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 ? Math.min(v, max) : 0);
/** A timer nobody has answered is forgotten after this long. */
export const FORGET = 6 * 3600e3;

export const fresh = (now: number): Saved => ({ v: 1, duties: starters(now), total: 0, opened: 0, hidden: [], timers: [] });

export function readSaved(v: unknown, now: number): Saved | undefined {
  if (!object(v)) return;
  const duties = readDuties(v.duties);
  if (!duties) return;
  const total = count(v.total);
  const time = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;
  return {
    v: 1, duties, total,
    opened: Math.min(count(v.opened, TREASURES.length), Math.max(earned(total), count(v.opened, TREASURES.length))),
    hidden: Array.isArray(v.hidden) ? TREASURES.map(([id]) => id).filter((id) => (v.hidden as unknown[]).includes(id)) : [],
    timers: Array.isArray(v.timers)
      ? v.timers.filter((q): q is Timer => object(q) && time(q.start) && time(q.end) && q.end >= q.start && q.end - q.start <= 601 * 60e3 && now - q.end < FORGET && duties.some((d) => d.id === q.duty)).map(({ duty, start, end }) => ({ duty, start, end }))
      : [],
  };
}
export function readTaste(v: unknown): Taste {
  const o = object(v) ? v : {};
  return {
    facade: count(o.facade, 5),
    number: typeof o.number === 'string' && o.number.trim() ? o.number.trim().slice(0, 4) : '7',
    // Before there were other houses, only the end of the row was kept, and it lay further up.
    building: readBuilding(object(o.building) ? o.building : { end: o.end }),
    light: o.light === 'day' || o.light === 'night' ? o.light : 'real',
    sound: o.sound !== false,
    calm: o.calm === true,
  };
}
