// The house itself, its block and the street. One metre is one unit; the front looks to +z.
// Ours is the last of four white terraced houses under flat roofs, so three of its walls look outside:
// the street's, the garden's and the end wall. Which end it is (`end`: 1 right, -1 left) is a setting;
// everything around the house is built for the right one and mirrored for the left.
import * as THREE from 'three';
import { ball, bake, box, cone, cyl, group, paint, pattern, put, rect, slab } from './kit.ts';
import type { Season } from './sky.ts';

export const W = 5.6; // its width, x from -W/2
export const FRONT = 1.8;
export const BACK = -1.8;
export const FLOORS = [0.16, 2.56, 4.96]; // ground floor, first floor, top floor
export const CEILING = 7.3;
/** The top of the parapet. */
export const ROOF = 7.74;
const HALF = W / 2;
const WALL = 0.14;
/** Half of one house with its walls: the next one starts there. */
export const EDGE = HALF + WALL;
const FACE = FRONT + 0.11; // where the front's outside is
const REAR = BACK - 0.24; // and the garden wall's
/** Four houses, then a gap with a side garden. */
export const GAP = 7.5;
export const BLOCK = 8 * EDGE;

export const DOORS = ['#ff8a3d', '#f4b81f', '#e9566a', '#3d9be0', '#3fb08a', '#9a7be8'] as const;
const PLASTER = '#fbfaf6';
const NEXT = ['#f4f3ef', '#f8f6f1', '#f1f2f2'];
const FRAME = '#4d576a'; // window frames, the roof's edge, pipes
const WOOD = '#c98f57';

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

/** A flat painted area whose pattern runs in metres. */
function area(w: number, h: number, m: THREE.Material) {
  const geo = new THREE.PlaneGeometry(w, h);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
  const p = new THREE.Mesh(geo, m);
  p.receiveShadow = true;
  return p;
}

/** Where the windows sit in the back walls: x, y of the corner, width, height. */
export const WINDOWS: { x: number; y: number; w: number; h: number }[] = [
  { x: -1.44, y: FLOORS[0] + 1.08, w: 0.7, h: 0.89 },
  { x: 1.0, y: FLOORS[0] + 0.85, w: 1.25, h: 1.12 },
  { x: -1.85, y: FLOORS[1] + 0.85, w: 1.15, h: 1.12 },
  { x: 0.95, y: FLOORS[1] + 1.05, w: 1.0, h: 0.92 },
  { x: -2.05, y: FLOORS[2] + 0.95, w: 1.2, h: 1.05 },
  { x: 1.15, y: FLOORS[2] + 0.95, w: 1.2, h: 1.05 },
];
/** The end wall's windows on every floor: middle along the depth (towards the street), width, and how high. */
const END = [{ z: 0.62, w: 1.05, h: 1.12, y: 1.42 }, { z: -0.95, w: 0.6, h: 1.12, y: 1.42 }];
function interior(parent: THREE.Object3D) {
  const [e, o, d] = FLOORS;
  const th = 0.12;
  const wall = (x: number, w: number, y: number, h: number, m: THREE.Material, windows: number[]) => {
    const s = slab(rect(x, y, w, h), th, m, windows.map((i) => [WINDOWS[i].x, WINDOWS[i].y, WINDOWS[i].w, WINDOWS[i].h] as [number, number, number, number]));
    s.position.z = BACK - th;
    parent.add(s);
  };
  const room = HALF;
  wall(-room, room, e, o - e, tiles('#fff4d6', '#ffe6a6', 0.7), [0]);
  wall(0, room, e, o - e, stripes('#2fa79b', '#38b3a6'), [1]);
  wall(-room, room, o, d - o, stars('#8f7ae6', '#ffd966'), [2]);
  wall(0, room, o, d - o, stripes('#7fd0f2', '#8dd6f5'), [3]);
  wall(-room, room, d, CEILING - d, stars('#fbd9c4', '#fff3e6'), [4]);
  wall(0, room, d, CEILING - d, stripes('#f5b3c6', '#f8c2d1'), [5]);

  const side = (x: number, y: number, h: number, turn: 1 | -1, m: THREE.Material) => {
    const a = area(FRONT - BACK, h, m);
    a.rotation.y = (turn * Math.PI) / 2;
    put(a, x, y + h / 2, 0, parent);
  };
  const plain = (c: string) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.88 });
  side(-HALF + 0.005, e, o - e, 1, plain('#ffcf5a'));
  side(-0.055, e, o - e, -1, plain('#ffd977'));
  side(0.055, e, o - e, 1, plain('#48beb1'));
  side(HALF - 0.005, e, o - e, -1, plain('#2fa79b'));
  side(-HALF + 0.005, o, d - o, 1, plain('#7f69dc'));
  side(-0.055, o, d - o, -1, plain('#a08cf0'));
  side(0.055, o, d - o, 1, plain('#a2def7'));
  side(HALF - 0.005, o, d - o, -1, plain('#7fd0f2'));
  side(-HALF + 0.005, d, CEILING - d, 1, plain('#f3b79b'));
  side(-0.055, d, CEILING - d, -1, plain('#f8cdb6'));
  side(0.055, d, CEILING - d, 1, plain('#f8c6d3'));
  side(HALF - 0.005, d, CEILING - d, -1, plain('#f3a9be'));

  const floor = (x: number, w: number, y: number, m: THREE.Material) => {
    const a = area(w, FRONT - BACK, m);
    a.rotation.x = -Math.PI / 2;
    put(a, x + w / 2, y + 0.004, 0, parent);
  };
  floor(-HALF, HALF, e, tiles('#ffffff', '#7fcfc0', 0.8));
  floor(0, HALF, e, planks('#d99a5b', '#b97b40', '#e0a567'));
  floor(-HALF, HALF, o, planks('#f1d3a4', '#d9b37c', '#f5dbb2'));
  floor(0, HALF, o, planks('#d99a5b', '#b97b40', '#e0a567'));
  floor(-HALF, HALF, d, planks('#c98f57', '#a8713c', '#d29a62'));
  floor(0, HALF, d, planks('#f1d3a4', '#d9b37c', '#f5dbb2'));

  const solid = group(parent);
  // Slabs between the floors, the wall in the middle, the walls on both sides.
  for (const y of FLOORS) put(box(W, 0.16, FRONT - BACK + 0.12, '#fff8ea'), 0, y - 0.08, -0.06, solid);
  put(box(0.1, CEILING - e, FRONT - BACK, '#fff8ea'), 0, (e + CEILING) / 2, 0, solid);
  for (const q of [-1, 1]) put(box(WALL, CEILING + 0.1, FRONT - BACK + 0.24, PLASTER, { r: 0.005 }), q * (HALF + WALL / 2), (CEILING + 0.1) / 2, -0.12, solid);
  bake(solid);
}

