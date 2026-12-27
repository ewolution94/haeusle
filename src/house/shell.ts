// The house itself, its block and the street, for any plan: a terraced house, an old town house, one that stands by
// itself, or a flat in a block. Where it's the end of a block its outer wall has windows too. Everything around the
// house is built for the right end and mirrored for the left; the rooms are modules of their own (rooms.ts).
import * as THREE from 'three';
import { ball, bake, box, cone, cyl, group, paint, put, rect, slab } from './kit.ts';
import { CELL, FACE, floorAt, FRAME, FRONT, BACK, GAP, REAR, STOREY, WALL, type Form } from './form.ts';
import type { Rooms } from './rooms.ts';
import type { Season } from './sky.ts';

const WOOD = '#c98f57';
const SHUTTERS = ['#5b7f5a', '#4f7391', '#a85a4a', '#6f6a8a', '#7a8a55'];
const DOOR = ['#2f6f8f', '#5b7f5a', '#b5533c', '#3f4f7a', '#d9a62e'];
/** An end wall's windows on every floor: middle along the depth (towards the street), width, and how high. */
const END = [{ z: 0.62, w: 1.05, h: 1.12, y: 1.42 }, { z: -0.95, w: 0.6, h: 1.12, y: 1.42 }];
const DEEP = FACE - REAR;
const MID = (FACE + REAR) / 2;

/** What holds the rooms: the slabs between the floors, the walls between and beside them. */
function frame(parent: THREE.Object3D, f: Form) {
  const solid = group(parent);
  const low = f.floors[0], high = f.ceiling;
  for (let i = 0; i <= f.storeys; i++) {
    const y = low + i * STOREY;
    if (i < f.storeys || f.above) put(box(f.W, 0.16, FRONT - BACK + 0.12, '#fff8ea'), 0, y - 0.08, -0.06, solid);
  }
  for (let c = 1; c < f.cols; c++) put(box(0.1, high - low, FRONT - BACK, '#fff8ea'), -f.W / 2 + c * CELL, (low + high) / 2, 0, solid);
  const foot = f.below ? low - 0.16 : 0;
  for (const q of [-1, 1]) put(box(WALL, high + 0.1 - foot, FRONT - BACK + 0.24, f.plaster, { r: 0.005 }), q * (f.W / 2 + WALL / 2), (high + 0.1 + foot) / 2, -0.12, solid);
  // The ends of the garden wall beside the rooms' own pieces of it, and its foot.
  for (const q of [-1, 1]) put(box(WALL + 0.01, high + 0.1 - foot, 0.12, f.plaster, { r: 0.002 }), q * (f.W / 2 + WALL / 2), (high + 0.1 + foot) / 2, REAR + 0.06, solid);
  if (!f.below) put(box(2 * f.EDGE, 0.26, 0.05, '#a9adb6', { r: 0.01 }), 0, 0.13, REAR - 0.01, solid);
  bake(solid);
}

/** A flat roof: gravel (or snow) inside a parapet with a dark edge. */
function flatRoof(parent: THREE.Object3D, f: Form, x0: number, x1: number, now: Season, white: string, lines: number[] = []) {
  const w = x1 - x0, m = (x0 + x1) / 2;
  const c0 = f.eaves, ROOF = f.top;
  const top = ROOF - 0.05;
  put(box(w, ROOF - 0.18 - c0 + 0.2, DEEP, white, { r: 0.01 }), m, (ROOF - 0.18 + c0 - 0.2) / 2, MID, parent);
  for (const [a, b, c, d] of [[w + 0.1, 0.24, 0, DEEP / 2 - 0.07], [w + 0.1, 0.24, 0, -DEEP / 2 + 0.07], [0.24, DEEP, w / 2 - 0.07, 0], [0.24, DEEP, -w / 2 + 0.07, 0]]) {
    put(box(a, top - c0, b, white, { r: 0.01 }), m + c, (top + c0) / 2, MID + d, parent);
    put(box(a, 0.07, b + 0.05, FRAME(), { r: 0.015 }), m + c, ROOF - 0.03, MID + d, parent);
    if (now === 'winter') put(box(a - 0.05, 0.05, b - 0.02, '#f6fbff', { r: 0.02 }), m + c, ROOF + 0.02, MID + d, parent);
  }
  put(box(w - 0.3, 0.06, DEEP - 0.3, now === 'winter' ? '#f6fbff' : '#c9c5bb', { r: 0.02 }), m, ROOF - 0.17, MID, parent);
  for (const x of lines) put(box(0.2, 0.3, DEEP - 0.1, white, { r: 0.01 }), x, ROOF - 0.17, MID, parent);
}

