// The cat. Nobody has to do anything for it: it wanders about, naps, and looks at what's going on.
import * as THREE from 'three';
import { ball, bake, box, cone, cyl, ease, group, hit, keep, put } from './kit.ts';
import type { RoomId } from '../lib/plan.ts';
import type { Stage } from './things.ts';

type Spot = { room: RoomId; at: [number, number, number]; pose: 'sit' | 'nap' };
/** In the measures of the room it's in. */
const SPOTS: Spot[] = [
  { room: 'living', at: [1.55, 0.46, -1.1], pose: 'nap' }, { room: 'living', at: [1.3, 0.04, 0.55], pose: 'sit' }, { room: 'kitchen', at: [-0.6, 0, 1.35], pose: 'sit' },
  { room: 'nursery', at: [-1.7, 0.02, 0.35], pose: 'sit' }, { room: 'office', at: [1.0, 0.04, 0.45], pose: 'nap' }, { room: 'office', at: [0.3, 0, 1.1], pose: 'sit' },
  { room: 'dressing', at: [0.75, 0, 0.7], pose: 'sit' }, { room: 'bedroom', at: [-1.25, 0.5, 0.05], pose: 'nap' }, { room: 'dressing', at: [0.5, 0.03, 0.1], pose: 'nap' },
  { room: 'bath', at: [0.62, 0.04, -0.35], pose: 'sit' }, { room: 'hobby', at: [-0.75, 0.5, 0.45], pose: 'nap' }, { room: 'hobby', at: [0.2, 0, 0.9], pose: 'sit' },
];

