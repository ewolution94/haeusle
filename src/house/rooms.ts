// The rooms: each one is a module with its walls, floor, window and furniture, and can stand in any cell of the
// house. What a duty is about lives in things.ts and is put into the room's `inside`.
import * as THREE from 'three';
import type { Plan, RoomId } from '../lib/plan.ts';
import { ROOMS } from '../lib/plan.ts';
import { ball, bake, box, cone, cyl, ease, group, mix, Motion, paint, pattern, put, rect, ring, slab } from './kit.ts';
import { BACK, CELL, FRAME, FRONT, REAR, type Form } from './form.ts';

const fill = (c: string, more: (g: CanvasRenderingContext2D, px: number) => void) => (g: CanvasRenderingContext2D, px: number) => {
  g.fillStyle = c;
  g.fillRect(0, 0, px, px);
  more(g, px);
};
function planks(base: string, line: string, light: string) {
  return pattern(256, 1.2, fill(base, (g, px) => {
    for (let r = 0; r < 6; r++) {
      const y = (r * px) / 6;
      g.fillStyle = r % 2 ? light : base;
      g.fillRect(0, y, px, px / 6);
      g.fillStyle = line;
      g.fillRect(0, y, px, 2.5);
      g.fillRect(((r * 97) % px), y, 2.5, px / 6);
    }
  }));
}
const tiles = (a: string, b: string, size = 0.6) => pattern(128, size, fill(a, (g, px) => {
  g.fillStyle = b;
  g.fillRect(0, 0, px / 2, px / 2);
  g.fillRect(px / 2, px / 2, px / 2, px / 2);
}));
const stars = (base: string, dot: string) => pattern(256, 1.1, fill(base, (g, px) => {
  g.fillStyle = dot;
  for (const [x, y, r] of [[0.2, 0.25, 15], [0.7, 0.15, 7], [0.5, 0.6, 11], [0.85, 0.75, 16], [0.15, 0.8, 6]]) {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const q = i % 2 ? r * 0.45 : r;
      g.lineTo(x * px + Math.cos(a) * q, y * px + Math.sin(a) * q);
    }
    g.fill();
  }
}));
const stripes = (a: string, b: string) => pattern(128, 0.55, fill(a, (g, px) => {
  g.fillStyle = b;
  g.fillRect(0, 0, px / 2, px);
}));

const grid = (a: string, line: string) => pattern(128, 0.32, fill(a, (g, px) => {
  g.fillStyle = line;
  g.fillRect(0, 0, px, 5);
  g.fillRect(0, 0, 5, px);
}));
/** A flat painted area whose pattern runs in metres. */
function area(w: number, h: number, m: THREE.Material) {
  const geo = new THREE.PlaneGeometry(w, h);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
  const p = new THREE.Mesh(geo, m);
  p.receiveShadow = true;
  return p;
}