/** A tiled roof, its ridge along the street. In winter the snow has slid off the lowest rows. */
function tiledRoof(parent: THREE.Object3D, f: Form, x0: number, x1: number, now: Season, gables: [string, string], over: [number, number]) {
  const half = DEEP / 2;
  const low = f.eaves - 0.1;
  const high = f.top - 0.06;
  const body = (x: number, w: number, c: string) => {
    const s = slab([[-half, low], [half, low], [half, low + 0.16], [0, high - 0.05], [-half, low + 0.16]], w, paint(c));
    s.rotation.y = Math.PI / 2;
    put(s, x, 0, MID, parent);
  };
  const m = (x0 + x1) / 2;
  body(x0, m - x0, gables[0]);
  body(m, x1 - m, gables[1]);
  const [a, b] = [x0 - over[0], x1 + over[1]];
  const run = half + 0.3;
  const tilt = Math.atan2(high - low - 0.16, half);
  const drop = run * Math.tan(tilt);
  const rows = 9;
  const long = Math.hypot(run, drop) / rows;
  for (const q of [1, -1]) for (let k = 0; k < rows; k++) {
    const t = (k + 0.5) / rows;
    const c = now === 'winter' && k < rows - 2 ? (k % 2 ? '#f4faff' : '#e9f2fa') : new THREE.Color(f.roof).offsetHSL(0, 0, k % 2 ? 0.025 : -0.012).getStyle();
    const r = put(box(b - a, 0.09, long + 0.05, c, { r: 0.03 }), (a + b) / 2, high + 0.05 - drop * t, MID + q * run * t, parent);
    r.rotation.x = q * (tilt - 0.05);
  }
  const top = put(cyl(0.09, 0.09, b - a + 0.04, now === 'winter' ? '#f4faff' : f.roof, { n: 12 }), (a + b) / 2, high + 0.08, MID, parent);
  top.rotation.z = Math.PI / 2;
  // Gutters.
  for (const q of [1, -1]) put(box(b - a, 0.1, 0.12, '#8b93a0', { r: 0.03 }), (a + b) / 2, high + 0.02 - drop, MID + q * (run + 0.03), parent);
}
/** A small window in the roof, over the street. */
function dormer(parent: THREE.Object3D, f: Form, x: number, now: Season, c: string) {
  const y = f.eaves + 0.62, z = MID + 1.05;
  put(box(1.05, 1.0, 1.3, c, { r: 0.02 }), x, y, z - 0.25, parent);
  put(box(0.72, 0.68, 0.06, FRAME(), { r: 0.015 }), x, y + 0.02, z + 0.4, parent);
  put(box(0.56, 0.52, 0.08, '#4b6f9e', { r: 0.01 }), x, y + 0.02, z + 0.405, parent);
  put(box(0.05, 0.52, 0.1, FRAME(), { r: 0.01 }), x, y + 0.02, z + 0.41, parent);
  put(box(1.3, 0.12, 1.55, now === 'winter' ? '#f4faff' : f.roof, { r: 0.04 }), x, y + 0.56, z - 0.2, parent);
}
/** A round window in a gable. */
function eye(parent: THREE.Object3D, f: Form, x: number, q: number) {
  for (const [r, c, d] of [[0.34, FRAME(), 0.03], [0.25, '#4b6f9e', 0.05]] as const) put(cyl(r, r, 0.06, c, { n: 24 }), x + q * d, f.eaves + 0.72, MID, parent).rotation.z = Math.PI / 2;
}