/** The garden wall's outside, with the frames of its windows. */
function garden(parent: THREE.Object3D) {
  const holes = WINDOWS.map((q) => [q.x, q.y, q.w, q.h] as [number, number, number, number]);
  const s = slab(rect(-EDGE, 0, 2 * EDGE, CEILING + 0.05), 0.12, paint(PLASTER), holes);
  s.position.z = REAR;
  parent.add(s);
  const g = group(parent, 0, 0, REAR);
  for (const { x, y, w, h } of WINDOWS) {
    for (const [a, b, c, d] of [[w + 0.14, 0.07, 0, h / 2 + 0.035], [w + 0.14, 0.07, 0, -h / 2 - 0.035], [0.07, h, w / 2 + 0.035, 0], [0.07, h, -w / 2 - 0.035, 0]]) put(box(a, b, 0.08, FRAME, { r: 0.012 }), x + w / 2 + c, y + h / 2 + d, 0, g);
    put(box(w + 0.24, 0.05, 0.16, '#d5d8dc', { r: 0.01 }), x + w / 2, y - 0.09, -0.05, g);
  }
  put(box(2 * EDGE, 0.26, 0.05, '#a9adb6', { r: 0.01 }), 0, 0.13, -0.01, g);
  bake(g);
}

/** A flat roof: gravel (or snow) inside a parapet with a dark edge. */
function flatRoof(parent: THREE.Object3D, x0: number, x1: number, now: Season, white: string, lines: number[] = []) {
  const w = x1 - x0, m = (x0 + x1) / 2, deep = FACE - REAR, z = (FACE + REAR) / 2;
  const top = ROOF - 0.05;
  put(box(w, ROOF - 0.18 - CEILING + 0.2, deep, white, { r: 0.01 }), m, (ROOF - 0.18 + CEILING - 0.2) / 2, z, parent);
  for (const [a, b, c, d] of [[w + 0.1, 0.24, 0, deep / 2 - 0.07], [w + 0.1, 0.24, 0, -deep / 2 + 0.07], [0.24, deep, w / 2 - 0.07, 0], [0.24, deep, -w / 2 + 0.07, 0]]) {
    put(box(a, top - CEILING, b, white, { r: 0.01 }), m + c, (top + CEILING) / 2, z + d, parent);
    put(box(a, 0.07, b + 0.05, FRAME, { r: 0.015 }), m + c, ROOF - 0.03, z + d, parent);
    if (now === 'winter') put(box(a - 0.05, 0.05, b - 0.02, '#f6fbff', { r: 0.02 }), m + c, ROOF + 0.02, z + d, parent);
  }
  put(box(w - 0.3, 0.06, deep - 0.3, now === 'winter' ? '#f6fbff' : '#c9c5bb', { r: 0.02 }), m, ROOF - 0.17, z, parent);
  for (const x of lines) put(box(0.2, 0.3, deep - 0.1, white, { r: 0.01 }), x, ROOF - 0.17, z, parent);
}

