// Which house it is and which room stands where. No DOM and no 3D here: the settings draw it, src/house builds it.
import type { PropId } from './duties.ts';

export const ROOMS = ['kitchen', 'living', 'nursery', 'office', 'bedroom', 'dressing', 'bath', 'hobby'] as const;
export type RoomId = (typeof ROOMS)[number];
export const HOUSES = ['row', 'town', 'villa', 'flat'] as const;
export type HouseId = (typeof HOUSES)[number];
export type End = 'left' | 'middle' | 'right';
export type Washer = 'kitchen' | 'bath';

/** How wide each house is in rooms, how many storeys it can have (the first is the usual one), and its wall's colour. */
export const KINDS: Record<HouseId, { cols: 2 | 3; storeys: [number, number]; wall: number; alone?: true }> = {
  row: { cols: 2, storeys: [3, 2], wall: 0 },
  town: { cols: 2, storeys: [3, 4], wall: 4 },
  villa: { cols: 3, storeys: [2, 1], wall: 1, alone: true },
  flat: { cols: 3, storeys: [1, 2], wall: 0 },
};
/** Colours for the outside walls. */
export const WALLS = ['#fbfaf6', '#f6e3b4', '#f3c1a9', '#bcd8c4', '#b7cfe6', '#e3bccb'] as const;

/** What stands where at first: the ground floor from the left, then up. What doesn't fit comes last. */
const USUAL: Record<string, RoomId[]> = {
  row3: ['kitchen', 'living', 'nursery', 'office', 'bedroom', 'dressing', 'bath', 'hobby'],
  row2: ['kitchen', 'living', 'nursery', 'bedroom', 'bath', 'office', 'dressing', 'hobby'],
  town3: ['kitchen', 'living', 'nursery', 'bath', 'bedroom', 'office', 'dressing', 'hobby'],
  town4: ['kitchen', 'living', 'nursery', 'bath', 'bedroom', 'dressing', 'office', 'hobby'],
  villa2: ['kitchen', 'living', 'office', 'nursery', 'bedroom', 'bath', 'dressing', 'hobby'],
  villa1: ['kitchen', 'living', 'bedroom', 'nursery', 'bath', 'office', 'dressing', 'hobby'],
  flat1: ['kitchen', 'living', 'bedroom', 'nursery', 'bath', 'office', 'dressing', 'hobby'],
  flat2: ['kitchen', 'living', 'office', 'nursery', 'bedroom', 'bath', 'dressing', 'hobby'],
};

export type Building = { house: HouseId; storeys: Partial<Record<HouseId, number>>; end: End; wall: Partial<Record<HouseId, number>>; washer: Washer; rooms: Record<string, RoomId[]> };
export type Plan = { house: HouseId; cols: number; storeys: number; end: End; wall: number; washer: RoomId; key: string; /** Those in the house, cell by cell. */ rooms: RoomId[]; /** The others. */ away: RoomId[] };

const object = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const oneOf = <T extends string>(list: readonly T[], v: unknown, other: T): T => (list.includes(v as T) ? (v as T) : other);

/** Read back field by field; an arrangement counts only when every room is in it exactly once. */
export function readBuilding(o: Record<string, unknown>): Building {
  const storeys: Building['storeys'] = {};
  const wall: Building['wall'] = {};
  for (const h of HOUSES) {
    const n = object(o.storeys) ? o.storeys[h] : undefined;
    if (KINDS[h].storeys.includes(n as number)) storeys[h] = n as number;
    const w = object(o.wall) ? o.wall[h] : undefined;
    if (Number.isInteger(w) && (w as number) >= 0 && (w as number) < WALLS.length) wall[h] = w as number;
  }
  const rooms: Building['rooms'] = {};
  if (object(o.rooms)) for (const k of Object.keys(USUAL)) {
    const list = o.rooms[k];
    if (Array.isArray(list) && list.length === ROOMS.length && ROOMS.every((r) => list.includes(r))) rooms[k] = [...list];
  }
  return { house: oneOf(HOUSES, o.house, 'row'), storeys, end: oneOf(['left', 'middle', 'right'], o.end, 'right'), wall, washer: oneOf(['kitchen', 'bath'], o.washer, 'kitchen'), rooms };
}

const sort = (b: Building) => `${b.house}${b.storeys[b.house] ?? KINDS[b.house].storeys[0]}`;
export function planOf(b: Building): Plan {
  const { cols, storeys: some, alone } = KINDS[b.house];
  const storeys = b.storeys[b.house] ?? some[0];
  const all = b.rooms[sort(b)] ?? USUAL[sort(b)];
  const rooms = all.slice(0, cols * storeys);
  // The washing machine goes where it's wanted, or else where there's a place for it.
  const other: Washer = b.washer === 'kitchen' ? 'bath' : 'kitchen';
  const washer = !rooms.includes(b.washer) && rooms.includes(other) ? other : b.washer;
  const end = alone ? 'right' : b.end;
  const wall = b.wall[b.house] ?? KINDS[b.house].wall;
  return { house: b.house, cols, storeys, end, wall, washer, rooms, away: all.slice(cols * storeys), key: [b.house, storeys, end, wall, washer].join() };
}
/** Two rooms change places; one of them may be outside the house. */
export function swapped(b: Building, one: RoomId, two: RoomId): Building['rooms'] {
  const all = b.rooms[sort(b)] ?? USUAL[sort(b)];
  return { ...b.rooms, [sort(b)]: all.map((r) => (r === one ? two : r === two ? one : r)) };
}
export const arranged = (b: Building) => !!b.rooms[sort(b)];
export function usual(b: Building): Building['rooms'] {
  const { [sort(b)]: _, ...rest } = b.rooms;
  return rest;
}

/** The room a duty's thing stands in; without one it's in several, or outside. */
export function roomOf(prop: PropId, plan: Pick<Plan, 'washer'>): RoomId | undefined {
  if (prop === 'laundry') return plan.washer;
  return ({ dishwasher: 'kitchen', diapers: 'nursery', toys: 'nursery', bed: 'bedroom', bath: 'bath', vacuum: 'living', note: 'living' } as Partial<Record<PropId, RoomId>>)[prop];
}