type Window = { x: number; y: number; w: number; h: number };
type Plot = {
  /** Where the module's own x starts: the furniture was drawn for the left (-1.4) or the right half (1.4) of a house. */
  mid: number;
  wall: () => THREE.Material;
  floor: () => THREE.Material;
  /** The two sides, and what the front shows there once it's open. */
  sides: [string, string];
  window: Window;
  furnish(g: THREE.Object3D, washer: boolean): void;
  /** A lamp from the ceiling: x, height, z, colour. */
  lamp?: [number, number, number, string];
};
const PLOTS: Record<RoomId, Plot> = {
  kitchen: { mid: -1.4, wall: () => tiles('#fff4d6', '#ffe6a6', 0.7), floor: () => tiles('#ffffff', '#7fcfc0', 0.8), sides: ['#ffcf5a', '#ffd977'], window: { x: -1.44, y: 1.08, w: 0.7, h: 0.89 }, lamp: [-1.0, 1.76, 0.7, '#e9566a'], furnish(g, washer) {
    // A run of units along the back, with room for the dishwasher (x -2.32) and the washing machine (x -1.5).
    // They stand on the left: seen from the end wall's side, the next wall hides the right.
    put(box(0.68, 1.9, 0.66, '#ff6f61', { r: 0.08 }), -0.41, 0.95, -1.42, g); // the fridge
    for (const y of [1.35, 0.6]) put(box(0.03, 0.36, 0.05, '#fff'), -0.67, y, -1.07, g);
    put(box(0.64, 0.015, 0.02, '#d9534a'), -0.41, 0.95, -1.085, g);
    if (!washer) (put(box(0.76, 0.8, 0.6, '#2f7f8f'), -1.5, 0.42, -1.45, g), put(box(0.5, 0.05, 0.03, '#fff', { r: 0.01 }), -1.5, 0.68, -1.14, g));
    put(box(0.32, 0.8, 0.6, '#2f7f8f'), -0.95, 0.42, -1.45, g);
    put(box(0.2, 0.05, 0.03, '#fff', { r: 0.01 }), -0.95, 0.68, -1.14, g);
    put(box(2.0, 0.08, 0.68, '#fff8ea'), -1.78, 0.89, -1.44, g);
    put(box(0.46, 0.06, 0.34, '#a9c4cc'), -1.12, 0.92, -1.44, g);
    put(cyl(0.02, 0.02, 0.26, '#dfe8ec'), -1.12, 1.05, -1.66, g);
    // A table with two stools, well in front: the machines behind it want to be seen.
    put(cyl(0.42, 0.42, 0.07, '#ffb347', { n: 32 }), -2.3, 0.66, 1.0, g);
    put(cyl(0.06, 0.2, 0.64, '#fff8ea'), -2.3, 0.32, 1.0, g);
    for (const [x, z] of [[-1.72, 1.35], [-1.78, 0.68]]) (put(cyl(0.17, 0.17, 0.08, '#e9566a'), x, 0.38, z, g), put(cyl(0.04, 0.12, 0.36, '#fff8ea'), x, 0.18, z, g));
    put(cyl(0.17, 0.1, 0.1, '#fff'), -2.3, 0.74, 1.0, g);
    for (const [x, z, c] of [[-2.35, 0.97, '#ff5a4f'], [-2.24, 1.01, '#ffd23f'], [-2.31, 1.07, '#7ac74f']] as const) put(ball(0.075, c), x, 0.81, z, g);
  } },
  living: { mid: 1.4, wall: () => stripes('#2fa79b', '#38b3a6'), floor: () => planks('#d99a5b', '#b97b40', '#e0a567'), sides: ['#48beb1', '#2fa79b'], window: { x: 1.0, y: 0.85, w: 1.25, h: 1.12 }, lamp: [1.4, 1.72, 0.35, '#ffd23f'], furnish(g) {
    put(box(1.62, 0.3, 0.72, '#ff8552', { r: 0.1 }), 1.55, 0.3, -1.24, g);
    put(box(1.62, 0.6, 0.24, '#f4753f', { r: 0.1 }), 1.55, 0.58, -1.56, g);
    for (const x of [0.76, 2.34]) put(box(0.22, 0.5, 0.74, '#f4753f', { r: 0.09 }), x, 0.4, -1.24, g);
    put(box(0.34, 0.32, 0.14, '#ffe08a', { r: 0.07 }), 1.15, 0.62, -1.3, g).rotation.z = 0.25;
    put(box(0.34, 0.32, 0.14, '#7be0d2', { r: 0.07 }), 1.95, 0.62, -1.3, g).rotation.z = -0.2;
    put(cyl(0.95, 0.95, 0.025, '#fff0cf', { n: 40 }), 1.4, 0.02, 0.35, g);
    put(cyl(0.72, 0.72, 0.03, '#ff9eb5', { n: 40 }), 1.4, 0.022, 0.35, g);
    put(cyl(0.42, 0.42, 0.035, '#fff0cf', { n: 40 }), 1.4, 0.024, 0.35, g);
  } },
  nursery: { mid: -1.4, wall: () => stars('#8f7ae6', '#ffd966'), floor: () => planks('#f1d3a4', '#d9b37c', '#f5dbb2'), sides: ['#7f69dc', '#a08cf0'], window: { x: -1.85, y: 0.85, w: 1.15, h: 1.12 }, furnish(g) {
    put(box(1.2, 0.1, 0.72, '#fff'), -0.8, 0.34, -1.3, g);
    put(box(1.1, 0.14, 0.62, '#ffd1dc', { r: 0.06 }), -0.8, 0.45, -1.3, g);
    put(box(0.3, 0.1, 0.44, '#fff', { r: 0.05 }), -1.16, 0.56, -1.3, g);
    for (const x of [-1.4, -0.2]) put(box(0.07, 0.95, 0.74, '#fff'), x, 0.48, -1.3, g);
    for (let i = 0; i < 9; i++) put(cyl(0.018, 0.018, 0.55, '#fff', { n: 8 }), -1.28 + i * 0.12, 0.66, -0.95, g);
    put(box(1.24, 0.05, 0.05, '#fff'), -0.8, 0.94, -0.95, g);
    put(box(1.1, 0.72, 0.56, '#ffd966'), -2.18, 0.38, -1.42, g);
    for (const y of [0.22, 0.52]) (put(box(0.98, 0.24, 0.03, '#ffe9a8'), -2.18, y, -1.13, g), put(ball(0.035, '#fff'), -2.18, y, -1.1, g));
    put(box(1.0, 0.09, 0.5, '#fff', { r: 0.04 }), -2.18, 0.78, -1.42, g);
    put(cyl(0.72, 0.72, 0.03, '#ffd966', { n: 5 }), -1.05, 0.02, 0.45, g);
  } },
  office: { mid: 1.4, wall: () => stripes('#7fd0f2', '#8dd6f5'), floor: () => planks('#d99a5b', '#b97b40', '#e0a567'), sides: ['#a2def7', '#7fd0f2'], window: { x: 0.95, y: 1.05, w: 1.0, h: 0.92 }, lamp: [1.5, 1.76, 0.2, '#ffffff'], furnish(g) {
    put(box(1.5, 0.06, 0.62, '#fff'), 1.5, 0.74, -1.3, g);
    for (const x of [0.82, 2.18]) put(box(0.05, 0.72, 0.56, '#e9566a'), x, 0.37, -1.3, g);
    put(box(0.72, 0.44, 0.04, '#2b2d42'), 1.45, 1.12, -1.42, g);
    put(box(0.65, 0.37, 0.045, '#66d9c5'), 1.45, 1.12, -1.415, g);
    put(box(0.1, 0.16, 0.08, '#2b2d42'), 1.45, 0.84, -1.44, g);
    put(box(0.46, 0.025, 0.16, '#dfe8ec', { r: 0.01 }), 1.42, 0.785, -1.12, g);
    put(cyl(0.05, 0.045, 0.11, '#ffd23f'), 1.98, 0.83, -1.18, g);
    put(cyl(0.22, 0.22, 0.09, '#3d9be0'), 1.5, 0.46, -0.45, g);
    put(box(0.42, 0.42, 0.08, '#3d9be0', { r: 0.035 }), 1.55, 0.8, -0.24, g).rotation.y = 0.15;
    put(cyl(0.035, 0.035, 0.4, '#2b2d42'), 1.5, 0.24, -0.45, g);
    put(cyl(0.05, 0.24, 0.07, '#2b2d42', { n: 5 }), 1.5, 0.05, -0.45, g);
    put(cyl(0.7, 0.7, 0.025, '#ffd966', { n: 36 }), 1.15, 0.02, 0.45, g);
    put(box(0.42, 1.75, 0.4, '#fff8ea'), 2.55, 0.88, -1.56, g);
    for (const [k, y] of [0.3, 0.86, 1.42].entries()) {
      put(box(0.35, 0.46, 0.03, '#d9b37c', { r: 0.01 }), 2.55, y, -1.355, g);
      ['#ff5d5d', '#ffd23f', '#3d9be0', '#57b36a'].forEach((c, i) => put(box(0.065, 0.3 + ((i + k) % 3) * 0.04, 0.04, c, { r: 0.01 }), 2.43 + i * 0.08, y - 0.05, -1.34, g));
    }
  } },
  bedroom: { mid: -1.4, wall: () => stars('#fbd9c4', '#fff3e6'), floor: () => planks('#c98f57', '#a8713c', '#d29a62'), sides: ['#f3b79b', '#f8cdb6'], window: { x: -2.05, y: 0.95, w: 1.2, h: 1.05 }, lamp: [-1.0, 1.74, 0.5, '#9a7be8'], furnish(g) {
    put(box(0.4, 0.46, 0.4, '#fff'), -2.5, 0.23, -1.25, g);
    put(cyl(0.03, 0.09, 0.22, '#c98f57'), -2.5, 0.57, -1.25, g);
    put(cyl(0.09, 0.16, 0.2, '#ffd966'), -2.5, 0.76, -1.25, g);
    put(cyl(0.62, 0.62, 0.025, '#fff6e6', { n: 36 }), -1.15, 0.02, 0.95, g);
  } },
  dressing: { mid: 1.4, wall: () => stripes('#f5b3c6', '#f8c2d1'), floor: () => planks('#f1d3a4', '#d9b37c', '#f5dbb2'), sides: ['#f8c6d3', '#f3a9be'], window: { x: 1.15, y: 0.95, w: 1.2, h: 1.05 }, lamp: [1.35, 1.74, 0.3, '#ffffff'], furnish(g) {
    put(box(0.95, 1.95, 0.55, '#ffffff'), 0.58, 0.98, -1.48, g);
    for (const q of [-0.23, 0.23]) (put(box(0.43, 1.8, 0.03, '#ffe3cf', { r: 0.02 }), 0.58 + q, 1.0, -1.2, g), put(ball(0.03, '#c98f57'), 0.58 + Math.sign(q) * 0.06, 1.0, -1.17, g));
    put(box(0.5, 0.34, 0.42, '#d9a66b'), 0.58, 2.12, -1.46, g);
    for (const x of [1.25, 2.35]) (put(cyl(0.025, 0.025, 1.5, '#2b2d42', { n: 10 }), x, 0.75, -1.05, g), put(box(0.05, 0.05, 0.5, '#2b2d42', { r: 0.02 }), x, 0.03, -1.05, g));
    put(cyl(0.02, 0.02, 1.16, '#2b2d42', { n: 8 }), 1.8, 1.49, -1.05, g).rotation.z = Math.PI / 2;
    ['#3d9be0', '#ffd23f', '#ffffff', '#e9566a', '#57c78a', '#9a7be8'].forEach((c, i) => {
      const x = 1.38 + i * 0.165;
      put(box(0.09, 0.62 + (i % 3) * 0.13, 0.4, c, { r: 0.035 }), x, 1.12 - (i % 3) * 0.065, -1.05, g);
      put(ring(0.035, 0.007, '#2b2d42'), x, 1.48, -1.05, g).rotation.y = Math.PI / 2;
    });
    for (const [x, c] of [[1.5, '#e9566a'], [1.66, '#e9566a'], [1.95, '#2b2d42'], [2.11, '#2b2d42']] as const) put(box(0.11, 0.09, 0.26, c, { r: 0.04 }), x, 0.05, -1.0, g);
    put(cyl(0.26, 0.26, 0.3, '#9a7be8', { n: 28 }), 0.62, 0.16, 0.0, g);
  } },
  bath: { mid: 0, wall: () => grid('#a9e4ea', '#f2fdff'), floor: () => tiles('#f4fbff', '#bfe3ec', 0.7), sides: ['#c3eef2', '#9adbe3'], window: { x: 0.2, y: 1.18, w: 0.85, h: 0.8 }, lamp: [0.1, 1.78, 0.3, '#ffffff'], furnish(g, washer) {
    // The tub is a thing; so is the washing machine, where otherwise a shelf with towels stands (x -0.98).
    if (!washer) {
      put(box(0.7, 1.5, 0.4, '#ffffff'), -0.98, 0.76, -1.55, g);
      for (const [k, y] of [0.34, 0.8, 1.24].entries()) {
        put(box(0.6, 0.38, 0.03, '#cfe4ea', { r: 0.01 }), -0.98, y, -1.345, g);
        for (let i = 0; i < 3; i++) put(cyl(0.085, 0.085, 0.2, ['#ff9eb5', '#ffd23f', '#66d9c5'][(i + k) % 3], { n: 14 }), -1.16 + i * 0.18, y - 0.08, -1.28, g).rotation.x = Math.PI / 2;
      }
    }
    put(box(0.36, 0.42, 0.2, '#ffffff', { r: 0.05 }), -0.3, 0.72, -1.62, g);
    put(cyl(0.2, 0.13, 0.4, '#ffffff'), -0.3, 0.2, -1.32, g);
    put(cyl(0.21, 0.21, 0.05, '#ff9eb5'), -0.3, 0.42, -1.32, g);
    // A basin on the left wall, with a mirror over it.
    put(box(0.42, 0.14, 0.5, '#fff', { r: 0.06 }), -1.18, 0.78, 0.15, g);
    put(cyl(0.07, 0.1, 0.72, '#fff'), -1.24, 0.37, 0.15, g);
    put(box(0.04, 0.62, 0.46, '#ffb347', { r: 0.02 }), -1.36, 1.45, 0.15, g);
    put(box(0.04, 0.52, 0.36, '#dff5ff', { r: 0.02 }), -1.345, 1.45, 0.15, g);
    put(box(1.05, 0.03, 0.62, '#ff9eb5', { r: 0.015 }), 0.62, 0.02, -0.35, g);
  } },
  hobby: { mid: 0, wall: () => stripes('#9ccf8a', '#a8d897'), floor: () => planks('#c98f57', '#a8713c', '#d29a62'), sides: ['#b9dfaa', '#8fc57d'], window: { x: -0.1, y: 1.0, w: 1.1, h: 1.0 }, lamp: [0.3, 1.74, 0.3, '#ffd23f'], furnish(g) {
    // Keys under the window, a guitar on the wall, an amplifier, a beanbag, an easel.
    put(box(1.3, 0.1, 0.4, '#2b2d42', { r: 0.03 }), 0.45, 0.78, -1.3, g);
    put(box(1.18, 0.03, 0.2, '#ffffff', { r: 0.008 }), 0.45, 0.835, -1.2, g);
    for (let i = 0; i < 14; i++) if (![2, 6, 9, 13].includes(i)) put(box(0.04, 0.03, 0.12, '#2b2d42', { r: 0.006 }), -0.06 + i * 0.078, 0.86, -1.24, g);
    for (const x of [-0.05, 0.95]) (put(box(0.05, 0.98, 0.05, '#9fb2bd'), x, 0.4, -1.3, g).rotation.z = 0.62), (put(box(0.05, 0.98, 0.05, '#9fb2bd'), x, 0.4, -1.27, g).rotation.z = -0.62);
    put(cyl(0.19, 0.19, 0.09, '#e9566a'), 0.45, 0.46, -0.65, g);
    put(cyl(0.05, 0.15, 0.42, '#2b2d42'), 0.45, 0.21, -0.65, g);
    put(ball(0.21, '#ff8a3d'), -0.95, 1.12, -1.72, g).scale.z = 0.3;
    put(ball(0.16, '#ff8a3d'), -0.95, 1.38, -1.72, g).scale.z = 0.32;
    put(cyl(0.065, 0.065, 0.02, '#5a3a24'), -0.95, 1.22, -1.655, g).rotation.x = Math.PI / 2;
    put(box(0.06, 0.62, 0.04, '#5a3a24', { r: 0.01 }), -0.95, 1.72, -1.7, g);
    put(box(0.11, 0.16, 0.05, '#5a3a24', { r: 0.02 }), -0.95, 2.08, -1.7, g);
    put(box(0.62, 0.52, 0.34, '#3b4050', { r: 0.04 }), -0.95, 0.27, -1.5, g);
    put(box(0.52, 0.34, 0.03, '#8b93a5', { r: 0.02 }), -0.95, 0.22, -1.33, g);
    put(cyl(0.66, 0.66, 0.025, '#fff0cf', { n: 36 }), -0.35, 0.02, 0.5, g);
    put(ball(0.4, '#3d9be0'), -0.75, 0.24, 0.45, g).scale.set(1.05, 0.68, 1);
    for (const [x, z, q] of [[0.85, 0.35, 0.12], [1.25, 0.35, -0.12], [1.05, 0.02, 0]] as const) put(cyl(0.022, 0.022, 1.45, '#c98f57', { n: 8 }), x, 0.7, z, g).rotation.set(z > 0.1 ? -0.1 : 0.14, 0, -q);
    const c = group(g, 1.05, 1.02, 0.36);
    c.rotation.x = -0.12;
    put(box(0.62, 0.5, 0.04, '#ffffff', { r: 0.01 }), 0, 0, 0, c);
    put(ball(0.09, '#ffd23f'), 0.15, 0.11, 0.02, c).scale.z = 0.2;
    put(box(0.56, 0.14, 0.02, '#57a75a', { r: 0.01 }), 0, -0.15, 0.018, c);
    put(box(0.2, 0.2, 0.02, '#e9566a', { r: 0.01 }), -0.12, -0.02, 0.022, c);
  } },
};
for (const id of ROOMS) if (!PLOTS[id]) throw new Error(id);