export type Front = { set(t: number): void; group: THREE.Group; lamp: THREE.Mesh; door: THREE.Mesh; end(side: 1 | -1): void; colour(c: string): void; shine(n: number): void; number(n: string): void };

/** A pane with its frame and crossbars, facing the street. */
function pane(g: THREE.Object3D, x: number, y: number, w: number, h: number, glass: THREE.Object3D[], z = 0.05) {
  put(box(w + 0.16, h + 0.16, 0.08, FRAME, { r: 0.015 }), x, y, z, g);
  const p = put(box(w, h, 0.1, '#33507e', { rough: 0.25, r: 0.01 }), x, y, z + 0.005, g);
  glass.push(p);
  if (w > 0.8) put(box(0.07, h, 0.12, FRAME, { r: 0.01 }), x, y, z + 0.005, g);
  put(box(w + 0.26, 0.05, 0.18, '#d5d8dc', { r: 0.01 }), x, y - h / 2 - 0.1, z + 0.05, g);
}
function doorway(g: THREE.Object3D, x: number, colour: string) {
  put(box(1.12, 2.12, 0.08, FRAME, { r: 0.015 }), x, FLOORS[0] + 1.02, 0.05, g);
  const door = put(box(0.92, 2.0, 0.12, colour), x, FLOORS[0] + 0.99, 0.07, g);
  put(box(0.42, 0.5, 0.03, '#ffe9a8', { r: 0.06 }), 0, 0.5, 0.06, door);
  for (const y of [-0.12, -0.6]) put(box(0.6, 0.36, 0.03, colour, { r: 0.04 }), 0, y, 0.055, door);
  put(ball(0.05, '#ffd34d', { rough: 0.3, metal: 0.4 }), 0.34, -0.02, 0.1, door);
  put(box(1.6, 0.1, 0.7, FRAME, { r: 0.015 }), x, FLOORS[0] + 2.24, 0.34, g);
  return door;
}
/** What the front shows once it's folded open: the rooms go on, with the backs of the windows and the door. */
function inside(g: THREE.Object3D, s: number) {
  const [e, o, d] = FLOORS;
  const mid = (s * HALF) / 2;
  const wall = (y0: number, y1: number, c: string, foot: string) => {
    put(box(HALF - 0.16, y1 - y0, 0.02, c, { r: 0.005 }), mid, (y0 + y1) / 2, -0.03, g);
    put(box(HALF - 0.16, 0.14, 0.04, foot, { r: 0.01 }), mid, y0 + 0.07, -0.045, g);
  };
  const [low, high] = s < 0 ? ['#ffd977', '#a08cf0'] : ['#48beb1', '#a2def7'];
  wall(e, o - 0.16, low, '#fff8ea');
  wall(o, d - 0.16, high, '#fff8ea');
  wall(d, CEILING - 0.1, '#fbd9c4', '#fff8ea');
  const hole = (x: number, y: number, w: number, h: number) => {
    put(box(w + 0.18, h + 0.18, 0.05, '#ffffff', { r: 0.02 }), x, y, -0.05, g);
    put(box(w, h, 0.03, '#a9dcf5', { r: 0.01 }), x, y, -0.07, g);
    put(box(0.06, h, 0.04, '#ffffff', { r: 0.01 }), x, y, -0.08, g);
    put(box(w, 0.06, 0.04, '#ffffff', { r: 0.01 }), x, y + h * 0.12, -0.08, g);
    put(box(w + 0.3, 0.07, 0.16, '#fff8ea', { r: 0.02 }), x, y - h / 2 - 0.1, -0.1, g);
  };
  const picture = (x: number, y: number, w: number, h: number, frame: string, c: string, dot: string) => {
    put(box(w, h, 0.05, frame, { r: 0.02 }), x, y, -0.05, g);
    put(box(w - 0.1, h - 0.1, 0.03, c, { r: 0.01 }), x, y, -0.07, g);
    put(ball(Math.min(w, h) * 0.17, dot), x + w * 0.08, y + h * 0.05, -0.08, g).scale.z = 0.12;
  };
  if (s < 0) {
    hole(-1.4, 1.42, 1.5, 1.2);
    hole(-1.4, 3.95, 1.3, 1.25);
    hole(-1.4, 6.35, 1.3, 1.25);
    picture(-2.4, 4.0, 0.34, 0.44, '#ffd23f', '#fff6e0', '#ff6f91');
    picture(-0.42, 4.15, 0.4, 0.34, '#ff6f91', '#e5f6ff', '#57b36a');
  } else {
    hole(1.3, 3.95, 1.3, 1.25);
    hole(1.3, 6.35, 1.3, 1.25);
    hole(2.28, 1.6, 0.42, 0.9);
    put(box(1.12, 2.1, 0.05, '#ffffff'), 1.05, e + 1.03, -0.05, g);
    const back = put(box(0.92, 1.98, 0.05, DOORS[0]), 1.05, e + 0.99, -0.07, g);
    put(ball(0.05, '#ffd34d'), 0.7, e + 0.95, -0.12, g);
    // Coats by the door, and a towel upstairs.
    put(box(0.36, 0.07, 0.05, WOOD), 0.27, 1.95, -0.06, g);
    put(box(0.2, 0.72, 0.13, '#ff8a3d', { r: 0.06 }), 0.2, 1.56, -0.12, g);
    put(box(0.15, 0.42, 0.11, '#ff6f91', { r: 0.05 }), 0.38, 1.71, -0.12, g);
    put(box(0.5, 0.05, 0.06, '#c9d3de'), 2.42, 4.3, -0.1, g);
    put(box(0.38, 0.72, 0.05, '#ffd23f', { r: 0.02 }), 2.42, 3.96, -0.13, g);
    return back;
  }
}