/** A pane with its frame and crossbars, facing the street. */
function pane(g: THREE.Object3D, x: number, y: number, w: number, h: number, glass: THREE.Object3D[], z = 0.05, shutter = '') {
  put(box(w + 0.16, h + 0.16, 0.08, FRAME(), { r: 0.015 }), x, y, z, g);
  const p = put(box(w, h, 0.1, '#33507e', { rough: 0.25, r: 0.01 }), x, y, z + 0.005, g);
  glass.push(p);
  if (w > 0.8) put(box(0.07, h, 0.12, FRAME(), { r: 0.01 }), x, y, z + 0.005, g);
  put(box(w + 0.26, 0.05, 0.18, '#d5d8dc', { r: 0.01 }), x, y - h / 2 - 0.1, z + 0.05, g);
  if (shutter && w > 0.8) for (const q of [-1, 1]) {
    put(box(0.34, h + 0.1, 0.05, shutter, { r: 0.015 }), x + q * (w / 2 + 0.29), y, z, g);
    for (let i = 0; i < 5; i++) put(box(0.25, 0.05, 0.02, new THREE.Color(shutter).offsetHSL(0, 0, -0.07).getStyle(), { r: 0.005 }), x + q * (w / 2 + 0.29), y + ((i - 2) * h) / 5.2, z + 0.03, g);
  }
}
function doorway(g: THREE.Object3D, x: number, colour: string) {
  put(box(1.12, 2.12, 0.08, FRAME(), { r: 0.015 }), x, 1.18, 0.05, g);
  const door = put(box(0.92, 2.0, 0.12, colour), x, 1.15, 0.07, g);
  put(box(0.42, 0.5, 0.03, '#ffe9a8', { r: 0.06 }), 0, 0.5, 0.06, door);
  for (const y of [-0.12, -0.6]) put(box(0.6, 0.36, 0.03, colour, { r: 0.04 }), 0, y, 0.055, door);
  put(ball(0.05, '#ffd34d', { rough: 0.3, metal: 0.4 }), 0.34, -0.02, 0.1, door);
  put(box(1.6, 0.1, 0.7, FRAME() === '#ffffff' ? '#e9e4da' : FRAME(), { r: 0.015 }), x, 2.4, 0.34, g);
  return door;
}
function balcony(g: THREE.Object3D, x: number, y: number, n: number) {
  put(box(2.3, 0.12, 0.95, '#dcdad4', { r: 0.02 }), x, y - 0.06, 0.48, g);
  for (const [w, d, a, b] of [[2.3, 0.05, 0, 0.92], [0.05, 0.92, -1.12, 0.46], [0.05, 0.92, 1.12, 0.46]]) put(box(w, 0.05, d, FRAME(), { r: 0.01 }), x + a, y + 0.86, b, g);
  for (let i = 0; i <= 12; i++) put(cyl(0.013, 0.013, 0.86, FRAME(), { n: 6 }), x - 1.12 + (i * 2.24) / 12, y + 0.43, 0.92, g);
  put(box(0.9, 0.18, 0.2, WOOD), x + (n % 2 ? 0.5 : -0.5), y + 0.8, 1.02, g);
  for (let i = 0; i < 4; i++) put(ball(0.1, ['#ff5d8f', '#ffd23f', '#ffffff'][(i + n) % 3]), x + (n % 2 ? 0.2 : -0.8) + i * 0.2, y + 0.94, 1.03, g);
}
/** The windows and the balconies of a house's floors `from` to `to`; `flip` mirrors them. The door is up to the caller. */
function face(g: THREE.Object3D, f: Form, from: number, to: number, glass: THREE.Object3D[], flip: number, n: number) {
  const s = f.shutters ? SHUTTERS[n % SHUTTERS.length] : '';
  for (let i = from; i < to; i++) for (let c = 0; c < f.cols; c++) {
    const x = f.x(c) * flip;
    if (i) {
      pane(g, x, floorAt(i) + 1.39, 1.3, 1.25, glass, 0.05, s);
      if (f.balconies && c === 0) balcony(g, x, floorAt(i), n + i);
    } else if (c !== f.door) pane(g, x, 1.42, 1.6, 1.25, glass, 0.05, s);
    else pane(g, x + 0.93 * flip, 1.6, 0.42, 0.9, glass);
  }
}

/** What the front shows once it's folded open: the rooms go on, with the backs of the windows and the door. */
function behind(g: THREE.Object3D, f: Form, door: THREE.MeshStandardMaterial) {
  const walls: THREE.MeshStandardMaterial[] = [];
  const paints: THREE.Mesh[] = [];
  const hole = (x: number, y: number, w: number, h: number) => {
    put(box(w + 0.18, h + 0.18, 0.05, '#ffffff', { r: 0.02 }), x, y, -0.05, g);
    put(box(w, h, 0.03, '#a9dcf5', { r: 0.01 }), x, y, -0.07, g);
    put(box(0.06, h, 0.04, '#ffffff', { r: 0.01 }), x, y, -0.08, g);
    put(box(w, 0.06, 0.04, '#ffffff', { r: 0.01 }), x, y + h * 0.12, -0.08, g);
    put(box(w + 0.3, 0.07, 0.16, '#fff8ea', { r: 0.02 }), x, y - h / 2 - 0.1, -0.1, g);
  };
  const picture = (x: number, y: number, w: number, h: number, edge: string, c: string, dot: string) => {
    put(box(w, h, 0.05, edge, { r: 0.02 }), x, y, -0.05, g);
    put(box(w - 0.1, h - 0.1, 0.03, c, { r: 0.01 }), x, y, -0.07, g);
    put(ball(Math.min(w, h) * 0.17, dot), x + w * 0.08, y + h * 0.05, -0.08, g).scale.z = 0.12;
  };
  f.floors.forEach((y, i) => {
    if (i) put(box(f.W, 0.16, 0.05, '#fff8ea', { r: 0.01 }), 0, y - 0.08, -0.045, g);
    for (let c = 0; c < f.cols; c++) {
      const x = f.x(c);
      const m = new THREE.MeshStandardMaterial({ roughness: 0.8 });
      const p = put(box(CELL - 0.16, 2.22, 0.02, '#fff', { r: 0.005 }), x, y + 1.12, -0.03, g);
      p.material = m;
      p.castShadow = false;
      walls.push(m);
      paints.push(p);
      put(box(CELL - 0.16, 0.14, 0.04, '#fff8ea', { r: 0.01 }), x, y + 0.07, -0.045, g);
      if (i + f.below) {
        hole(x, y + 1.39, 1.3, 1.25);
        if ((i + c) % 2) picture(x - 1.0, y + 1.44, 0.34, 0.44, '#ffd23f', '#fff6e0', '#ff6f91');
        else picture(x + 0.98, y + 1.59, 0.4, 0.34, '#ff6f91', '#e5f6ff', '#57b36a');
      } else if (c !== f.door) hole(x, 1.42, 1.5, 1.2);
      else {
        hole(x + 0.88, 1.6, 0.42, 0.9);
        put(box(1.12, 2.1, 0.05, '#ffffff'), x - 0.35, 1.19, -0.05, g);
        const b = put(box(0.92, 1.98, 0.05, '#fff'), x - 0.35, 1.15, -0.07, g);
        b.material = door;
        paints.push(b);
        put(ball(0.05, '#ffd34d'), x - 0.7, 1.11, -0.12, g);
        // Coats by the door.
        put(box(0.36, 0.07, 0.05, WOOD), x - 1.13, 1.95, -0.06, g);
        put(box(0.2, 0.72, 0.13, '#ff8a3d', { r: 0.06 }), x - 1.2, 1.56, -0.12, g);
        put(box(0.15, 0.42, 0.11, '#ff6f91', { r: 0.05 }), x - 1.02, 1.71, -0.12, g);
      }
    }
  });
  for (let c = 1; c < f.cols; c++) put(box(0.1, f.ceiling - f.floors[0] - 0.1, 0.05, '#fff8ea', { r: 0.01 }), -f.W / 2 + c * CELL, (f.ceiling + f.floors[0]) / 2, -0.045, g);
  return { walls, paints };
}