export function cat(s: Stage) {
  const root = group(s.home);
  root.scale.setScalar(1.25);
  const c = '#ff9f45', light = '#fff0dc';
  const body = group(root);
  const trunk = group(body);
  put(box(0.17, 0.2, 0.32, c, { r: 0.08 }), 0, 0.14, -0.02, trunk);
  put(box(0.12, 0.13, 0.06, light, { r: 0.03 }), 0, 0.13, 0.125, trunk);
  for (const z of [-0.1, 0]) put(box(0.175, 0.03, 0.04, '#e07d22', { r: 0.012 }), 0, 0.23, z, trunk);
  for (const [x, z] of [[-0.05, 0.1], [0.05, 0.1], [-0.055, -0.12], [0.055, -0.12]]) put(box(0.055, 0.09, 0.075, light, { r: 0.025 }), x, 0.045, z, trunk);
  bake(trunk);
  const head = group(body, 0, 0.3, 0.14);
  const skull = group(head);
  put(ball(0.115, c), 0, 0, 0, skull).scale.set(1.1, 0.95, 0.95);
  for (const q of [-1, 1]) {
    put(cone(0.045, 0.09, c, 4), q * 0.07, 0.105, 0, skull);
    put(ball(0.045, light), q * 0.028, -0.035, 0.085, skull).scale.z = 0.7;
  }
  put(ball(0.016, '#ff6f91'), 0, -0.012, 0.118, skull);
  bake(skull);
  const eyes = [-1, 1].map((q) => keep(put(ball(0.021, '#2b2d42'), q * 0.047, 0.022, 0.094, head)));
  const tail = group(body, 0, 0.16, -0.17);
  let link: THREE.Object3D = tail;
  const links = Array.from({ length: 5 }, (_, i) => {
    const g = group(link, 0, i ? 0.062 : 0, i ? -0.008 : 0);
    put(cyl(0.026 - i * 0.002, 0.028 - i * 0.002, 0.075, i === 4 ? light : c, { n: 8 }), 0, 0.03, 0, g);
    return (link = g);
  });
  const touch = hit(0.36, 0.5, 0.5, 0, 0.2, 0, body);

  const spots = () => SPOTS.filter((q) => s.rooms.has(q.room));
  const place = (q: Spot) => s.home.worldToLocal(s.rooms.list.get(q.room)!.inside.localToWorld(new THREE.Vector3(...q.at)));
  let spot = spots()[0];
  let wait = 9;
  let going = false;
  let sleep = 1;
  root.position.copy(place(spot));
  const face = (to: THREE.Vector3) => Math.atan2(to.x - root.position.x, to.z - root.position.z);

  async function go(next: Spot) {
    if (going) return;
    going = true;
    const near = next.room === spot.room;
    spot = next;
    const to = place(next);
    const from = root.position.clone();
    const a = root.rotation.y;
    const turn = Math.atan2(Math.sin(face(to) - a), Math.cos(face(to) - a));
    await s.motion.run(0.25, (t) => (root.rotation.y = a + turn * t));
    if (near) {
      const time = Math.max(0.5, from.distanceTo(to) / 1.1);
      await s.motion.run(time, (t) => {
        root.position.lerpVectors(from, to, t);
        body.position.y = Math.abs(Math.sin(t * time * 9)) * 0.035;
        body.rotation.z = Math.sin(t * time * 9) * 0.05;
      }, ease.line);
    } else {
      // From floor to floor it jumps out at the front and in again.
      await s.motion.run(0.75, (t) => {
        root.position.lerpVectors(from, to, t);
        root.position.z += Math.sin(Math.PI * t) * 1.5;
        root.position.y += Math.sin(Math.PI * t) * 0.7;
        body.rotation.x = Math.cos(Math.PI * t) * (to.y > from.y ? -0.7 : 0.7);
      }, ease.io);
    }
    body.rotation.set(0, 0, 0);
    const b = root.rotation.y;
    const home = (Math.random() - 0.5) * 1.1;
    await s.motion.run(0.3, (t) => (root.rotation.y = b + Math.atan2(Math.sin(home - b), Math.cos(home - b)) * t));
    going = false;
  }
  return {
    root,
    touch,
    async pet() {
      s.noise.play('meow');
      const at = root.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.6, 0.1));
      s.bits.burst({ at, n: 9, colours: ['#ff5d8f', '#ff9ec2'], speed: 1.3, pull: -0.8, life: 1.2, size: 0.8, spread: 0.6 });
      sleep = 0;
      wait = 2.5;
      await s.motion.hop(body, 0.25, 0.5);
    },
    /** The rooms are about to change places: out it goes, and sits down somewhere once they stand. */
    away(yes: boolean) {
      root.visible = !yes;
      if (yes || going) return;
      const all = spots();
      spot = all[Math.floor(Math.random() * all.length)];
      root.position.copy(place(spot));
    },
    /** Something is happening on that floor: have a look. */
    look(y: number) {
      if (going || Math.random() < 0.35) return;
      const near = spots().filter((q) => q !== spot && Math.abs(place(q).y - y) < 1.4);
      if (near.length) void go(near[Math.floor(Math.random() * near.length)]);
    },
    tick(t: number, dt: number) {
      if (!going && (wait -= dt) < 0) {
        wait = 9 + Math.random() * 16;
        const others = spots().filter((q) => q !== spot);
        void go(others[Math.floor(Math.random() * others.length)]);
      }
      const want = !going && spot.pose === 'nap' ? 1 : 0;
      sleep += (want - sleep) * Math.min(1, dt * 3);
      trunk.scale.y = 1 - sleep * 0.3 + Math.sin(t * 2) * 0.012;
      head.position.y = 0.3 - sleep * 0.14;
      head.position.z = 0.14 + sleep * 0.03;
      head.rotation.z = sleep * 0.25;
      head.rotation.y = (1 - sleep) * Math.sin(t * 0.55) * 0.45;
      const blink = sleep > 0.6 || t % 4.3 < 0.12;
      for (const e of eyes) e.scale.y = blink ? 0.15 : 1.15;
      links.forEach((l, i) => ((l.rotation.z = Math.sin(t * 1.7 - i * 0.6) * 0.24 * (1 - sleep * 0.7)), (l.rotation.x = i ? 0.1 + sleep * 0.42 : -0.9 - sleep * 0.4)));
    },
  };
}