/** The front: one big door like a doll's house, which swings over the neighbour's so the end wall stays in sight. */
export function front(parent: THREE.Object3D): Front {
  const g = group(parent);
  const glass: THREE.Object3D[] = [];
  const leaf = group(g);
  const inner = group(leaf);
  inner.add(slab(rect(-EDGE, 0.02, 2 * EDGE, CEILING - 0.225), 0.1, paint(PLASTER)));
  const trim = group(inner);
  put(box(2 * EDGE, 0.26, 0.05, '#a9adb6', { r: 0.01 }), 0, 0.15, 0.1, trim);
  put(box(2 * EDGE - 0.04, CEILING - 0.3, 0.02, '#fff3dc'), 0, CEILING / 2, -0.012, trim);
  // Where the wall between the rooms and the floors meets it.
  put(box(0.1, FLOORS[2] - 0.2, 0.05, '#fff8ea', { r: 0.01 }), 0, FLOORS[2] / 2 + 0.1, -0.045, trim);
  for (const y of [FLOORS[1], FLOORS[2]]) put(box(W, 0.16, 0.05, '#fff8ea', { r: 0.01 }), 0, y - 0.08, -0.045, trim);
  inside(trim, -1);
  const doorBack = inside(trim, 1)!;
  const f = group(trim, 0, 0, 0.1);
  pane(f, -1.4, 1.42, 1.6, 1.25, glass);
  pane(f, 2.33, 1.6, 0.42, 0.9, glass);
  for (const y of [3.95, 6.35]) for (const x of [-1.4, 1.3]) pane(f, x, y, 1.3, 1.25, glass);
  // A flower box under the big window.
  put(box(1.6, 0.2, 0.26, WOOD), -1.4, 0.68, 0.2, f);
  for (let i = 0; i < 7; i++) put(ball(0.1, ['#ff5d8f', '#ffd23f', '#ffffff'][i % 3]), -2.05 + i * 0.215, 0.83 + (i % 2) * 0.04, 0.22, f);
  const door = doorway(f, 1.05, DOORS[0]);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.34));
  put(plate, 1.9, 2.32, 0.075, f);
  const lamp = put(ball(0.1, '#ffd98a'), 0.28, 2.0, 0.16, f);
  own(lamp);
  put(cyl(0.12, 0.05, 0.08, FRAME), 0.28, 2.12, 0.16, f);
  // The panes stay apart so they can light up at night; so does the door's paint, which is a setting.
  for (const m of glass) m.removeFromParent();
  bakeKeeping(trim, [door, doorBack, lamp, plate]);
  const shine = new THREE.MeshStandardMaterial({ color: '#4b6f9e', roughness: 0.2, emissive: '#ffc766', emissiveIntensity: 0 });
  for (const m of glass) ((m as THREE.Mesh).material = shine), f.add(m);
  const skin = new THREE.MeshStandardMaterial({ color: DOORS[0], roughness: 0.6 });
  door.material = doorBack.material = skin;
  for (const m of door.children as THREE.Mesh[]) if (m.position.y < 0 && m.position.x === 0) m.material = skin;

  let side: 1 | -1 = 1;
  let open = 0;
  const hang = () => {
    leaf.position.set(-side * EDGE, 0, FACE);
    inner.position.set(side * EDGE, 0, -0.1);
    leaf.rotation.y = -side * open * 2.95;
  };
  hang();
  return {
    group: g,
    lamp,
    door,
    set(t) {
      open = t;
      hang();
      shine.userData.shut = 1 - t;
      shine.emissiveIntensity = (shine.userData.night ?? 0) * (1 - t);
    },
    end(s) {
      side = s;
      hang();
    },
    /** Someone's at home: the shut front's windows light up. */
    shine(n) {
      shine.userData.night = n * 0.95;
      shine.emissiveIntensity = shine.userData.night * (shine.userData.shut ?? 1);
    },
    colour(c) {
      skin.color.set(c);
    },
    number(n) {
      const c = document.createElement('canvas');
      (c.width = 184), (c.height = 136);
      const q = c.getContext('2d')!;
      q.fillStyle = '#1d4e9e';
      q.roundRect(4, 4, 176, 128, 24);
      q.fill();
      q.strokeStyle = '#fff';
      q.lineWidth = 7;
      q.stroke();
      q.fillStyle = '#fff';
      q.textAlign = 'center';
      q.textBaseline = 'middle';
      q.font = `700 ${n.length > 2 ? 66 : 88}px "Gabarito Variable", sans-serif`;
      q.fillText(n, 92, 74, 150);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      (plate.material as THREE.MeshStandardMaterial | undefined)?.dispose?.();
      plate.material = new THREE.MeshStandardMaterial({ map: t, roughness: 0.4, transparent: true });
    },
  };
}
const own = (m: THREE.Mesh) => (m.material = (m.material as THREE.Material).clone());
function bakeKeeping(g: THREE.Object3D, keep: THREE.Object3D[]) {
  const homes = keep.map((k) => k.parent!);
  for (const k of keep) k.removeFromParent();
  bake(g);
  keep.forEach((k, i) => homes[i].add(k));
}