/** The front: one big door like a doll's house, which swings over the neighbour's so the end wall stays in sight.
 *  Around a flat only its own piece of the building opens. */
function front(parent: THREE.Object3D, f: Form) {
  const { EDGE } = f;
  const y0 = f.below ? f.floors[0] - 0.13 : 0.02;
  const y1 = f.above ? f.ceiling - 0.1 : f.ceiling - 0.205;
  const skin = new THREE.MeshStandardMaterial({ color: '#ff8a3d', roughness: 0.6 });
  const shine = new THREE.MeshStandardMaterial({ color: '#4b6f9e', roughness: 0.2, emissive: '#ffc766', emissiveIntensity: 0 });
  const glass: THREE.Object3D[] = [];
  const leaf = group(parent);
  const inner = group(leaf);
  const trim = group(inner);
  put(slab(rect(-EDGE, y0, 2 * EDGE, y1 - y0), 0.1, paint(f.plaster)), 0, 0, 0, trim);
  put(box(2 * EDGE - 0.04, y1 - y0 - 0.06, 0.02, '#fff3dc'), 0, (y0 + y1) / 2, -0.012, trim);
  if (!f.below) put(box(2 * EDGE, 0.26, 0.05, '#a9adb6', { r: 0.01 }), 0, 0.15, 0.1, trim);
  const { walls, paints } = behind(trim, f, skin);
  const out = group(trim, 0, 0, 0.1);
  face(out, f, f.below, f.below + f.storeys, glass, 1, 0);
  // The door is in the leaf, or down where everybody comes in.
  const at = f.below ? group(parent, 0, 0, FACE) : out;
  const dx = f.x(f.door) - 0.35;
  if (!f.below) {
    // A flower box under the big window.
    const x = f.x(0);
    put(box(1.6, 0.2, 0.26, WOOD), x, 0.68, 0.2, out);
    for (let i = 0; i < 7; i++) put(ball(0.1, ['#ff5d8f', '#ffd23f', '#ffffff'][i % 3]), x - 0.65 + i * 0.215, 0.83 + (i % 2) * 0.04, 0.22, out);
  }
  const door = doorway(at, dx, '#fff');
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.34));
  put(plate, dx + 0.85, 2.32, 0.075, at);
  const lamp = put(ball(0.1, '#ffd98a'), dx - 0.77, 2.0, 0.16, at);
  lamp.material = new THREE.MeshStandardMaterial({ color: '#ffd98a', emissive: '#ffb84d', emissiveIntensity: 0 });
  put(cyl(0.12, 0.05, 0.08, '#4d576a'), dx - 0.77, 2.12, 0.16, at);
  door.material = skin;
  for (const m of door.children as THREE.Mesh[]) if (m.position.y < 0 && m.position.x === 0) m.material = skin;
  // The panes stay apart so they can light up at night; so does the paint that's a setting or a room's.
  for (const m of glass) m.removeFromParent();
  bakeKeeping(trim, [...(f.below ? [] : [door, lamp, plate]), ...paints]);
  if (f.below) bakeKeeping(at, [door, lamp, plate]);
  const panes = group(out);
  for (const m of glass) panes.add(m);
  bake(panes)!.material = shine;

  const { side } = f;
  let open = 0, night = 0;
  const set = (t: number) => {
    open = t;
    leaf.position.set(-side * EDGE, 0, FACE);
    inner.position.set(side * EDGE, 0, -0.1);
    leaf.rotation.y = -side * open * 2.95;
    // Someone's at home: the shut front's windows light up.
    shine.emissiveIntensity = night * 0.95 * (1 - t);
  };
  return {
    set,
    night(n: number) {
      night = n;
      (lamp.material as THREE.MeshStandardMaterial).emissiveIntensity = n * 1.6;
      set(open);
    },
    /** The rooms behind it, cell by cell. */
    rooms(colours: string[]) {
      colours.forEach((c, i) => walls[i]?.color.set(c));
    },
    colour(c: string) {
      skin.color.set(c);
    },
    number(n: string) {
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
      (plate.material as THREE.MeshStandardMaterial).map?.dispose();
      (plate.material as THREE.Material).dispose();
      plate.material = new THREE.MeshStandardMaterial({ map: t, roughness: 0.4, transparent: true });
    },
  };
}
function bakeKeeping(g: THREE.Object3D, keep: THREE.Object3D[]) {
  const homes = keep.map((k) => k.parent!);
  for (const k of keep) k.removeFromParent();
  bake(g);
  keep.forEach((k, i) => homes[i].add(k));
}

