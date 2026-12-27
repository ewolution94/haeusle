// The house itself, its neighbours and the street. One metre is one unit; the front looks to +z.
import * as THREE from 'three';
import { ball, bake, box, cyl, group, paint, pattern, put, rect, slab } from './kit.ts';
import type { Season } from './sky.ts';

export const W = 5.6; // its width, x from -W/2
export const FRONT = 1.8;
export const BACK = -1.8;
export const FLOORS = [0.16, 2.56, 4.96]; // ground floor, upper floor, attic
export const EAVES = 5.55;
export const RIDGE = 7.65;
const HALF = W / 2;
const RUN = 2.15; // ridge to eaves, along z
const SLOPE = Math.atan2(RIDGE - EAVES, RUN);
const LONG = Math.hypot(RIDGE - EAVES, RUN) + 0.12;

export const FACADES = ['#ff8a3d', '#f4b81f', '#e9566a', '#3d9be0', '#3fb08a', '#9a7be8'] as const;
const NEXT_DOOR = ['#f3d9a4', '#bfe0d2', '#f2b8a8', '#cfd6f0', '#f0e6cf', '#b9d8ea', '#e8c6d8', '#dfe3b4'];
const WOOD = '#c98f57';
const TILE = ['#c9503f', '#d45c48', '#bd4738', '#cf5644'];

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

/** Where the windows sit in the back walls: x, y of the corner, width, height. */
export const WINDOWS: { x: number; y: number; w: number; h: number }[] = [
  { x: -2.0, y: FLOORS[0] + 1.02, w: 1.05, h: 0.95 },
  { x: 1.0, y: FLOORS[0] + 0.85, w: 1.25, h: 1.12 },
  { x: -1.85, y: FLOORS[1] + 0.85, w: 1.15, h: 1.12 },
  { x: 0.95, y: FLOORS[1] + 1.05, w: 1.0, h: 0.92 },
];
/** The two in the roof: middle of each along the ridge, and how far down the slope. */
export const SKYLIGHTS = [{ x: -1.15 }, { x: 1.25 }];
export const SKY_AT = { down: 1.35, w: 0.95, h: 1.15 };

/** A frame that lies on the slope of the roof's back: its y runs up to the ridge, its z out to the sky. */
export function slopeFrame(parent: THREE.Object3D) {
  const g = group(parent, 0, RIDGE, 0);
  g.rotation.order = 'YXZ';
  g.rotation.set(-(Math.PI / 2 - SLOPE), Math.PI, 0);
  return g;
}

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
  wall(0, room, o, d - o, grid('#7fd0f2', '#eafaff'), [3]);
  // The knee wall under the roof.
  wall(-room, W, d, EAVES - d + 0.12, pattern(8, 1, fill('#fff0d2', () => {})), []);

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

  const floor = (x: number, w: number, y: number, m: THREE.Material) => {
    const a = area(w, FRONT - BACK, m);
    a.rotation.x = -Math.PI / 2;
    put(a, x + w / 2, y + 0.004, 0, parent);
  };
  floor(-HALF, HALF, e, tiles('#ffffff', '#7fcfc0', 0.8));
  floor(0, HALF, e, planks('#d99a5b', '#b97b40', '#e0a567'));
  floor(-HALF, HALF, o, planks('#f1d3a4', '#d9b37c', '#f5dbb2'));
  floor(0, HALF, o, tiles('#f4fbff', '#cfe9f5', 0.7));
  floor(-HALF, W, d, planks('#c98f57', '#a8713c', '#d29a62'));

  const solid = group(parent);
  // Slabs between the floors, the wall in the middle, the party walls with their gable.
  for (const y of FLOORS) put(box(W, 0.16, FRONT - BACK + 0.12, '#fff8ea'), 0, y - 0.08, -0.06, solid);
  put(box(0.1, d - e, FRONT - BACK, '#fff8ea'), 0, (e + d) / 2, 0, solid);
  const profile: [number, number][] = [[BACK - 0.12, 0], [FRONT, 0], [FRONT, EAVES - 0.1], [0, RIDGE - 0.12], [BACK - 0.12, EAVES - 0.22]];
  for (const x of [-HALF - 0.14, HALF]) {
    // Drawn in z and y, so it's turned to stand along the depth.
    const s = slab(profile.map(([z, y]) => [-z, y]), 0.14, paint('#fff8ea'));
    s.rotation.y = Math.PI / 2;
    put(s, x, 0, 0, solid);
  }
  bake(solid);
}