/** What the end wall shows: windows on every floor, outside and (painted like the front's back) inside. */
function endWall(parent: THREE.Object3D, side: 1 | -1, shine: THREE.Material) {
  const g = group(parent);
  const out = group(g, side * EDGE, 0, 0);
  out.rotation.y = (side * Math.PI) / 2;
  const glass: THREE.Object3D[] = [];
  const within = group(g, side * (HALF - 0.01), 0, 0);
  within.rotation.y = (-side * Math.PI) / 2;
  for (const fl of FLOORS) {
    for (const { z, w, h, y } of END) {
      pane(out, -side * z, fl + y, w, h, glass, 0.03);
      put(box(w + 0.16, h + 0.16, 0.05, '#ffffff', { r: 0.02 }), side * z, fl + y, 0.02, within);
      put(box(w, h, 0.05, '#a9dcf5', { r: 0.01 }), side * z, fl + y, 0.03, within);
      if (w > 0.8) put(box(0.06, h, 0.06, '#ffffff', { r: 0.01 }), side * z, fl + y, 0.035, within);
      put(box(w + 0.26, 0.06, 0.16, '#fff8ea', { r: 0.02 }), side * z, fl + y - h / 2 - 0.1, 0.07, within);
    }
  }
  put(box(FACE - REAR, 0.26, 0.05, '#a9adb6', { r: 0.01 }), (-side * (FACE + REAR)) / 2, 0.13, 0.01, out);
  for (const m of glass) m.removeFromParent();
  bake(g);
  const panes = group(g, side * EDGE, 0, 0);
  panes.rotation.y = out.rotation.y;
  for (const m of glass) ((m as THREE.Mesh).material = shine), panes.add(m);
  return g;
}

/** A block, or what's left of ours: `count` white houses from x0 on, all with their own door. */
function row(parent: THREE.Object3D, x0: number, count: number, now: Season, glass: THREE.Object3D[], salt: number, ends: number[]) {
  const g = group(parent);
  const w = 2 * EDGE;
  const deep = FACE - REAR;
  for (let k = 0; k < count; k++) {
    const h = group(g, x0 + (k + 0.5) * w, 0, 0);
    const n = k + salt;
    const flip = n % 2 ? -1 : 1;
    put(box(w, CEILING, deep, NEXT[n % 3], { r: 0.005 }), 0, CEILING / 2, (FACE + REAR) / 2, h);
    const f = group(h, 0, 0, FACE);
    put(box(w, 0.26, 0.05, '#a9adb6', { r: 0.01 }), 0, 0.15, 0, f);
    pane(f, -1.4 * flip, 1.42, 1.6, 1.25, glass);
    pane(f, 2.33 * flip, 1.6, 0.42, 0.9, glass);
    for (const y of [3.95, 6.35]) for (const x of [-1.4, 1.3]) pane(f, x * flip, y, 1.3, 1.25, glass);
    doorway(f, 1.05 * flip, ['#2f6f8f', '#5b7f5a', '#b5533c', '#3f4f7a', '#d9a62e'][n % 5]);
    // The garden side.
    const b = group(h, 0, 0, REAR);
    b.rotation.y = Math.PI;
    pane(b, 1.2 * flip, 1.35, 1.9, 1.9, glass, 0.03);
    pane(b, -1.4 * flip, 1.6, 1.05, 0.95, glass, 0.03);
    for (const y of [3.95, 6.35]) for (const x of [-1.4, 1.4]) pane(b, x, y, 1.2, 1.1, glass, 0.03);
    put(cyl(0.12, 0.12, 0.75, '#b9c0c9', { metal: 0.3, rough: 0.4 }), 1.6 * flip, ROOF + 0.2, -0.7, h);
  }
  const x1 = x0 + count * w;
  // Pipes down between the houses.
  for (let k = 0; k <= count; k++) if (k || x0 > 0) put(cyl(0.045, 0.045, CEILING, FRAME, { n: 10 }), x0 + k * w + (k === count && x0 > 0 ? -0.12 : k ? 0 : 0.12), CEILING / 2, FACE + 0.06, g);
  for (const q of ends) {
    const e = group(g, q > 0 ? x1 : x0, 0, 0);
    e.rotation.y = (q * Math.PI) / 2;
    for (const fl of FLOORS) for (const { z, w: a, h, y } of END) pane(e, -q * z, fl + y, a, h, glass, 0.03);
  }
  flatRoof(g, x0, x1, now, NEXT[1], Array.from({ length: count - 1 }, (_, k) => x0 + (k + 1) * w));
  return g;
}