/** What an end wall of ours shows: windows on every floor, outside and (painted like the front's back) inside. */
function endWall(parent: THREE.Object3D, f: Form, side: 1 | -1, shine: THREE.MeshStandardMaterial) {
  const g = group(parent);
  const out = group(g, side * f.EDGE, 0, 0);
  out.rotation.y = (side * Math.PI) / 2;
  const glass: THREE.Object3D[] = [];
  const within = group(g, side * (f.W / 2 - 0.05), 0, 0);
  within.rotation.y = (-side * Math.PI) / 2;
  for (let i = 0; i < f.all; i++) for (const { z, w, h, y } of END) {
    const fl = floorAt(i);
    pane(out, -side * z, fl + y, w, h, glass, 0.03);
    if (!f.floors.includes(fl)) continue;
    put(box(w + 0.16, h + 0.16, 0.05, '#ffffff', { r: 0.02 }), side * z, fl + y, 0.02, within);
    put(box(w, h, 0.05, '#a9dcf5', { r: 0.01 }), side * z, fl + y, 0.03, within);
    if (w > 0.8) put(box(0.06, h, 0.06, '#ffffff', { r: 0.01 }), side * z, fl + y, 0.035, within);
    put(box(w + 0.26, 0.06, 0.16, '#fff8ea', { r: 0.02 }), side * z, fl + y - h / 2 - 0.1, 0.07, within);
  }
  put(box(DEEP, 0.26, 0.05, '#a9adb6', { r: 0.01 }), -side * MID, 0.13, 0.01, out);
  for (const m of glass) m.removeFromParent();
  bake(g);
  const panes = group(g, side * f.EDGE, 0, 0);
  panes.rotation.y = out.rotation.y;
  for (const m of glass) panes.add(m);
  bake(panes)!.material = shine;
}

/** The flats under and over ours, shut. */
function others(parent: THREE.Object3D, f: Form, shine: THREE.MeshStandardMaterial) {
  if (!f.below && !f.above) return;
  const g = group(parent);
  const glass: THREE.Object3D[] = [];
  for (const [from, to] of [[0, f.below], [f.below + f.storeys, f.all]]) {
    if (to <= from) continue;
    const y0 = from ? floorAt(from) - 0.16 : 0;
    const y1 = to === f.all ? f.eaves + 0.05 : floorAt(to) - 0.16;
    put(box(2 * f.EDGE, y1 - y0, DEEP, f.plaster, { r: 0.004 }), 0, (y0 + y1) / 2, MID, g);
    face(group(g, 0, 0, FACE), f, from, to, glass, 1, from + 1);
    rear(g, f, from, to, glass, 1);
  }
  put(box(2 * f.EDGE, 0.26, 0.05, '#a9adb6', { r: 0.01 }), 0, 0.15, FACE, g);
  light(g, glass, [shine]);
}
function rear(h: THREE.Object3D, f: Form, from: number, to: number, glass: THREE.Object3D[], flip: number) {
  const b = group(h, 0, 0, REAR);
  b.rotation.y = Math.PI;
  for (let i = from; i < to; i++) for (let c = 0; c < f.cols; c++) {
    const x = f.x(c) * flip;
    if (!i && c === f.cols - 1) pane(b, x, 1.35, 1.9, 1.9, glass, 0.03);
    else pane(b, x, floorAt(i) + 1.39, 1.2, 1.1, glass, 0.03);
  }
}
/** Bakes a building; its panes become one mesh for each light: some are at home, some aren't. */
function light(g: THREE.Object3D, glass: THREE.Object3D[], shines: THREE.MeshStandardMaterial[]) {
  g.updateMatrixWorld(true);
  const back = g.matrixWorld.clone().invert();
  for (const m of glass) (m.matrixWorld.premultiply(back).decompose(m.position, m.quaternion, m.scale), m.removeFromParent());
  bake(g);
  shines.forEach((m, s) => {
    const some = group(g);
    glass.forEach((q, i) => (shines.length < 2 || (i * 7) % 5 > 1 === !!s) && some.add(q));
    const one = bake(some);
    if (one) one.material = m;
  });
}