function back(parent: THREE.Object3D) {
  // The roof's back slope, seen from inside as boards; the tiles are on the other side.
  const g = slopeFrame(parent);
  const holes = SKYLIGHTS.map(({ x }) => [-x - SKY_AT.w / 2, -SKY_AT.down - SKY_AT.h / 2, SKY_AT.w, SKY_AT.h] as [number, number, number, number]);
  const inside = slab(rect(-HALF - 0.14, -LONG, W + 0.28, LONG), 0.1, planks('#ffe3b5', '#eec68c', '#ffeac6'), holes);
  g.add(inside);
}

export type Front = { set(t: number): void; group: THREE.Group; lamp: THREE.Mesh; door: THREE.Mesh; colour(c: string): void; shine(n: number): void; number(n: string): void };

/** A pane with its frame and crossbars, facing the street. */
function pane(g: THREE.Object3D, x: number, y: number, w: number, h: number, glass: THREE.Object3D[], z = 0.05) {
  put(box(w + 0.18, h + 0.18, 0.09, '#ffffff'), x, y, z, g);
  const p = put(box(w, h, 0.1, '#33507e', { rough: 0.25, r: 0.01 }), x, y, z + 0.012, g);
  glass.push(p);
  put(box(0.05, h, 0.12, '#ffffff', { r: 0.01 }), x, y, z + 0.012, g);
  put(box(w, 0.05, 0.12, '#ffffff', { r: 0.01 }), x, y + h * 0.18, z + 0.012, g);
  put(box(w + 0.3, 0.07, 0.2, '#fff8ea'), x, y - h / 2 - 0.1, z + 0.05, g);
}
function doorway(g: THREE.Object3D, x: number, colour: string) {
  put(box(1.12, 2.12, 0.08, '#ffffff'), x, FLOORS[0] + 1.02, 0.05, g);
  const door = put(box(0.92, 2.0, 0.12, colour), x, FLOORS[0] + 0.99, 0.07, g);
  put(box(0.42, 0.5, 0.03, '#ffe9a8', { r: 0.06 }), 0, 0.5, 0.06, door);
  for (const y of [-0.12, -0.6]) put(box(0.6, 0.36, 0.03, colour, { r: 0.04 }), 0, y, 0.055, door);
  put(ball(0.05, '#ffd34d', { rough: 0.3, metal: 0.4 }), 0.34, -0.02, 0.1, door);
  put(box(1.5, 0.1, 0.62, '#fff8ea'), x, FLOORS[0] + 2.22, 0.3, g);
  return door;
}
function rows(count: number, y: number, z: number, x0: number, x1: number, snow: number, list: { m: THREE.Matrix4; c: THREE.Color }[], base: THREE.Matrix4) {
  const across = Math.round((x1 - x0) / 0.35);
  const o = new THREE.Object3D();
  for (let r = 0; r < count; r++) {
    for (let i = 0; i < across; i++) {
      const w = (x1 - x0) / across;
      o.position.set(x0 + (i + 0.5) * w, y - (r + 0.5) * (LONG / count), z + 0.05);
      o.rotation.set(0.14, 0, 0);
      o.scale.set(w * 0.96, (LONG / count) * 1.22, 1);
      o.updateMatrix();
      const n = (i * 7 + r * 13 + Math.floor(x0 * 3)) % 4;
      const c = new THREE.Color(TILE[(n + 4) % 4]);
      // Snow lies thickest at the ridge and thins out downwards.
      if (snow && ((i * 31 + r * 17) % 10) / 10 < snow * (1.35 - r / count)) c.set('#f6fbff');
      list.push({ m: base.clone().multiply(o.matrix), c });
    }
  }
}
function tileMesh(list: { m: THREE.Matrix4; c: THREE.Color }[]) {
  const src = box(1, 1, 0.07, '#fff', { r: 0.03 });
  const inst = new THREE.InstancedMesh(src.geometry, new THREE.MeshStandardMaterial({ roughness: 0.7 }), list.length);
  list.forEach(({ m, c }, i) => (inst.setMatrixAt(i, m), inst.setColorAt(i, c)));
  inst.castShadow = inst.receiveShadow = true;
  inst.computeBoundingSphere();
  return inst;
}