function blocks(own_: THREE.Object3D, beside: THREE.Object3D, now: Season, wide: boolean) {
  const shines = [0, 1].map((i) => new THREE.MeshStandardMaterial({ color: i ? '#4b6f9e' : '#557aa8', roughness: 0.25, emissive: i ? '#ffc766' : '#ff9d5c', emissiveIntensity: 0 }));
  const build = (parent: THREE.Object3D, x0: number, count: number, salt: number, ends: number[]) => {
    const glass: THREE.Object3D[] = [];
    const g = row(parent, x0, count, now, glass, salt, ends);
    g.updateMatrixWorld(true);
    for (const m of glass) (m.matrixWorld.decompose(m.position, m.quaternion, m.scale), m.removeFromParent());
    bake(g);
    // Some are at home, some aren't.
    shines.forEach((m, s) => {
      const some = group(g);
      glass.forEach((q, i) => (i * 7) % 5 > 1 === !!s && some.add(q));
      const one = bake(some);
      if (one) one.material = m;
    });
  };
  // The three on our left, then a gap and the next block; on our right a gap and more of them.
  build(own_, EDGE - BLOCK, 3, 1, [-1]);
  build(beside, EDGE + GAP, 4, 2, [-1, 1]);
  if (wide) {
    build(own_, EDGE - 2 * BLOCK - GAP, 4, 0, [1]);
    build(beside, EDGE + 2 * GAP + BLOCK, 4, 3, [-1]);
  }
  return (night: number) => shines.forEach((m, i) => (m.emissiveIntensity = night * (i ? 1.1 : 0.25)));
}

function tree(parent: THREE.Object3D, x: number, z: number, size: number, now: Season) {
  const g = group(parent, x, 0, z);
  g.scale.setScalar(size);
  put(cyl(0.09, 0.14, 1.3, '#8a5a3b'), 0, 0.65, 0, g);
  const leaf = { winter: ['#f4faff', '#dcecf7'], spring: ['#ffb7d2', '#ff9ec2'], summer: ['#4ea75a', '#63bb62'], autumn: ['#f08a2c', '#e2562f'] }[now];
  for (const [i, [a, b, c, r]] of ([[0, 1.9, 0, 0.75], [0.5, 1.6, 0.2, 0.5], [-0.5, 1.65, -0.1, 0.55], [0.1, 2.5, 0, 0.48]] as const).entries()) put(ball(r, leaf[i % 2]), a, b, c, g);
}