/** A block, or what's left of ours: `count` houses from x0 on, all with their own door; `ends` are free. */
function row(parent: THREE.Object3D, f: Form, x0: number, count: number, now: Season, glass: THREE.Object3D[], salt: number, ends: number[]) {
  const g = group(parent);
  const w = 2 * f.EDGE;
  const colour = (n: number) => f.next[(n + f.next.length * 9) % f.next.length];
  const x1 = x0 + count * w;
  for (let k = 0; k < count; k++) {
    const h = group(g, x0 + (k + 0.5) * w, 0, 0);
    const n = k + salt;
    const flip = n % 2 ? -1 : 1;
    put(box(w, f.eaves, DEEP, colour(n), { r: 0.005 }), 0, f.eaves / 2, MID, h);
    const at = group(h, 0, 0, FACE);
    put(box(w, 0.26, 0.05, '#a9adb6', { r: 0.01 }), 0, 0.15, 0, at);
    face(at, f, 0, f.all, glass, flip, n + 1);
    doorway(at, (f.x(f.door) - 0.35) * flip, DOOR[n % 5]);
    rear(h, f, 0, f.all, glass, flip);
    if (f.pitched) {
      const free = (q: number) => (k === (q < 0 ? 0 : count - 1) && ends.includes(q) ? 0.22 : 0);
      tiledRoof(h, f, -w / 2, w / 2, now, [colour(n), colour(n)], [free(-1), free(1)]);
      put(box(0.55, 1.1, 0.55, '#a86b55'), 1.7 * flip, f.top + 0.05, -0.75, h);
      put(box(0.66, 0.12, 0.66, '#d9cfc2'), 1.7 * flip, f.top + 0.62, -0.75, h);
      if (n % 2 || f.cols > 2) dormer(h, f, -0.6 * flip, now, colour(n));
    } else put(cyl(0.12, 0.12, 0.75, '#b9c0c9', { metal: 0.3, rough: 0.4 }), 1.6 * flip, f.top + 0.2, -0.7, h);
  }
  // Pipes down between the houses.
  for (let k = 1; k < count; k++) put(cyl(0.045, 0.045, f.eaves, '#8b93a0', { n: 10 }), x0 + k * w, f.eaves / 2, FACE + 0.06, g);
  for (const q of ends) {
    const e = group(g, q > 0 ? x1 : x0, 0, 0);
    e.rotation.y = (q * Math.PI) / 2;
    for (let i = 0; i < f.all; i++) for (const { z, w: a, h, y } of END) pane(e, -q * z, floorAt(i) + y, a, h, glass, 0.03);
    if (f.pitched) eye(g, f, q > 0 ? x1 : x0, q);
  }
  if (!f.pitched) flatRoof(g, f, x0, x1, now, f.next[1], Array.from({ length: count - 1 }, (_, k) => x0 + (k + 1) * w));
  return g;
}

function tree(parent: THREE.Object3D, x: number, z: number, size: number, now: Season) {
  const g = group(parent, x, 0, z);
  g.scale.setScalar(size);
  put(cyl(0.09, 0.14, 1.3, '#8a5a3b'), 0, 0.65, 0, g);
  const leaf = { winter: ['#f4faff', '#dcecf7'], spring: ['#ffb7d2', '#ff9ec2'], summer: ['#4ea75a', '#63bb62'], autumn: ['#f08a2c', '#e2562f'] }[now];
  for (const [i, [a, b, c, r]] of ([[0, 1.9, 0, 0.75], [0.5, 1.6, 0.2, 0.5], [-0.5, 1.65, -0.1, 0.55], [0.1, 2.5, 0, 0.48]] as const).entries()) put(ball(r, leaf[i % 2]), a, b, c, g);
}