/** What the front shows once it's folded open: the rooms go on, with the backs of the windows and the door. */
function inside(g: THREE.Object3D, s: number) {
  const [e, o] = FLOORS;
  const mid = (s * HALF) / 2;
  const wall = (y0: number, y1: number, c: string, foot: string) => {
    put(box(HALF - 0.16, y1 - y0, 0.02, c, { r: 0.005 }), mid, (y0 + y1) / 2, -0.03, g);
    put(box(HALF - 0.16, 0.14, 0.04, foot, { r: 0.01 }), mid, y0 + 0.07, -0.045, g);
  };
  const [low, high] = s < 0 ? ['#ffd977', '#a08cf0'] : ['#48beb1', '#a2def7'];
  wall(e, o - 0.16, low, '#fff8ea');
  wall(o, EAVES - 0.14, high, '#fff8ea');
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
    hole(-1.4, 3.95, 1.15, 1.25);
    picture(-2.4, 4.0, 0.34, 0.44, '#ffd23f', '#fff6e0', '#ff6f91');
    picture(-0.42, 4.15, 0.4, 0.34, '#ff6f91', '#e5f6ff', '#57b36a');
  } else {
    hole(1.0, 3.95, 1.15, 1.25);
    hole(2.28, 1.6, 0.42, 0.9);
    put(box(1.12, 2.1, 0.05, '#ffffff'), 1.05, e + 1.03, -0.05, g);
    put(box(0.92, 1.98, 0.05, '#2456a6'), 1.05, e + 0.99, -0.07, g);
    put(ball(0.05, '#ffd34d'), 0.7, e + 0.95, -0.12, g);
    // Coats by the door, and a towel upstairs.
    put(box(0.36, 0.07, 0.05, WOOD), 0.27, 1.95, -0.06, g);
    put(box(0.2, 0.72, 0.13, '#ff8a3d', { r: 0.06 }), 0.2, 1.56, -0.12, g);
    put(box(0.15, 0.42, 0.11, '#ff6f91', { r: 0.05 }), 0.38, 1.71, -0.12, g);
    put(box(0.5, 0.05, 0.06, '#c9d3de'), 2.15, 4.3, -0.1, g);
    put(box(0.38, 0.72, 0.05, '#ffd23f', { r: 0.02 }), 2.15, 3.96, -0.13, g);
  }
}

