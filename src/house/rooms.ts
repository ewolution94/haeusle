// The furniture that only stands there. What a duty is about lives in things.ts.
import * as THREE from 'three';
import { ball, bake, box, cone, cyl, group, put, ring } from './kit.ts';
import { FLOORS } from './shell.ts';

const [E, O, D] = FLOORS;

export function rooms(parent: THREE.Object3D) {
  const g = group(parent);

  // Kitchen: a run of units along the back, with a gap where the dishwasher goes (x -0.95).
  const k = group(g, 0, E, 0);
  put(box(0.72, 1.9, 0.66, '#ff6f61', { r: 0.08 }), -2.4, 0.95, -1.42, k); // the fridge
  put(box(0.03, 0.42, 0.05, '#fff'), -2.12, 1.35, -1.07, k);
  put(box(0.03, 0.3, 0.05, '#fff'), -2.12, 0.6, -1.07, k);
  put(box(0.68, 0.015, 0.02, '#d9534a'), -2.4, 0.95, -1.085, k);
  put(box(0.66, 0.8, 0.6, '#2f7f8f'), -1.68, 0.42, -1.45, k);
  put(box(0.5, 0.05, 0.03, '#fff', { r: 0.01 }), -1.68, 0.68, -1.14, k);
  put(box(0.3, 0.8, 0.6, '#2f7f8f'), -0.25, 0.42, -1.45, k);
  put(box(1.92, 0.08, 0.68, '#fff8ea'), -1.05, 0.87, -1.44, k);
  put(box(0.46, 0.06, 0.34, '#a9c4cc'), -1.6, 0.9, -1.44, k);
  put(cyl(0.02, 0.02, 0.26, '#dfe8ec'), -1.6, 1.03, -1.66, k);
  // A table with two stools.
  put(cyl(0.52, 0.52, 0.07, '#ffb347', { n: 32 }), -1.75, 0.72, 0.55, k);
  put(cyl(0.06, 0.2, 0.7, '#fff8ea'), -1.75, 0.35, 0.55, k);
  for (const x of [-2.38, -1.12]) (put(cyl(0.2, 0.2, 0.08, '#e9566a'), x, 0.45, 0.85, k), put(cyl(0.04, 0.13, 0.42, '#fff8ea'), x, 0.21, 0.85, k));
  put(cyl(0.17, 0.1, 0.1, '#fff'), -1.75, 0.8, 0.55, k);
  for (const [x, z, c] of [[-1.8, 0.52, '#ff5a4f'], [-1.69, 0.56, '#ffd23f'], [-1.76, 0.62, '#7ac74f']] as const) put(ball(0.075, c), x, 0.87, z, k);

  // Living room: a sofa under the window, a rug, a lamp, a shelf.
  const l = group(g, 0, E, 0);
  put(box(1.62, 0.3, 0.72, '#ff8552', { r: 0.1 }), 1.55, 0.3, -1.24, l);
  put(box(1.62, 0.6, 0.24, '#f4753f', { r: 0.1 }), 1.55, 0.58, -1.56, l);
  for (const x of [0.76, 2.34]) put(box(0.22, 0.5, 0.74, '#f4753f', { r: 0.09 }), x, 0.4, -1.24, l);
  put(box(0.34, 0.32, 0.14, '#ffe08a', { r: 0.07 }), 1.15, 0.62, -1.3, l).rotation.z = 0.25;
  put(box(0.34, 0.32, 0.14, '#7be0d2', { r: 0.07 }), 1.95, 0.62, -1.3, l).rotation.z = -0.2;
  put(cyl(0.95, 0.95, 0.025, '#fff0cf', { n: 40 }), 1.4, 0.02, 0.35, l);
  put(cyl(0.72, 0.72, 0.03, '#ff9eb5', { n: 40 }), 1.4, 0.022, 0.35, l);
  put(cyl(0.42, 0.42, 0.035, '#fff0cf', { n: 40 }), 1.4, 0.024, 0.35, l);

  // Nursery: a cot, a chest with a changing mat, the moon on the wall.
  const n = group(g, 0, O, 0);
  put(box(1.2, 0.1, 0.72, '#fff'), -0.8, 0.34, -1.3, n);
  put(box(1.1, 0.14, 0.62, '#ffd1dc', { r: 0.06 }), -0.8, 0.45, -1.3, n);
  put(box(0.3, 0.1, 0.44, '#fff', { r: 0.05 }), -1.16, 0.56, -1.3, n);
  for (const x of [-1.4, -0.2]) put(box(0.07, 0.95, 0.74, '#fff'), x, 0.48, -1.3, n);
  for (let i = 0; i < 9; i++) put(cyl(0.018, 0.018, 0.55, '#fff', { n: 8 }), -1.28 + i * 0.12, 0.66, -0.95, n);
  put(box(1.24, 0.05, 0.05, '#fff'), -0.8, 0.94, -0.95, n);
  put(box(1.1, 0.72, 0.56, '#ffd966'), -2.18, 0.38, -1.42, n);
  for (const y of [0.22, 0.52]) (put(box(0.98, 0.24, 0.03, '#ffe9a8'), -2.18, y, -1.13, n), put(ball(0.035, '#fff'), -2.18, y, -1.1, n));
  put(box(1.0, 0.09, 0.5, '#fff', { r: 0.04 }), -2.18, 0.78, -1.42, n);
  put(cyl(0.72, 0.72, 0.03, '#ffd966', { n: 5 }), -1.05, 0.02, 0.45, n);

  // Bathroom: a basin with a mirror; tub and washing machine are things.
  const b = group(g, 0, O, 0);
  put(box(0.5, 0.14, 0.4, '#fff', { r: 0.06 }), 2.36, 0.82, -1.5, b);
  put(cyl(0.07, 0.1, 0.76, '#fff'), 2.36, 0.4, -1.55, b);
  put(box(0.44, 0.62, 0.04, '#ffb347', { r: 0.1 }), 2.36, 1.5, -1.77, b);
  put(box(0.36, 0.54, 0.04, '#dff5ff', { r: 0.08 }), 2.36, 1.5, -1.755, b);
  put(box(1.0, 0.03, 0.6, '#ff9eb5', { r: 0.015 }), 1.5, 0.02, 0.15, b);

  // Bedroom: a wardrobe between the windows, a desk with a screen, books, boxes, a small lamp.
  const a = group(g, 0, D, 0);
  put(box(1.15, 0.06, 0.56, '#fff'), 1.95, 0.72, -0.35, a);
  for (const x of [1.46, 2.44]) put(box(0.05, 0.7, 0.5, '#e9566a'), x, 0.36, -0.35, a);
  put(box(0.56, 0.36, 0.04, '#2b2d42'), 1.95, 1.04, -0.5, a);
  put(box(0.5, 0.3, 0.045, '#66d9c5'), 1.95, 1.04, -0.495, a);
  put(box(0.1, 0.12, 0.08, '#2b2d42'), 1.95, 0.8, -0.5, a);
  put(cyl(0.2, 0.2, 0.08, '#3d9be0'), 1.85, 0.44, 0.35, a);
  put(cyl(0.04, 0.16, 0.42, '#2b2d42'), 1.85, 0.2, 0.35, a);
  put(box(1.25, 1.95, 0.55, '#ffffff'), 0.1, 0.98, -1.48, a); // the wardrobe
  for (const q of [-0.31, 0.31]) (put(box(0.58, 1.8, 0.03, '#ffe3cf', { r: 0.02 }), 0.1 + q, 1.0, -1.2, a), put(ball(0.03, '#c98f57'), 0.1 + Math.sign(q) * 0.07, 1.0, -1.17, a));
  put(cyl(0.8, 0.8, 0.025, '#fff6e6', { n: 36 }), 0.45, 0.02, 0.55, a);
  put(box(0.5, 0.42, 0.42, '#d9a66b'), 0.1, 2.17, -1.46, a);
  put(box(0.12, 0.43, 0.43, '#f0d9a8', { r: 0.01 }), 0.1, 2.172, -1.46, a);
  let x = 2.2;
  for (const [w, h, c] of [[0.07, 0.24, '#ff5d5d'], [0.05, 0.2, '#ffd23f'], [0.08, 0.26, '#3d9be0'], [0.05, 0.22, '#57b36a']] as const) (put(box(w, h, 0.18, c, { r: 0.01 }), x, 0.75 + h / 2, -0.38, a), (x += w + 0.01));
  bake(g);

  // Lamps: one hangs in each room, and they light up with the evening.
  const bulb = new THREE.MeshStandardMaterial({ color: '#fff1c4', emissive: '#ffcf7a', emissiveIntensity: 0 });
  const hang = (px: number, floor: number, high: number, c: string, z = 0.2) => {
    const h = group(parent, px, floor + high, z);
    put(cyl(0.01, 0.01, 0.5, '#2b2d42', { n: 6 }), 0, 0.27, 0, h);
    put(cone(0.24, 0.22, c), 0, 0, 0, h);
    const q = put(ball(0.075, '#fff'), 0, -0.11, 0, h);
    q.material = bulb;
    q.castShadow = false;
    return h;
  };
  const lamps = [hang(-1.75, E, 1.72, '#e9566a', 0.55), hang(1.4, E, 1.72, '#ffd23f', 0.35), hang(1.5, O, 1.76, '#ffffff'), hang(0.45, D, 1.7, '#9a7be8', 0.5)];
  // The mobile over the cot turns by itself.
  const mobile = group(parent, -0.8, O + 1.62, -0.9);
  put(cyl(0.008, 0.008, 0.66, '#fff', { n: 6 }), 0, 0.33, 0, mobile);
  put(ring(0.26, 0.014, '#fff'), 0, 0, 0, mobile).rotation.x = Math.PI / 2;
  for (let i = 0; i < 4; i++) {
    const w = (i * Math.PI) / 2;
    put(cyl(0.005, 0.005, 0.2, '#fff', { n: 5 }), Math.cos(w) * 0.26, -0.1, Math.sin(w) * 0.26, mobile);
    put(i % 2 ? ball(0.065, '#ffd23f') : box(0.11, 0.11, 0.05, '#ff6f91', { r: 0.03 }), Math.cos(w) * 0.26, -0.24, Math.sin(w) * 0.26, mobile);
  }
  return {
    mobile,
    lamps,
    night(n: number) {
      bulb.emissiveIntensity = n * 1.5;
    },
  };
}