type Set = { all: THREE.Group; beside: THREE.Group; behind: THREE.Group; across: THREE.Group };
/** Everything around the house. `mine` is ours and is never mirrored. */
function street(mine: THREE.Object3D, { all, beside: side, behind, across }: Set, f: Form, now: Season, far: boolean) {
  const { EDGE, R, BLOCK, count, right } = f;
  const beside = group(side);
  const g = group(all);
  const wide = 150;
  const lawn = { winter: '#eef6fb', spring: '#8ccf5f', summer: '#74bd52', autumn: '#a9b552' }[now];
  const deep = { winter: '#dbe9f3', spring: '#79bf55', summer: '#62ad4b', autumn: '#97a548' }[now];
  const stone = now === 'winter' ? '#e3e8ee' : '#d9d3c7';
  put(box(wide, 0.4, 18, lawn, { r: 0.01 }), 0, -0.2, -8.9, g);
  put(box(wide, 0.4, 4.5, lawn, { r: 0.01 }), 0, -0.2, 2.25, g);
  put(box(wide, 0.36, 1.1, stone, { r: 0.01 }), 0, -0.2, 5.05, g);
  put(box(wide, 0.34, 0.16, '#b9b4ac', { r: 0.02 }), 0, -0.18, 5.68, g);
  put(box(wide, 0.3, 4.2, '#5d6172', { r: 0.01 }), 0, -0.25, 7.85, g);
  put(box(wide, 0.36, 20, deep, { r: 0.01 }), 0, -0.22, 19.95, g);
  for (let i = -24; i <= 24; i++) put(box(1.3, 0.02, 0.12, '#f4f1e4', { r: 0.005 }), i * 3, -0.092, 7.85, g);

  const path = (at: THREE.Object3D, x: number) => {
    for (let i = 0; i < 4; i++) put(box(0.95, 0.06, 0.52, i % 2 ? '#e6e3dc' : '#d8d4ca', { r: 0.02 }), x, 0.01, 2.35 + i * 0.6, at);
    put(box(1.2, 0.16, 0.7, '#c3c5c9'), x, 0.08, FACE + 0.35, at);
  };
  const w = 2 * EDGE;
  const dx = f.x(f.door) - 0.35;
  const shines = [0, 1].map((i) => new THREE.MeshStandardMaterial({ color: i ? '#4b6f9e' : '#557aa8', roughness: 0.25, emissive: i ? '#ffc766' : '#ff9d5c', emissiveIntensity: 0 }));
  /** Houses from x0 on with their gardens; `salt` sets their colours, doors and which way round they are. */
  const build = (at: THREE.Object3D, x0: number, n: number, salt: number, ends: number[]) => {
    if (n < 1) return;
    const glass: THREE.Object3D[] = [];
    light(row(at, f, x0, n, now, glass, salt, ends), glass, shines);
    const plots = group(at);
    for (let k = 0; k < n; k++) {
      const x = x0 + (k + 0.5) * w;
      path(plots, x + dx * ((k + salt) % 2 ? -1 : 1));
      put(box(4.6, 0.08, 1.7, '#d3cfc6', { r: 0.02 }), x, 0.0, REAR - 0.95, plots);
      hedge(plots, x0 + k * w);
    }
    hedge(plots, x0 + n * w);
    bake(plots);
  };
  const hedge = (at: THREE.Object3D, x: number, front = true) => {
    // It starts far enough out for our front to swing past.
    if (front) put(box(0.3, 0.55, 1.35, deep, { r: 0.12 }), x, 0.26, 3.75, at);
    put(box(0.3, 0.95, 5.2, deep, { r: 0.12 }), x, 0.46, REAR - 3.0, at);
  };
  const L = R - BLOCK;
  // The rest of our block, then on either side a gap and the next ones.
  build(all, L, count - 1 - right, 1, [-1]);
  build(side, EDGE, right, 2, [1]);
  const step = BLOCK + GAP;
  const alone = count === 1;
  for (let i = 0; i < (far ? (alone ? 3 : 2) : 1); i++) build(side, R + GAP + i * step, count, 2 + i, [-1, 1]);
  for (let i = 0; i < (far ? (alone ? 3 : 1) : alone ? 1 : 0); i++) build(all, L - step - i * step, count, 3 + i, [-1, 1]);

  const left = group(all);
  path(mine, dx);
  put(box(4.6, 0.08, 1.7, '#dccfb8', { r: 0.02 }), 0, 0, REAR - 0.95, left);
  put(box(BLOCK + 0.8, 0.95, 0.3, deep, { r: 0.12 }), R - BLOCK / 2, 0.46, REAR - 5.6, left);
  // The side garden: a way round to the back, flowers along the wall, and a hedge to the next block.
  const garden = right ? beside : left;
  for (let i = 0; i < 9; i++) put(box(0.8, 0.06, 0.5, i % 2 ? '#e6e3dc' : '#d8d4ca', { r: 0.02 }), R + 1.35, 0.01, 4.15 - i * 0.78, garden);
  for (let i = 0; i < 6; i++) {
    const z = 1.5 - i * 0.62;
    put(ball(0.24, now === 'winter' ? '#e6f0f8' : deep), R + 0.34, 0.16, z, garden);
    if (now !== 'winter') for (const [a, b, c] of [[0.1, 0.34, 0.08], [-0.05, 0.38, -0.08], [0.18, 0.24, -0.1]]) put(ball(0.07, ['#8fb6ff', '#ff9ec2', '#ffffff'][i % 3]), R + 0.34 + a, b, z + c, garden);
  }
  put(box(0.3, 0.55, 1.35, deep, { r: 0.12 }), R + 4.6, 0.26, 3.75, garden);
  // Our terrace: a table, two chairs, a parasol folded for the winter.
  const t = group(mine, -1.2, 0, REAR - 1.05);
  put(cyl(0.45, 0.45, 0.05, '#ffffff', { n: 28 }), 0, 0.62, 0, t);
  put(cyl(0.04, 0.22, 0.6, '#4d576a'), 0, 0.32, 0, t);
  for (const q of [-1, 1]) (put(box(0.42, 0.06, 0.42, '#ff8a3d'), q * 0.8, 0.38, 0, t), put(box(0.06, 0.5, 0.42, '#ff8a3d'), q * 1.0, 0.62, 0, t), put(box(0.3, 0.36, 0.3, '#4d576a'), q * 0.8, 0.19, 0, t));
  put(cyl(0.025, 0.025, 2.2, WOOD, { n: 8 }), 0, 1.4, 0, t);
  if (now === 'winter') put(cone(0.13, 1.1, '#f4b81f'), 0, 2.0, 0, t);
  else put(cone(1.1, 0.42, '#f4b81f', 8), 0, 2.4, 0, t);
  // Where the bins stand.
  put(box(2.35, 0.05, 0.85, '#cfc6b4', { r: 0.02 }), -1.55, 0.01, 3.55, mine);

  for (const [x, z, s] of [[-6.5, 5, 1.1], [-18, 5, 1.3], [-30, 5, 1.2]] as const) tree(left, x - EDGE, z, s, now);
  for (const [x, z, s] of [[5.7, 4.2, 1.2], [17, 5, 1.1], [28, 5, 1.2], [3.96, -3.4, 1.35]] as const) tree(beside, R + x, z, s, now);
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
  for (const x of [-4.1 + 2.94 - EDGE, -16, -28, R + 9.5, R + 22]) {
    const l = group(x > 0 ? beside : posts, x, 0, 5.45);
    put(cyl(0.045, 0.06, 3.1, '#37405a'), 0, 1.55, 0, l);
    put(box(0.34, 0.08, 0.34, '#37405a'), 0, 3.3, 0, l);
    const b = put(box(0.24, 0.28, 0.24, '#fff'), x, 3.12, 5.45, x > 0 ? beside : lights);
    b.material = glow;
    b.castShadow = false;
  }
  for (const q of [g, left, posts, beside, behind, across]) bake(q);
  return (night: number) => {
    glow.emissiveIntensity = night * 1.6;
    shines.forEach((m, i) => (m.emissiveIntensity = night * (i ? 1.1 : 0.25)));
  };
}