type Set = { all: THREE.Group; beside: THREE.Group; behind: THREE.Group; across: THREE.Group };
/** The ground and what grows on it. `mine` is ours and is never mirrored. */
function street(mine: THREE.Object3D, { all, beside: side, behind, across }: Set, now: Season, far: boolean) {
  const beside = group(side);
  const g = group(all);
  const wide = 130;
  const lawn = { winter: '#eef6fb', spring: '#8ccf5f', summer: '#74bd52', autumn: '#a9b552' }[now];
  const deep = { winter: '#dbe9f3', spring: '#79bf55', summer: '#62ad4b', autumn: '#97a548' }[now];
  const stone = now === 'winter' ? '#e3e8ee' : '#d9d3c7';
  put(box(wide, 0.4, 18, lawn, { r: 0.01 }), 0, -0.2, -8.9, g);
  put(box(wide, 0.4, 4.5, lawn, { r: 0.01 }), 0, -0.2, 2.25, g);
  put(box(wide, 0.36, 1.1, stone, { r: 0.01 }), 0, -0.2, 5.05, g);
  put(box(wide, 0.34, 0.16, '#b9b4ac', { r: 0.02 }), 0, -0.18, 5.68, g);
  put(box(wide, 0.3, 4.2, '#5d6172', { r: 0.01 }), 0, -0.25, 7.85, g);
  put(box(wide, 0.36, 20, deep, { r: 0.01 }), 0, -0.22, 19.95, g);
  for (let i = -20; i <= 20; i++) put(box(1.3, 0.02, 0.12, '#f4f1e4', { r: 0.005 }), i * 3, -0.092, 7.85, g);

  const path = (at: THREE.Object3D, x: number) => {
    for (let i = 0; i < 4; i++) put(box(0.95, 0.06, 0.52, i % 2 ? '#e6e3dc' : '#d8d4ca', { r: 0.02 }), x, 0.01, 2.35 + i * 0.6, at);
    put(box(1.2, 0.16, 0.7, '#c3c5c9'), x, 0.08, FACE + 0.35, at);
  };
  const w = 2 * EDGE;
  /** One house's gardens, front and back; `salt` is the one row() used, so the path meets the door. */
  const plot = (at: THREE.Object3D, x: number, n: number, own_ = false) => {
    if (!own_) path(at, x + 1.05 * (n % 2 ? -1 : 1));
    put(box(4.6, 0.08, 1.7, own_ ? '#dccfb8' : '#d3cfc6', { r: 0.02 }), x, 0.0, REAR - 0.95, at);
  };
  const hedge = (at: THREE.Object3D, x: number, front = true) => {
    // It starts far enough out for our front to swing past.
    if (front) put(box(0.3, 0.55, 1.35, deep, { r: 0.12 }), x, 0.26, 3.75, at);
    put(box(0.3, 0.95, 5.2, deep, { r: 0.12 }), x, 0.46, REAR - 3.0, at);
  };
  path(mine, 1.05);
  const left = group(all);
  plot(left, 0, 0, true);
  for (let k = 0; k < 3; k++) (plot(left, EDGE - BLOCK + (k + 0.5) * w, k + 1), hedge(left, EDGE - BLOCK + (k + 1) * w));
  hedge(left, EDGE - BLOCK - 0.4);
  put(box(BLOCK + 0.8, 0.95, 0.3, deep, { r: 0.12 }), EDGE - BLOCK / 2, 0.46, REAR - 5.6, left);
  // The side garden: a way round to the back, flowers along the wall, and a hedge to the next block.
  for (let i = 0; i < 9; i++) put(box(0.8, 0.06, 0.5, i % 2 ? '#e6e3dc' : '#d8d4ca', { r: 0.02 }), EDGE + 1.35, 0.01, 4.15 - i * 0.78, left);
  for (let i = 0; i < 6; i++) {
    const z = 1.5 - i * 0.62;
    put(ball(0.24, now === 'winter' ? '#e6f0f8' : deep), EDGE + 0.34, 0.16, z, left);
    if (now !== 'winter') for (const [a, b, c] of [[0.1, 0.34, 0.08], [-0.05, 0.38, -0.08], [0.18, 0.24, -0.1]]) put(ball(0.07, ['#8fb6ff', '#ff9ec2', '#ffffff'][i % 3]), EDGE + 0.34 + a, b, z + c, left);
  }
  put(box(0.3, 0.55, 1.35, deep, { r: 0.12 }), EDGE + 4.6, 0.26, 3.75, left);
  for (let k = 0; k < 4; k++) (plot(beside, EDGE + GAP + (k + 0.5) * w, k + 2), hedge(beside, EDGE + GAP + (k + 1) * w));
  if (far) for (let k = 0; k < 4; k++) (plot(beside, EDGE + 2 * GAP + BLOCK + (k + 0.5) * w, k + 3), plot(left, EDGE - 2 * BLOCK - GAP + (k + 0.5) * w, k), hedge(left, EDGE - 2 * BLOCK - GAP + k * w));
  // Our terrace: a table, two chairs, a parasol folded for the winter.
  const t = group(mine, -1.2, 0, REAR - 1.05);
  put(cyl(0.45, 0.45, 0.05, '#ffffff', { n: 28 }), 0, 0.62, 0, t);
  put(cyl(0.04, 0.22, 0.6, FRAME), 0, 0.32, 0, t);
  for (const q of [-1, 1]) (put(box(0.42, 0.06, 0.42, '#ff8a3d'), q * 0.8, 0.38, 0, t), put(box(0.06, 0.5, 0.42, '#ff8a3d'), q * 1.0, 0.62, 0, t), put(box(0.3, 0.36, 0.3, FRAME), q * 0.8, 0.19, 0, t));
  put(cyl(0.025, 0.025, 2.2, WOOD, { n: 8 }), 0, 1.4, 0, t);
  if (now === 'winter') put(cone(0.13, 1.1, '#f4b81f'), 0, 2.0, 0, t);
  else put(cone(1.1, 0.42, '#f4b81f', 8), 0, 2.4, 0, t);
  // Where the bins stand.
  put(box(2.35, 0.05, 0.85, '#cfc6b4', { r: 0.02 }), -1.55, 0.01, 3.55, mine);

  for (const [x, z, s] of [[-9.4, 5, 1.1], [-21, 5, 1.3], [-33, 5, 1.2]] as const) tree(left, x, z, s, now);
  for (const [x, z, s] of [[8.6, 4.2, 1.2], [20, 5, 1.1], [31, 5, 1.2], [6.9, -3.4, 1.35]] as const) tree(beside, x, z, s, now);
  const hill = { winter: ['#dfeaf6', '#cfdff0'], spring: ['#8fcb8a', '#7dbd86'], summer: ['#7fc27a', '#6db27a'], autumn: ['#d3b26a', '#c39a5c'] }[now];
  const hills = (at: THREE.Object3D, z: number) => {
    for (let i = -7; i <= 7; i++) {
      const h = put(ball(9, hill[(i + 7) % 2]), i * 9.5, -6.4 + ((i * i) % 3), z, at);
      h.scale.set(1.15, 1, 0.3);
      h.castShadow = false;
    }
  };
  for (const [x, z, s] of [[-3.4, -9.6, 1.9], [3.2, -10, 2.1], [-9, -9.8, 1.8], [8.6, -9.5, 2.1], [-15, -10, 2], [15, -9, 1.9], [-24, -10, 2], [24, -10, 2]] as const) tree(behind, x, z, s, now);
  hills(behind, -28);
  for (const [x, z, s] of [[-3, 13, 1.6], [4, 14, 1.9], [-9, 14, 1.8], [10, 13, 1.7], [-16, 14, 2], [17, 14, 2]] as const) tree(across, x, z, s, now);
  hills(across, 28);
  // Street lamps.
  const glow = new THREE.MeshStandardMaterial({ color: '#fff3cf', emissive: '#ffcf7a', emissiveIntensity: 0 });
  const lights = group(all);
  const posts = group(all);
  for (const x of [-4.1, -16, -28, 12.5, 25]) {
    const l = group(x > 0 ? beside : posts, x, 0, 5.45);
    put(cyl(0.045, 0.06, 3.1, '#37405a'), 0, 1.55, 0, l);
    put(box(0.34, 0.08, 0.34, '#37405a'), 0, 3.3, 0, l);
    const b = put(box(0.24, 0.28, 0.24, '#fff'), x, 3.12, 5.45, x > 0 ? beside : lights);
    b.material = glow;
    b.castShadow = false;
  }
  for (const q of [g, left, posts, beside, behind, across]) bake(q);
  return (night: number) => (glow.emissiveIntensity = night * 1.6);
}