/** The front: two doors like a doll's house, and the roof's front half, which folds over the ridge. */
export function front(parent: THREE.Object3D, now: Season): Front {
  const g = group(parent);
  const skin = new THREE.MeshStandardMaterial({ color: FACADES[0], roughness: 0.82 });
  const glass: THREE.Object3D[] = [];
  const leaves = [-1, 1].map((s) => {
    const leaf = group(g, s * (HALF + 0.02), 0, FRONT + 0.01);
    const inner = group(leaf, -s * (HALF + 0.02), 0, 0);
    const x = s < 0 ? -HALF : 0.004;
    const w = slab(rect(x, 0.02, HALF - 0.004, EAVES + 0.02), 0.1, skin);
    inner.add(w);
    const trim = group(inner);
    put(box(HALF, 0.3, 0.14, '#8d8f9c'), (s * HALF) / 2, 0.15, 0.06, trim);
    put(box(HALF, 0.12, 0.16, '#fff8ea'), (s * HALF) / 2, FLOORS[1] - 0.05, 0.07, trim);
    put(box(HALF, 0.14, 0.2, '#fff8ea'), (s * HALF) / 2, EAVES - 0.06, 0.08, trim);
    // Inside: a plain plastered wall.
    put(box(HALF - 0.04, EAVES - 0.1, 0.02, '#fff3dc'), (s * HALF) / 2, EAVES / 2, -0.012, trim);
    inside(trim, s);
    return { leaf, inner, trim, s };
  });
  const [l, r] = leaves.map((x) => group(x.trim, 0, 0, 0.1));
  pane(l, -1.4, 1.42, 1.5, 1.2, glass);
  pane(l, -1.4, 3.95, 1.15, 1.25, glass);
  pane(r, 1.0, 3.95, 1.15, 1.25, glass);
  pane(r, 2.28, 1.6, 0.42, 0.9, glass);
  // A flower box under the big window.
  put(box(1.6, 0.2, 0.26, WOOD), -1.4, 0.72, 0.2, l);
  for (let i = 0; i < 7; i++) put(ball(0.1, ['#ff5d8f', '#ffd23f', '#ffffff'][i % 3]), -2.05 + i * 0.215, 0.87 + (i % 2) * 0.04, 0.22, l);
  const door = doorway(r, 1.05, '#2456a6');
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.34));
  put(plate, 1.86, 2.08, 0.075, r);
  const lamp = put(ball(0.1, '#ffd98a'), 0.28, 2.0, 0.16, r);
  own(lamp);
  put(cyl(0.12, 0.05, 0.08, '#2b2d42'), 0.28, 2.12, 0.16, r);
  for (const m of glass) m.removeFromParent();
  // The panes stay apart so they can light up at night.
  const shine = new THREE.MeshStandardMaterial({ color: '#33507e', roughness: 0.2, emissive: '#ffc766', emissiveIntensity: 0 });
  leaves.forEach((leaf, i) => bakeKeeping(leaf.trim, i ? [door, lamp, plate] : []));
  glass.forEach((m, i) => ((m as THREE.Mesh).material = shine, (i < 2 ? l : r).add(m)));

  const flap = group(g, 0, RIDGE + 0.02, 0);
  const lie = group(flap);
  lie.rotation.x = -(Math.PI / 2 - SLOPE);
  const under = slab(rect(-HALF - 0.14, -LONG, W + 0.28, LONG), 0.08, paint('#ffe3b5'));
  under.position.z = -0.06;
  lie.add(under);
  const list: { m: THREE.Matrix4; c: THREE.Color }[] = [];
  rows(10, 0.04, 0, -HALF - 0.14, HALF + 0.14, now === 'winter' ? 0.75 : 0, list, new THREE.Matrix4());
  lie.add(tileMesh(list));
  const edge = put(cyl(0.09, 0.09, W + 0.3, '#b54335'), 0, RIDGE + 0.04, 0, parent);
  edge.rotation.z = Math.PI / 2;

  return {
    group: g,
    lamp,
    door,
    set(t) {
      // The roof first, then the doors: t from 0 (shut) to 1.
      const roof = Math.min(1, t / 0.62);
      const walls = Math.max(0, (t - 0.3) / 0.7);
      flap.rotation.x = -roof * 4.62;
      flap.visible = roof < 0.995;
      for (const { leaf, s } of leaves) leaf.rotation.y = s * walls * 3.0;
      shine.userData.shut = 1 - walls;
      shine.emissiveIntensity = (shine.userData.night ?? 0) * (1 - walls);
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

/** The houses on both sides, as far as the widest screen looks. */
function neighbours(parent: THREE.Object3D, now: Season, count: number) {
  const g = group(parent);
  const glass: THREE.Object3D[] = [];
  const list: { m: THREE.Matrix4; c: THREE.Color }[] = [];
  const slope = new THREE.Matrix4().makeRotationX(-(Math.PI / 2 - SLOPE)).setPosition(0, RIDGE + 0.02, 0);
  for (let k = -count; k <= count; k++) {
    if (!k) continue;
    const x = k * (W + 0.14);
    const h = group(g, x, 0, 0);
    const c = NEXT_DOOR[(k + 40) % NEXT_DOOR.length];
    const flip = k % 2 ? 1 : -1;
    put(box(W + 0.13, EAVES + 0.05, FRONT - BACK, c), 0, (EAVES + 0.05) / 2, 0, h);
    put(box(W + 0.13, 0.3, 0.1, '#8d8f9c'), 0, 0.15, FRONT, h);
    put(box(W + 0.13, 0.14, 0.16, '#fff8ea'), 0, EAVES - 0.06, FRONT + 0.05, h);
    // The roof's body.
    const body = slab([[-FRONT, EAVES - 0.1], [FRONT, EAVES - 0.1], [0, RIDGE - 0.06]], W + 0.13, paint('#b54335'));
    body.rotation.y = Math.PI / 2;
    put(body, -(W + 0.13) / 2, 0, 0, h);
    const f = group(h, 0, 0, FRONT);
    pane(f, -1.4 * flip, 1.42, 1.5, 1.2, glass);
    pane(f, -1.4 * flip, 3.95, 1.15, 1.25, glass);
    pane(f, 1.2 * flip, 3.95, 1.15, 1.25, glass);
    doorway(f, 1.05 * flip, ['#8a4fbf', '#2f8f6b', '#c8553d', '#2456a6'][(k + 40) % 4]);
    put(box(0.6, 1.3, 0.6, '#a86b55'), 1.7 * flip, RIDGE + 0.05, -0.5, h);
    put(box(1.5, 0.2, 0.7, now === 'winter' ? '#f6fbff' : '#4d9a4f', { r: 0.1 }), -1.4 * flip, 0.35, 1.1, f);
    rows(10, 0.04, 0, x - W / 2 - 0.07, x + W / 2 + 0.07, now === 'winter' ? 0.75 : 0, list, slope);
  }
  for (const m of glass) (m.updateWorldMatrix(true, false), m.matrixWorld.decompose(m.position, m.quaternion, m.scale), m.removeFromParent());
  bake(g);
  g.add(tileMesh(list));
  // Some are at home, some aren't.
  const shines = [0, 1].map((i) => new THREE.MeshStandardMaterial({ color: i ? '#33507e' : '#3b5d8f', roughness: 0.25, emissive: i ? '#ffc766' : '#ff9d5c', emissiveIntensity: 0 }));
  shines.forEach((m, s) => {
    const some = group(g);
    glass.forEach((q, i) => (i * 7) % 5 > 1 === !!s && some.add(q));
    const one = bake(some);
    if (one) one.material = m;
  });
  return (night: number) => shines.forEach((m, i) => (m.emissiveIntensity = night * (i ? 1.1 : 0.25)));
}

function tree(parent: THREE.Object3D, x: number, z: number, size: number, now: Season) {
  const g = group(parent, x, 0, z);
  g.scale.setScalar(size);
  put(cyl(0.09, 0.14, 1.3, '#8a5a3b'), 0, 0.65, 0, g);
  const leaf = { winter: ['#f4faff', '#dcecf7'], spring: ['#ffb7d2', '#ff9ec2'], summer: ['#4ea75a', '#63bb62'], autumn: ['#f08a2c', '#e2562f'] }[now];
  for (const [i, [a, b, c, r]] of ([[0, 1.9, 0, 0.75], [0.5, 1.6, 0.2, 0.5], [-0.5, 1.65, -0.1, 0.55], [0.1, 2.5, 0, 0.48]] as const).entries()) put(ball(r, leaf[i % 2]), a, b, c, g);
}

function street(parent: THREE.Object3D, now: Season) {
  const g = group(parent);
  const wide = 90;
  const lawn = { winter: '#eef6fb', spring: '#8ccf5f', summer: '#74bd52', autumn: '#a9b552' }[now];
  const deep = { winter: '#dbe9f3', spring: '#79bf55', summer: '#62ad4b', autumn: '#97a548' }[now];
  put(box(wide, 0.4, 14, lawn, { r: 0.01 }), 0, -0.2, -6.9, g);
  put(box(wide, 0.4, 2.7, lawn, { r: 0.01 }), 0, -0.2, 3.15, g);
  put(box(wide, 0.36, 1.1, now === 'winter' ? '#e3e8ee' : '#d9d3c7', { r: 0.01 }), 0, -0.2, 5.05, g);
  put(box(wide, 0.34, 0.16, '#b9b4ac', { r: 0.02 }), 0, -0.18, 5.68, g);
  put(box(wide, 0.3, 4.2, '#5d6172', { r: 0.01 }), 0, -0.25, 7.85, g);
  put(box(wide, 0.36, 14, deep, { r: 0.01 }), 0, -0.22, 16.95, g);
  for (let i = -14; i <= 14; i++) put(box(1.3, 0.02, 0.12, '#f4f1e4', { r: 0.005 }), i * 3, -0.092, 7.85, g);
  for (let k = -6; k <= 6; k++) {
    const x = k * (W + 0.14);
    const door = k === 0 ? 1.05 : 1.05 * (k % 2 ? 1 : -1);
    for (let i = 0; i < 4; i++) put(box(0.95, 0.06, 0.52, i % 2 ? '#e9dfcb' : '#ddd1ba', { r: 0.02 }), x + door, 0.01, 2.2 + i * 0.62, g);
    put(box(1.0, 0.16, 0.6, '#c9c4ba'), x + door, 0.08, FRONT + 0.32, g);
    // The hedge between two gardens.
    put(box(0.3, 0.55, 2.3, deep, { r: 0.12 }), x - W / 2 - 0.07, 0.26, 3.2, g);
  }
  // Where the bins stand.
  put(box(2.35, 0.05, 0.85, '#cfc6b4', { r: 0.02 }), -1.55, 0.01, 3.55, g);
  for (const [x, z, s] of [[-9.2, 5, 1.1], [8.3, 5, 1.25], [-20, 5, 1.3], [19.5, 5, 1.1], [-31, 5, 1.2], [30, 5, 1.2], [-2.8, -6, 1.7], [3.6, -7, 1.9], [0.6, -9, 1.6], [-8, -7, 1.8], [9, -8, 2], [-15, -8, 2], [16, -7, 1.8]] as const) tree(g, x, z, s, now);
  // Hills far behind the row.
  const hill = { winter: ['#dfeaf6', '#cfdff0'], spring: ['#8fcb8a', '#7dbd86'], summer: ['#7fc27a', '#6db27a'], autumn: ['#d3b26a', '#c39a5c'] }[now];
  for (let i = -6; i <= 6; i++) {
    const h = put(ball(9, hill[(i + 6) % 2]), i * 9.5, -6.4 + ((i * i) % 3), -26, g);
    h.scale.set(1.15, 1, 0.3);
    h.castShadow = false;
  }
  bake(g);
  // Street lamps.
  const glow = new THREE.MeshStandardMaterial({ color: '#fff3cf', emissive: '#ffcf7a', emissiveIntensity: 0 });
  for (const x of [-3.9, 12.5, -16, 25, -28]) {
    const l = group(parent, x, 0, 5.45);
    put(cyl(0.045, 0.06, 3.1, '#37405a'), 0, 1.55, 0, l);
    put(box(0.34, 0.08, 0.34, '#37405a'), 0, 3.3, 0, l);
    const b = put(box(0.24, 0.28, 0.24, '#fff'), 0, 3.12, 0, l);
    b.material = glow;
    b.castShadow = false;
  }
  return (night: number) => (glow.emissiveIntensity = night * 1.6);
}

/** The chimney; its mouth is where the smoke comes from. */
export const CHIMNEY = new THREE.Vector3(-1.9, RIDGE + 0.85, -0.55);

export function shell(scene: THREE.Object3D, now: Season, reach: number) {
  const home = group(scene);
  interior(home);
  back(home);
  const flue = group(home);
  put(box(0.62, 1.4, 0.62, '#b9705a'), CHIMNEY.x, RIDGE, CHIMNEY.z, flue);
  put(box(0.74, 0.14, 0.74, '#fff8ea'), CHIMNEY.x, RIDGE + 0.72, CHIMNEY.z, flue);
  bake(flue);
  const f = front(home, now);
  const lit = [neighbours(scene, now, reach), street(scene, now)];
  return {
    home,
    front: f,
    night(n: number) {
      for (const l of lit) l(n);
      const lamp = f.lamp.material as THREE.MeshStandardMaterial;
      lamp.emissive.set('#ffb84d');
      lamp.emissiveIntensity = n * 1.6;
      f.shine(n);
    },
  };
}
export type Shell = ReturnType<typeof shell>;