const smooth = (x: number, a: number, b: number) => THREE.MathUtils.smoothstep(x, a, b);

export function shell(scene: THREE.Object3D, home: THREE.Object3D, rooms: Rooms, f: Form, now: Season, wide: boolean) {
  frame(home, f);
  const top = group(home);
  if (f.pitched) {
    const over = ([-1, 1] as const).map((q) => (f.free.includes(q) ? 0.22 : 0)) as [number, number];
    tiledRoof(top, f, -f.EDGE, f.EDGE, now, [f.plaster, f.plaster], over);
    dormer(top, f, f.cols === 3 ? 0 : 0.9, now, f.plaster);
    put(box(0.55, 1.5, 0.55, '#a86b55'), f.chimney.x, f.top - 0.35, f.chimney.z, top);
    put(box(0.68, 0.12, 0.68, '#d9cfc2'), f.chimney.x, f.top + 0.42, f.chimney.z, top);
    for (const q of f.free) eye(top, f, q * f.EDGE, q);
  } else {
    flatRoof(top, f, -f.EDGE, f.EDGE, now, f.plaster);
    put(cyl(0.15, 0.15, 0.95, '#b9c0c9', { metal: 0.3, rough: 0.4 }), f.chimney.x, f.top + 0.25, f.chimney.z, top);
    put(cyl(0.21, 0.21, 0.06, '#4d576a'), f.chimney.x, f.top + 0.72, f.chimney.z, top);
  }
  bake(top);
  const leaf = front(home, f);
  const shine = new THREE.MeshStandardMaterial({ color: '#4b6f9e', roughness: 0.2, emissive: '#ffc766', emissiveIntensity: 0 });
  for (const q of f.free) endWall(home, f, q, shine);
  others(home, f, shine);

  const all = group(scene);
  const set: Set = { all, beside: group(all), behind: group(all), across: group(all) };
  const mine = group(scene);
  const lit = street(mine, set, f, now, wide);
  bake(mine);
  all.scale.x = f.side;
  const paintIt = () => leaf.rooms(rooms.order.map((id) => rooms.list.get(id)!.colour));
  paintIt();
  return {
    front: leaf,
    /** The rooms have changed places: the front's back follows. */
    repaint: paintIt,
    /** Whoever walks round the house (`a`, 0 in front of it, π behind) looks past what stands in the way:
     *  it sinks into the ground and comes up again, like the scenery of a toy theatre. True when something moved. */
    walk(a: number) {
      let moved = false;
      const down = (o: THREE.Object3D, k: number) => {
        if (o.position.y === -k * 16) return;
        moved = true;
        o.position.y = -k * 16;
        o.visible = k < 0.995;
      };
      down(set.beside, smooth(a, 0.7, 1.05) * (1 - smooth(a, 2.1, 2.45)));
      down(set.behind, smooth(a, 1.35, 1.8));
      down(set.across, 1 - smooth(a, 1.45, 1.9));
      return moved;
    },
    night(n: number) {
      lit(n);
      shine.emissiveIntensity = n * 0.95;
      leaf.night(n);
    },
  };
}