/** The flue on the roof; its mouth is where the smoke comes from. */
export const CHIMNEY = new THREE.Vector3(-1.9, ROOF + 0.72, -0.55);

const smooth = (x: number, a: number, b: number) => THREE.MathUtils.smoothstep(x, a, b);

export function shell(scene: THREE.Object3D, now: Season, wide: boolean) {
  const home = group(scene);
  interior(home);
  garden(home);
  const top = group(home);
  flatRoof(top, -EDGE, EDGE, now, PLASTER);
  put(cyl(0.15, 0.15, 0.95, '#b9c0c9', { metal: 0.3, rough: 0.4 }), CHIMNEY.x, ROOF + 0.25, CHIMNEY.z, top);
  put(cyl(0.21, 0.21, 0.06, FRAME), CHIMNEY.x, ROOF + 0.72, CHIMNEY.z, top);
  bake(top);
  const f = front(home);
  const shine = new THREE.MeshStandardMaterial({ color: '#4b6f9e', roughness: 0.2, emissive: '#ffc766', emissiveIntensity: 0 });
  const walls = ([1, -1] as const).map((s) => ({ s, g: endWall(home, s, shine) }));

  const all = group(scene);
  const set: Set = { all, beside: group(all), behind: group(all), across: group(all) };
  const mine = group(scene);
  const lit = [blocks(all, set.beside, now, wide), street(mine, set, now, wide)];
  bake(mine);
  return {
    home,
    front: f,
    /** Which end of the block is ours. */
    end(side: 1 | -1) {
      all.scale.x = side;
      f.end(side);
      for (const w of walls) w.g.visible = w.s === side;
    },
    /** Whoever walks round the house (`a`, 0 in front of it, π behind) looks past what stands in the way:
     *  it sinks into the ground and comes up again, like the scenery of a toy theatre. */
    /** True when something has moved. */
    walk(a: number) {
      let moved = false;
      const down = (o: THREE.Object3D, k: number) => {
        if (o.position.y === -k * 13) return;
        moved = true;
        o.position.y = -k * 13;
        o.visible = k < 0.995;
      };
      down(set.beside, smooth(a, 0.7, 1.05) * (1 - smooth(a, 2.1, 2.45)));
      down(set.behind, smooth(a, 1.35, 1.8));
      down(set.across, 1 - smooth(a, 1.45, 1.9));
      return moved;
    },
    night(n: number) {
      for (const l of lit) l(n);
      const lamp = f.lamp.material as THREE.MeshStandardMaterial;
      lamp.emissive.set('#ffb84d');
      lamp.emissiveIntensity = n * 1.6;
      shine.emissiveIntensity = n * 0.95;
      f.shine(n);
    },
  };
}
export type Shell = ReturnType<typeof shell>;
