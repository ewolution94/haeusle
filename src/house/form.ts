// The measures of the house that's built, worked out from the plan. One metre is one unit; the front looks to +z.
import * as THREE from 'three';
import { WALLS, type HouseId, type Plan } from '../lib/plan.ts';

export const FRONT = 1.8;
export const BACK = -1.8;
/** One room: its width with half a wall on either side. */
export const CELL = 2.8;
export const STOREY = 2.4;
export const WALL = 0.14;
export const FACE = FRONT + 0.11; // where the front's outside is
export const REAR = BACK - 0.24; // and the garden wall's
/** Between two blocks: a side garden. */
export const GAP = 7.5;
export const floorAt = (i: number) => 0.16 + STOREY * i;

type Style = { frame: string; next: string[]; pitched: boolean; shutters: boolean; balconies: boolean; roof: string; /** Houses in a block, and flats under and over ours. */ block: number; below: number; above: number };
export const STYLES: Record<HouseId, Style> = {
  row: { frame: '#4d576a', next: ['#f4f3ef', '#f8f6f1', '#f1f2f2'], pitched: false, shutters: false, balconies: false, roof: '', block: 4, below: 0, above: 0 },
  town: { frame: '#ffffff', next: ['#f3c1a9', '#bcd8c4', '#f2d68f', '#e3bccb', '#d9cdb8'], pitched: true, shutters: true, balconies: false, roof: '#b54335', block: 4, below: 0, above: 0 },
  villa: { frame: '#ffffff', next: ['#f7ead0', '#dfeadf', '#f6ddd0'], pitched: true, shutters: true, balconies: false, roof: '#8f4a3c', block: 1, below: 0, above: 0 },
  flat: { frame: '#4d576a', next: ['#efece4', '#f4f3ef'], pitched: false, shutters: false, balconies: true, roof: '', block: 2, below: 1, above: 1 },
};

/** Window frames, the roof's edge, pipes: the same all over the street. Set by `form`, before anything is built. */
let frame = STYLES.row.frame;
export const FRAME = () => frame;

export type Form = ReturnType<typeof form>;
export function form(plan: Plan) {
  const style = STYLES[plan.house];
  frame = style.frame;
  const { cols, storeys } = plan;
  const W = cols * CELL;
  const EDGE = W / 2 + WALL; // half of one house with its walls: the next one starts there
  const all = style.below + storeys + style.above;
  const eaves = floorAt(all) - 0.06; // the ceiling under the roof
  const rise = 1.8;
  const top = style.pitched ? eaves + 0.12 + rise : eaves + 0.44;
  const ridge = style.pitched ? (FACE + REAR) / 2 : 0;
  // How many of the block's other houses stand on our right, before it's mirrored for the left end.
  const count = Math.max(style.block, plan.end === 'middle' ? 3 : 1);
  const right = plan.end === 'middle' && count > 1 ? 1 : 0;
  const floors = Array.from({ length: storeys }, (_, i) => floorAt(style.below + i));
  return {
    ...plan, ...style, W, EDGE, all, eaves, rise, top, ridge, count, right, floors,
    side: (plan.end === 'left' ? -1 : 1) as 1 | -1,
    /** Our ends that nobody has built against. */
    free: (count === 1 ? [1, -1] : right ? [] : [plan.end === 'left' ? -1 : 1]) as (1 | -1)[],
    plaster: WALLS[plan.wall] as string,
    ceiling: floorAt(style.below + storeys) - 0.06,
    /** Where the block's right end is, and how wide it is. */
    R: EDGE + right * 2 * EDGE,
    BLOCK: count * 2 * EDGE,
    /** The middle of a column of rooms. */
    x: (col: number) => -W / 2 + CELL * (col + 0.5),
    /** The column with the front door. */
    door: cols === 3 ? 1 : cols - 1,
    /** The flue's mouth, where the smoke comes from. */
    chimney: new THREE.Vector3(-W / 2 + 0.9, top + (style.pitched ? 0.5 : 0.72), -0.55),
    /** The middle of what opens. */
    mid: new THREE.Vector3(0, (floors[0] + floorAt(style.below + storeys)) / 2, 0),
  };
}