export type Room = {
  id: RoomId;
  g: THREE.Group;
  /** Its furniture stands in here, and the things of the duties. */
  inside: THREE.Group;
  window: Window;
  colour: string;
};
export type Rooms = ReturnType<typeof rooms>;

export function rooms(home: THREE.Object3D, form: Form, plan: Plan) {
  const list = new Map<RoomId, Room>();
  const bulb = new THREE.MeshStandardMaterial({ color: '#fff1c4', emissive: '#ffcf7a', emissiveIntensity: 0 });
  const lamps: THREE.Object3D[] = [];
  const th = 0.12;
  for (const id of ROOMS) {
    const { mid, wall, floor, sides, window: q, furnish, lamp } = PLOTS[id];
    const g = group(home);
    const inside = group(g, -mid);
    const hole: [number, number, number, number][] = [[q.x, q.y, q.w, q.h]];
    put(slab(rect(mid - CELL / 2, 0, CELL, 2.34), th, wall(), hole), 0, 0, BACK - th, inside);
    const a = area(CELL, FRONT - BACK, floor());
    a.rotation.x = -Math.PI / 2;
    put(a, 0, 0.004, 0, g);
    // The sides, and the garden wall's outside with the window's frame.
    const skin = group(g);
    for (const s of [0, 1]) {
      const b = area(FRONT - BACK, 2.34, paint(sides[s], { rough: 0.88 }));
      b.rotation.y = ((s ? -1 : 1) * Math.PI) / 2;
      put(b, (s ? 1 : -1) * (CELL / 2 - 0.055), 1.17, 0, skin);
    }
    put(slab(rect(mid - CELL / 2, -0.17, CELL, 2.41), 0.12, paint(form.plaster), hole), -mid, 0, REAR, skin);
    const f = group(skin, q.x - mid + q.w / 2, q.y + q.h / 2, REAR);
    for (const [w, h, x, y] of [[q.w + 0.14, 0.07, 0, q.h / 2 + 0.035], [q.w + 0.14, 0.07, 0, -q.h / 2 - 0.035], [0.07, q.h, q.w / 2 + 0.035, 0], [0.07, q.h, -q.w / 2 - 0.035, 0]]) put(box(w, h, 0.08, FRAME(), { r: 0.012 }), x, y, 0, f);
    put(box(q.w + 0.24, 0.05, 0.16, '#d5d8dc', { r: 0.01 }), 0, -q.h / 2 - 0.09, -0.05, f);
    bake(skin);
    const stuff = group(inside);
    furnish(stuff, plan.washer === id);
    bake(stuff);
    if (lamp) {
      const [x, high, z, c] = lamp;
      const h = group(inside, x, high, z);
      put(cyl(0.01, 0.01, 0.5, '#2b2d42', { n: 6 }), 0, 0.27, 0, h);
      put(cone(0.24, 0.22, c), 0, 0, 0, h);
      const b = put(ball(0.075, '#fff'), 0, -0.11, 0, h);
      b.material = bulb;
      b.castShadow = false;
      lamps.push(h);
    }
    list.set(id, { id, g, inside, window: q, colour: sides[0] });
  }
  // The mobile over the cot turns by itself.
  const mobile = group(list.get('nursery')!.inside, -0.8, 1.62, -0.9);
  put(cyl(0.008, 0.008, 0.66, '#fff', { n: 6 }), 0, 0.33, 0, mobile);
  put(ring(0.26, 0.014, '#fff'), 0, 0, 0, mobile).rotation.x = Math.PI / 2;
  for (let i = 0; i < 4; i++) {
    const w = (i * Math.PI) / 2;
    put(cyl(0.005, 0.005, 0.2, '#fff', { n: 5 }), Math.cos(w) * 0.26, -0.1, Math.sin(w) * 0.26, mobile);
    put(i % 2 ? ball(0.065, '#ffd23f') : box(0.11, 0.11, 0.05, '#ff6f91', { r: 0.03 }), Math.cos(w) * 0.26, -0.24, Math.sin(w) * 0.26, mobile);
  }

  const cell = (i: number) => new THREE.Vector3(form.x(i % form.cols), form.floors[Math.floor(i / form.cols)], 0);
  let now: RoomId[] = [];
  const settle = () => {
    for (const r of list.values()) {
      const i = now.indexOf(r.id);
      r.g.visible = i >= 0;
      r.g.scale.setScalar(1);
      if (i >= 0) r.g.position.copy(cell(i));
    }
  };
  return {
    list,
    mobile,
    lamps,
    night(n: number) {
      bulb.emissiveIntensity = n * 1.5;
    },
    has: (id: RoomId) => now.includes(id),
    get order() {
      return now;
    },
    /** Puts every room into its cell; with `motion` they pull out at the front, cross over and slide in. */
    async arrange(order: RoomId[], motion?: Motion) {
      const old = now;
      now = [...order];
      if (!motion) return settle();
      const moved = ROOMS.filter((id) => old.indexOf(id) !== now.indexOf(id));
      await Promise.all(moved.map(async (id, k) => {
        const { g } = list.get(id)!;
        const a = old.indexOf(id), b = now.indexOf(id);
        const from = a < 0 ? cell(b).add(new THREE.Vector3(0, 5, 3)) : cell(a);
        const to = b < 0 ? cell(a).add(new THREE.Vector3(0, 5, 3)) : cell(b);
        const out = 3.2 + (k % 3) * 1.1;
        g.visible = true;
        await motion.run(1.5, (t) => {
          const over = ease.io(THREE.MathUtils.clamp((t - 0.22) / 0.56, 0, 1));
          g.position.lerpVectors(from, to, over);
          g.position.z += out * ease.io(Math.min(1, t / 0.3, (1 - t) / 0.3));
          g.scale.setScalar(a < 0 ? mix(0.02, 1, over) : b < 0 ? mix(1, 0.02, over) : 1);
        }, ease.line, (k % 3) * 0.08);
      }));
      settle();
    },
  };
}
