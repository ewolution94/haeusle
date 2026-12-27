// The furniture that only stands there. What a duty is about lives in things.ts.
import * as THREE from 'three';
import { ball, bake, box, cone, cyl, group, put, ring } from './kit.ts';
import { FLOORS } from './shell.ts';

const [E, O, D] = FLOORS;

export function rooms(parent: THREE.Object3D) {
  const g = group(parent);

  // Kitchen: a run of units along the back, with room for the dishwasher (x -2.32) and the washing machine
  // (x -1.5). They stand on the left: seen from the end wall's side, the wall in the middle hides the right.
  const k = group(g, 0, E, 0);
  put(box(0.68, 1.9, 0.66, '#ff6f61', { r: 0.08 }), -0.41, 0.95, -1.42, k); // the fridge
  for (const y of [1.35, 0.6]) put(box(0.03, 0.36, 0.05, '#fff'), -0.67, y, -1.07, k);
  put(box(0.64, 0.015, 0.02, '#d9534a'), -0.41, 0.95, -1.085, k);
  put(box(0.32, 0.8, 0.6, '#2f7f8f'), -0.95, 0.42, -1.45, k);
  put(box(0.2, 0.05, 0.03, '#fff', { r: 0.01 }), -0.95, 0.68, -1.14, k);
  put(box(2.0, 0.08, 0.68, '#fff8ea'), -1.78, 0.89, -1.44, k);
  put(box(0.46, 0.06, 0.34, '#a9c4cc'), -1.12, 0.92, -1.44, k);
  put(cyl(0.02, 0.02, 0.26, '#dfe8ec'), -1.12, 1.05, -1.66, k);
  // A table with two stools, well in front: the machines behind it want to be seen.
  put(cyl(0.42, 0.42, 0.07, '#ffb347', { n: 32 }), -2.3, 0.66, 1.0, k);
  put(cyl(0.06, 0.2, 0.64, '#fff8ea'), -2.3, 0.32, 1.0, k);
  for (const [x, z] of [[-1.72, 1.35], [-1.78, 0.68]]) (put(cyl(0.17, 0.17, 0.08, '#e9566a'), x, 0.38, z, k), put(cyl(0.04, 0.12, 0.36, '#fff8ea'), x, 0.18, z, k));
  put(cyl(0.17, 0.1, 0.1, '#fff'), -2.3, 0.74, 1.0, k);
  for (const [x, z, c] of [[-2.35, 0.97, '#ff5a4f'], [-2.24, 1.01, '#ffd23f'], [-2.31, 1.07, '#7ac74f']] as const) put(ball(0.075, c), x, 0.81, z, k);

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

  // The nappy corner: a cot, a chest with a changing mat, the moon on the wall.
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

  // Office: a desk under the window, a screen, a shelf of folders.
  const a = group(g, 0, O, 0);
  put(box(1.5, 0.06, 0.62, '#fff'), 1.5, 0.74, -1.3, a);
  for (const x of [0.82, 2.18]) put(box(0.05, 0.72, 0.56, '#e9566a'), x, 0.37, -1.3, a);
  put(box(0.72, 0.44, 0.04, '#2b2d42'), 1.45, 1.12, -1.42, a);
  put(box(0.65, 0.37, 0.045, '#66d9c5'), 1.45, 1.12, -1.415, a);
  put(box(0.1, 0.16, 0.08, '#2b2d42'), 1.45, 0.84, -1.44, a);
  put(box(0.46, 0.025, 0.16, '#dfe8ec', { r: 0.01 }), 1.42, 0.785, -1.12, a);
  put(cyl(0.05, 0.045, 0.11, '#ffd23f'), 1.98, 0.83, -1.18, a);
  put(cyl(0.22, 0.22, 0.09, '#3d9be0'), 1.5, 0.46, -0.45, a);
  put(box(0.42, 0.42, 0.08, '#3d9be0', { r: 0.035 }), 1.55, 0.8, -0.24, a).rotation.y = 0.15;
  put(cyl(0.035, 0.035, 0.4, '#2b2d42'), 1.5, 0.24, -0.45, a);
  put(cyl(0.05, 0.24, 0.07, '#2b2d42', { n: 5 }), 1.5, 0.05, -0.45, a);
  put(cyl(0.7, 0.7, 0.025, '#ffd966', { n: 36 }), 1.15, 0.02, 0.45, a);
  put(box(0.42, 1.75, 0.4, '#fff8ea'), 2.55, 0.88, -1.56, a);
  for (const [k, y] of [0.3, 0.86, 1.42].entries()) {
    put(box(0.35, 0.46, 0.03, '#d9b37c', { r: 0.01 }), 2.55, y, -1.355, a);
    ['#ff5d5d', '#ffd23f', '#3d9be0', '#57b36a'].forEach((c, i) => put(box(0.065, 0.3 + ((i + k) % 3) * 0.04, 0.04, c, { r: 0.01 }), 2.43 + i * 0.08, y - 0.05, -1.34, a));
  }

  // Bedroom: the bed is a thing; beside it a small table with a lamp.
  const d = group(g, 0, D, 0);
  put(box(0.4, 0.46, 0.4, '#fff'), -2.5, 0.23, -1.25, d);
  put(cyl(0.03, 0.09, 0.22, '#c98f57'), -2.5, 0.57, -1.25, d);
  put(cyl(0.09, 0.16, 0.2, '#ffd966'), -2.5, 0.76, -1.25, d);
  put(cyl(0.62, 0.62, 0.025, '#fff6e6', { n: 36 }), -1.15, 0.02, 0.95, d);

  // Dressing room: the wardrobe, a rail with clothes, a mirror, a stool.
  put(box(0.95, 1.95, 0.55, '#ffffff'), 0.58, 0.98, -1.48, d);
  for (const q of [-0.23, 0.23]) (put(box(0.43, 1.8, 0.03, '#ffe3cf', { r: 0.02 }), 0.58 + q, 1.0, -1.2, d), put(ball(0.03, '#c98f57'), 0.58 + Math.sign(q) * 0.06, 1.0, -1.17, d));
  put(box(0.5, 0.34, 0.42, '#d9a66b'), 0.58, 2.12, -1.46, d);
  for (const x of [1.25, 2.35]) (put(cyl(0.025, 0.025, 1.5, '#2b2d42', { n: 10 }), x, 0.75, -1.05, d), put(box(0.05, 0.05, 0.5, '#2b2d42', { r: 0.02 }), x, 0.03, -1.05, d));
  put(cyl(0.02, 0.02, 1.16, '#2b2d42', { n: 8 }), 1.8, 1.49, -1.05, d).rotation.z = Math.PI / 2;
  ['#3d9be0', '#ffd23f', '#ffffff', '#e9566a', '#57c78a', '#9a7be8'].forEach((c, i) => {
    const x = 1.38 + i * 0.165;
    put(box(0.09, 0.62 + (i % 3) * 0.13, 0.4, c, { r: 0.035 }), x, 1.12 - (i % 3) * 0.065, -1.05, d);
    put(ring(0.035, 0.007, '#2b2d42'), x, 1.48, -1.05, d).rotation.y = Math.PI / 2;
  });
  for (const [x, c] of [[1.5, '#e9566a'], [1.66, '#e9566a'], [1.95, '#2b2d42'], [2.11, '#2b2d42']] as const) put(box(0.11, 0.09, 0.26, c, { r: 0.04 }), x, 0.05, -1.0, d);
  put(cyl(0.26, 0.26, 0.3, '#9a7be8', { n: 28 }), 0.62, 0.16, 0.0, d);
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
  const lamps = [hang(-1.0, E, 1.76, '#e9566a', 0.7), hang(1.4, E, 1.72, '#ffd23f', 0.35), hang(1.5, O, 1.76, '#ffffff'), hang(-1.0, D, 1.74, '#9a7be8', 0.5), hang(1.35, D, 1.74, '#ffffff', 0.3)];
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
