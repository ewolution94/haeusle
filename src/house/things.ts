// The things a duty is about. Each shows how it stands (a bin fills, leaves droop, the panes fog up)
// and has a little scene for getting it done.
import * as THREE from 'three';
import type { PropId } from '../lib/duties.ts';
import type { Season } from './sky.ts';
import type { Noise } from './noise.ts';
import { ball, Bits, box, clamp, cone, cyl, ease, group, hit, keep, mix, Motion, own, paint, put, ring } from './kit.ts';
import type { RoomId } from '../lib/plan.ts';
import { BACK, type Form } from './form.ts';
import type { Room, Rooms } from './rooms.ts';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

type Spray = Pick<Bits, 'burst'>;
/** Where a scene plays. In a room's own stage `home` is that room, and everything is measured from there. */
export type Stage = { home: THREE.Object3D; street: THREE.Object3D; bins: THREE.Object3D; motion: Motion; bits: Spray; foam: Spray; noise: Noise; season: () => Season; form: Form; rooms: Rooms };
/** The same stage, in one of the rooms, wherever that stands by then. */
export function inRoom(s: Stage, id: RoomId): Stage {
  const home = s.rooms.list.get(id)!.inside;
  const from = (q: Spray): Spray => ({ burst: (b) => q.burst({ ...b, at: home.localToWorld(b.at.clone()) }) });
  return { ...s, home, bits: from(s.bits), foam: from(s.foam) };
}
export type Look = { level: number; due: boolean; running: boolean };
export interface Thing {
  id: PropId;
  /** What its places are measured from: its room. Without one it isn't in the house at the moment, or stands outside. */
  home?: THREE.Object3D;
  /** Where its bubble hangs. */
  anchor: THREE.Vector3;
  /** What the camera looks at, and from how near (1 = the whole house). */
  focus: THREE.Vector3;
  near: number;
  hits: THREE.Object3D[];
  root: THREE.Object3D;
  set(look: Look): void;
  play(): Promise<unknown>;
  /** The clock has run out and somebody has been there: windows shut, the machine is emptied. */
  stop?(): Promise<unknown>;
  tick?(t: number, dt: number): void;
}

const sparkle = (s: Stage, at: THREE.Vector3, n = 14) => s.bits.burst({ at, n, colours: ['#fff6c2', '#ffd23f', '#ffffff', '#7be0d2'], speed: 2.4, up: 1, spread: 1, pull: 3, life: 0.9, size: 0.7 } as never);
/** Runs its scene once at a time; what the state says meanwhile waits for the end. */
function scene(update: (l: Look) => void) {
  let last: Look = { level: 0, due: false, running: false };
  let playing = 0;
  return {
    get last() {
      return last;
    },
    get playing() {
      return playing > 0;
    },
    set(l: Look) {
      last = l;
      if (!playing) update(l);
    },
    async play(run: () => Promise<unknown>) {
      if (playing) return;
      playing++;
      try {
        await run();
      } finally {
        playing--;
        update(last);
      }
    },
  };
}

// ── Windows ─────────────────────────────────────────────────────────────────────────────────────────
function mist() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const f = g.createLinearGradient(0, 0, 0, 128);
  f.addColorStop(0, 'rgba(255,255,255,.55)');
  f.addColorStop(1, 'rgba(255,255,255,1)');
  g.fillStyle = f;
  g.fillRect(0, 0, 128, 128);
  g.globalCompositeOperation = 'destination-out';
  // Drops have run down, and somebody drew a heart.
  g.strokeStyle = 'rgba(0,0,0,.6)';
  g.lineCap = 'round';
  for (const [x, a, b] of [[18, 40, 96], [44, 70, 118], [101, 30, 80], [116, 74, 122]]) {
    g.lineWidth = 3;
    g.beginPath(), g.moveTo(x, a), g.lineTo(x + 1, b), g.stroke();
    g.beginPath(), g.arc(x + 1, b, 3.4, 0, 7), g.fill();
  }
  g.lineWidth = 6;
  g.beginPath(), g.moveTo(72, 74), g.bezierCurveTo(48, 56, 56, 36, 72, 48), g.bezierCurveTo(88, 36, 96, 56, 72, 74), g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function windows(s: Stage): Thing {
  const root = group(s.home);
  const fog = new THREE.MeshBasicMaterial({ map: mist(), transparent: true, opacity: 0, depthWrite: false });
  const glass = paint('#d8f1ff', { alpha: 0.16, rough: 0.1 });
  const sashes: { g: THREE.Object3D; turn: number }[] = [];
  const curtains: { m: THREE.Mesh; room: Room; x: number; side: number; rest: Float32Array }[] = [];
  const mouths: { room: Room; at: THREE.Vector3; dir: [number, number, number] }[] = [];
  const hits: THREE.Object3D[] = [];
  const fogged: THREE.Object3D[] = [];
  const sash = (w: number, h: number, parent: THREE.Object3D, cx: number, cy: number) => {
    for (const [a, b, c, d] of [[w, 0.055, 0, h / 2 - 0.027], [w, 0.055, 0, -h / 2 + 0.027], [0.055, h, w / 2 - 0.027, 0], [0.055, h, -w / 2 + 0.027, 0]]) {
      put(box(a, b, 0.05, '#ffffff', { r: 0.012 }), cx + c, cy + d, 0, parent);
    }
    const p = put(new THREE.Mesh(new THREE.PlaneGeometry(w - 0.09, h - 0.09), glass), cx, cy, 0, parent);
    const f = put(new THREE.Mesh(new THREE.PlaneGeometry(w - 0.09, h - 0.09), fog), cx, cy, 0.012, parent);
    p.renderOrder = 1;
    f.renderOrder = 2;
    fogged.push(f);
  };
  const cloth = ['#ff8a5c', '#ffd23f', '#ff9eb5', '#ffffff'];
  [...s.rooms.list.values()].forEach((room, i) => {
    const { x, y, w, h } = room.window;
    const root = group(room.inside);
    const g = group(root, x + w / 2, y + h / 2, BACK);
    for (const [a, b, c, d] of [[w + 0.12, 0.07, 0, h / 2 + 0.02], [w + 0.2, 0.07, 0, -h / 2 - 0.02], [0.07, h, w / 2 + 0.02, 0], [0.07, h, -w / 2 - 0.02, 0]]) put(box(a, b, 0.14, '#ffffff', { r: 0.015 }), x + w / 2 + c, y + h / 2 + d, BACK, root);
    for (const side of [-1, 1]) {
      const p = group(g, (side * w) / 2, 0, 0.02);
      sash(w / 2, h, p, (-side * w) / 4, 0);
      sashes.push({ g: p, turn: side * 1.75 });
      const geo = new THREE.PlaneGeometry(0.34, h + 0.3, 6, 8);
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: cloth[i % 4], side: THREE.DoubleSide, roughness: 0.9 }));
      m.castShadow = m.receiveShadow = true;
      put(m, side * (w / 2 + 0.06), 0.02, 0.13, g);
      curtains.push({ m, room, x: m.position.x, side, rest: Float32Array.from(geo.attributes.position.array) });
    }
    const rod = put(cyl(0.018, 0.018, w + 0.6, '#c98f57', { n: 8 }), x + w / 2, y + h + 0.18, BACK + 0.13, root);
    rod.rotation.z = Math.PI / 2;
    mouths.push({ room, at: V(x + w / 2, y + h / 2, BACK + 0.1), dir: [0, 0.05, 1] });
    hits.push(hit(w + 0.3, h + 0.3, 0.3, 0, 0, 0.1, g));
  });
  let open = 0;
  let wind = 0;
  const show = (v: number) => {
    open = v;
    for (const q of sashes) q.g.rotation.y = q.turn * v;
  };
  const swing = async (to: number) => {
    const from = open;
    s.noise.play(to ? 'whoosh' : 'shut');
    await s.motion.run(to ? 0.9 : 0.55, (t) => show(mix(from, to, t)), to ? ease.back : ease.in);
    if (!to) sparkle(s, V(0, s.form.floors[0] + 1.4, 0.6), 22);
  };
  const drift = () => {
    const here = mouths.filter((q) => q.room.g.visible);
    const m = here[Math.floor(Math.random() * here.length)];
    const colours = { winter: ['#ffffff', '#e6f4ff'], spring: ['#ffb7d2', '#ffffff'], summer: ['#fff3a8', '#b6e88a'], autumn: ['#f08a2c', '#e2562f', '#ffd23f'] }[s.season()];
    s.bits.burst({ at: m.room.inside.localToWorld(m.at.clone()), n: 2, colours, dir: m.dir, speed: 2.1, spread: 0.28, pull: 0.5, drag: 0.7, life: 1.9, size: s.season() === 'winter' ? 0.5 : 0.8, box: [0.35, 0.3, 0] });
  };
  let next = 0;
  const act = scene((l) => {
    fog.opacity = l.running ? 0 : clamp(l.level) ** 1.5 * 0.94;
    if (l.running && open < 0.5) show(1);
    if (!l.running && open > 0.5) show(0);
  });
  return {
    id: 'windows', root, hits, near: 0.92,
    // Its bubble hangs at the living room's window, or at the first one there is.
    get home() {
      return s.home;
    },
    get anchor() {
      const { g, window: q } = s.rooms.list.get(s.rooms.has('living') ? 'living' : s.rooms.order[0])!;
      return V(g.position.x, g.position.y + q.y + 0.65, BACK + 0.2);
    },
    focus: s.form.mid.clone(),
    set: act.set,
    play: () => act.play(async () => {
      const f = fog.opacity;
      void s.motion.run(1.1, (t) => (fog.opacity = f * (1 - t)), ease.out, 0.25);
      await swing(1);
      if (!act.last.running) {
        await s.motion.wait(3.2);
        await swing(0);
      }
    }),
    stop: () => act.play(async () => void (open > 0.5 && (await swing(0)))),
    tick(t, dt) {
      for (const f of fogged) f.visible = fog.opacity > 0.01;
      wind += ((open > 0.5 ? 1 : 0) - wind) * Math.min(1, dt * 2.5);
      if (open > 0.5 && (next -= dt) < 0) (drift(), (next = 0.09));
      if (wind < 0.004 && !act.playing) return;
      for (const [n, c] of curtains.entries()) {
        if (!c.room.g.visible) continue;
        const p = c.m.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < p.count; i++) {
          const x = c.rest[i * 3];
          const y = c.rest[i * 3 + 1];
          const low = 0.5 - y / 1.5;
          const wave = Math.sin(t * 5.2 + n * 1.3 - low * 3.4 + x * 5);
          p.setXYZ(i, x + c.side * wind * low * 0.12 * wave, y + wind * low * low * 0.2, wind * low * (0.42 + 0.17 * wave) + Math.sin(x * 34) * 0.018);
        }
        p.needsUpdate = true;
        c.m.geometry.computeVertexNormals();
      }
    },
  };
}

// ── The nappy bin ───────────────────────────────────────────────────────────────────────────────────
function diapers(s: Stage): Thing {
  const x = -1.95, z = 0.95;
  const root = group(s.home, x, 0, z);
  const body = group(root);
  const can = keep(put(cyl(0.27, 0.22, 0.66, '#ff7fa3', { n: 28 }), 0, 0.33, 0, body));
  put(ring(0.27, 0.025, '#fff'), 0, 0.64, 0, body).rotation.x = Math.PI / 2;
  // Its face tells how it's doing.
  const eyes = [-0.08, 0.08].map((q) => keep(put(ball(0.032, '#2b2d42'), q, 0.42, 0.235, body)));
  const mouth = keep(put(ring(0.05, 0.012, '#2b2d42', { arc: Math.PI }), 0, 0.33, 0.25, body));
  const lid = group(body, 0, 0.67, -0.25);
  put(cyl(0.29, 0.29, 0.07, '#ffd1dc', { n: 28 }), 0, 0.03, 0.25, lid);
  put(ball(0.05, '#fff'), 0, 0.1, 0.25, lid);
  const bulge = group(body, 0, 0.62, 0);
  for (const [a, b, c, r] of [[-0.08, 0, 0.06, 0.13], [0.1, 0.01, 0, 0.12], [0, 0.06, -0.06, 0.13]]) put(ball(r, '#ffffff'), a, b, c, bulge);

  const stink = [0, 1, 2].map((i) => {
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 8 }, (_, k) => V(Math.sin(k * 1.35 + i) * 0.065, k * 0.105, 0)));
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.022, 6), new THREE.MeshBasicMaterial({ color: '#9bd13f', transparent: true, opacity: 0, depthWrite: false }));
    return put(m, (i - 1) * 0.19, 0.85, 0.05, root);
  });
  const flies = [0, 1, 2].map(() => {
    const f = group(root);
    put(ball(0.03, '#2b2d42'), 0, 0, 0, f);
    for (const q of [-1, 1]) (put(ball(0.024, '#ffffff', { alpha: 0.75 }), q * 0.03, 0.025, 0, f).scale.y = 0.5);
    f.visible = false;
    return f;
  });
  const bag = group(s.street);
  put(ball(0.2, '#ffffff'), 0, 0, 0, bag).scale.y = 0.9;
  put(cone(0.07, 0.12, '#dfe9f2', 8), 0, 0.2, 0, bag);
  bag.visible = false;

  let bad = 0;
  const act = scene((l) => {
    bulge.position.y = 0.42 + l.level * 0.25;
    bulge.visible = l.level > 0.12;
    lid.rotation.x = -Math.max(0, l.level - 0.55) * 0.75;
    can.scale.set(1 + l.level * 0.07, 1, 1 + l.level * 0.07);
    bad = l.due ? 1 : 0;
    mouth.rotation.z = l.level > 0.75 ? 0 : Math.PI;
    mouth.position.y = l.level > 0.75 ? 0.3 : 0.35;
    for (const e of eyes) e.scale.y = l.due ? 0.35 : 1;
  });
  return {
    id: 'diapers', root, anchor: V(x, 0.85, z), focus: V(x + 0.75, 0.9, 0), near: 0.42,
    hits: [hit(0.75, 1.1, 0.7, 0, 0.5, 0, root)],
    set: act.set,
    play: () => act.play(async () => {
      bad = 0;
      s.noise.play('pop');
      await s.motion.run(0.28, (t) => (body.scale.set(1 + 0.16 * Math.sin(Math.PI * t), 1 - 0.22 * Math.sin(Math.PI * t), 1 + 0.16 * Math.sin(Math.PI * t))), ease.line);
      const from = lid.rotation.x;
      void s.motion.run(0.22, (t) => (lid.rotation.x = mix(from, -2.1, t)), ease.out);
      bulge.visible = false;
      bag.visible = true;
      bag.scale.setScalar(1);
      bag.position.copy(s.home.localToWorld(V(x, 0.6, z)));
      await s.motion.throw(bag, s.home.localToWorld(V(x, 1.55, z + 0.5)), 0.15, 0.42, 0, 0);
      s.noise.play('whoosh');
      await s.motion.throw(bag, V(-2.35, 0.9, 3.55), 1.5, 0.85, 0.12, 2);
      s.noise.play('thud');
      s.bits.burst({ at: s.home.worldToLocal(V(-2.35, 1.1, 3.6)), n: 12, colours: ['#fff', '#d7dee6'], speed: 1.6, life: 0.6, size: 0.7 });
      bag.visible = false;
      void s.motion.run(0.35, (t) => (lid.rotation.x = mix(-2.1, 0, t)), ease.bounce);
      act.set({ ...act.last, level: 0, due: false });
      await s.motion.hop(body, 0.22);
      sparkle(s, V(x, 0.8, z + 0.2));
    }),
    tick(t, dt) {
      for (const [i, w] of stink.entries()) {
        const m = w.material as THREE.MeshBasicMaterial;
        m.opacity += (bad * (0.62 + 0.3 * Math.sin(t * 2.1 + i * 2)) - m.opacity) * Math.min(1, dt * 4);
        w.visible = m.opacity > 0.02;
        w.position.y = 0.8 + ((t * 0.16 + i * 0.33) % 1) * 0.16;
        w.scale.x = Math.sin(t * 2.6 + i) > 0 ? 1 : 0.86;
        w.rotation.y = Math.sin(t * 1.4 + i) * 0.6;
      }
      for (const [i, f] of flies.entries()) {
        f.visible = bad > 0;
        if (bad) f.position.set(Math.cos(t * 3.1 + i * 2.1) * 0.42, 0.95 + Math.sin(t * 4.3 + i * 1.7) * 0.2, Math.sin(t * 3.1 + i * 2.1) * 0.34 + 0.1);
      }
    },
  };
}

// ── Dishwasher ──────────────────────────────────────────────────────────────────────────────────────
function dishwasher(s: Stage): Thing {
  const x = -2.32, z = -1.42;
  const root = group(s.home, x, 0, z);
  put(box(0.86, 0.8, 0.58, '#c5d3da'), 0, 0.42, -0.02, root);
  put(box(0.74, 0.62, 0.06, '#3d4a5c', { r: 0.01 }), 0, 0.42, 0.265, root);
  const door = group(root, 0, 0.07, 0.3);
  put(box(0.84, 0.74, 0.06, '#ffffff'), 0, 0.37, 0, door);
  put(box(0.6, 0.05, 0.05, '#9fb2bd'), 0, 0.62, 0.05, door);
  const led = put(ball(0.03, '#7be07b'), 0.33, 0.7, 0.03, door);
  own(led);
  const rack = group(root, 0, 0.22, 0.02);
  for (let i = 0; i < 5; i++) put(box(0.015, 0.12, 0.44, '#8fa3b0', { r: 0.005 }), -0.3 + i * 0.15, 0, 0, rack);
  put(box(0.68, 0.02, 0.44, '#8fa3b0', { r: 0.005 }), 0, -0.05, 0, rack);
  // The board on the wall where the plates belong.
  const shelf = group(s.home, x + 0.08, 1.4, -1.62);
  put(box(1.1, 0.05, 0.3, '#c98f57'), 0.05, 0, 0, shelf);
  const plates = ['#ff8a5c', '#ffd23f', '#7be0d2', '#ff9eb5', '#ffffff', '#8fc7ff'].map((c, i) => {
    const p = group(s.home);
    if (i < 4) {
      const d = put(cyl(0.18, 0.12, 0.035, c, { n: 28 }), 0, 0, 0, p);
      d.rotation.x = Math.PI / 2;
      const in_ = put(cyl(0.11, 0.11, 0.04, '#ffffff', { n: 24 }), 0, 0, 0.003, p);
      in_.rotation.x = Math.PI / 2;
    } else {
      put(cyl(0.085, 0.07, 0.15, c), 0, -0.1, 0, p);
      put(ring(0.05, 0.014, c), 0.095, -0.1, 0, p);
    }
    const home = V(x - 0.34 + i * 0.19, 1.4 + 0.2, -1.6 + (i > 3 ? 0.06 : 0));
    const inside = V(x - 0.28 + i * 0.11, 0.36, z + 0.05);
    p.position.copy(home);
    return { p, home, inside };
  });
  let ready = false;
  const lay = (n: number, out = 0) => plates.forEach(({ p, home, inside }, i) => {
    const used = i >= plates.length - n;
    p.position.copy(used ? inside : home);
    if (used) p.position.z += out;
    p.rotation.set(0, used ? Math.PI / 2 - 0.3 : 0, 0);
    p.scale.setScalar(used ? 0.8 : 1);
  });
  const act = scene((l) => {
    ready = l.due;
    lay(Math.round(l.level * plates.length));
    door.rotation.x = l.due ? 0.28 : 0;
    rack.position.z = 0.02;
  });
  let puff = 0;
  return {
    id: 'dishwasher', root, anchor: V(x, 0.95, z + 0.55), focus: V(x + 0.35, 1.05, -0.8), near: 0.4,
    hits: [hit(0.95, 0.95, 0.8, 0, 0.45, 0.2, root), hit(1.4, 0.55, 0.4, 0.05, 0.2, 0, shelf)],
    set: act.set,
    play: () => act.play(async () => {
      ready = false;
      lay(plates.length);
      const from = door.rotation.x;
      s.noise.play('clack');
      await s.motion.run(0.4, (t) => (door.rotation.x = mix(from, Math.PI / 2, t)), ease.bounce);
      s.foam.burst({ at: V(x, 0.6, z + 0.5), n: 14, colours: ['#ffffff'], speed: 0.9, pull: -1, life: 1.1, size: 1.1, spread: 0.7, grow: true });
      await s.motion.run(0.35, (t) => ((rack.position.z = 0.02 + t * 0.42), lay(plates.length, t * 0.42)), ease.out);
      await Promise.all(plates.map(async ({ p, home }, i) => {
        await s.motion.wait(i * 0.17);
        const r = p.rotation.y;
        void s.motion.run(0.62, (t) => ((p.rotation.y = mix(r, Math.PI * 2, t)), p.scale.setScalar(mix(0.8, 1, t))), ease.line);
        await s.motion.throw(p, home, 0.42, 0.62, 0, 0);
        s.noise.play('clink', i);
        p.rotation.y = 0;
      }));
      await s.motion.run(0.25, (t) => (rack.position.z = 0.44 - t * 0.42), ease.in);
      await s.motion.run(0.3, (t) => (door.rotation.x = (Math.PI / 2) * (1 - t)), ease.in);
      s.noise.play('thud');
      sparkle(s, V(x, 1.7, z + 0.2));
      act.set({ ...act.last, level: 0, due: false });
    }),
    tick(t, dt) {
      const m = led.material as THREE.MeshStandardMaterial;
      m.emissive.set('#5dff7a');
      m.emissiveIntensity = ready ? 0.7 + Math.sin(t * 5) * 0.7 : 0;
      if (ready && (puff -= dt) < 0) {
        puff = 0.5;
        s.foam.burst({ at: V(x, 0.86, z + 0.42), n: 2, colours: ['#ffffff'], speed: 0.5, pull: -0.7, life: 1.3, size: 0.8, spread: 0.3, grow: true, box: [0.3, 0, 0] });
      }
    },
  };
}

// ── Laundry ─────────────────────────────────────────────────────────────────────────────────────────
function laundry(s: Stage): Thing {
  // In the kitchen under the worktop, or in the bathroom.
  const kitchen = s.rooms.list.get('kitchen')!.inside === s.home;
  const x = kitchen ? -1.5 : -0.98, z = -1.42;
  const by = kitchen ? -0.85 : 0.05, mid = kitchen ? -1.4 : 0;
  const root = group(s.home, x, 0, z);
  root.scale.setScalar(0.88); // it stands under the worktop
  const machine = group(root);
  put(box(0.82, 0.94, 0.66, '#ffffff', { r: 0.06 }), 0, 0.48, 0, machine);
  put(box(0.74, 0.13, 0.03, '#dfe9f2'), 0, 0.85, 0.33, machine);
  const knob = put(cyl(0.045, 0.045, 0.04, '#ff6f61'), 0.24, 0.85, 0.36, machine);
  knob.rotation.x = Math.PI / 2;
  put(ring(0.26, 0.045, '#9fb2bd'), 0, 0.42, 0.34, machine);
  const drum = group(machine, 0, 0.42, 0.325);
  put(cyl(0.25, 0.25, 0.02, '#33507e', { n: 28 }), 0, 0, 0, drum).rotation.x = Math.PI / 2;
  const inside = group(drum);
  const cloth = ['#ff5d5d', '#ffd23f', '#3d9be0', '#57c78a', '#ff9eb5', '#ffffff', '#9a7be8'];
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    put(ball(0.09, cloth[i]), Math.cos(a) * 0.13, Math.sin(a) * 0.13, 0.012, inside).scale.z = 0.3;
  }
  const basket = group(s.home, by, 0, 0.2);
  put(cyl(0.36, 0.28, 0.36, '#e0a567', { n: 24 }), 0, 0.18, 0, basket);
  put(ring(0.36, 0.03, '#c98f57'), 0, 0.36, 0, basket).rotation.x = Math.PI / 2;
  const spots: [number, number, number][] = [[-0.1, 0.42, 0.05], [0.13, 0.42, 0.05], [0, 0.44, -0.14], [0.02, 0.58, 0.02], [0.46, 0.09, 0.26], [-0.44, 0.09, 0.3], [0.06, 0.7, -0.04]];
  const lumps = cloth.map((c, i) => {
    const g = group(s.home);
    const b = put(ball(0.17, c), 0, 0, 0, g);
    b.scale.set(1.15, 0.62, 1);
    if (i % 3 === 0) for (const q of [-1, 1]) put(ball(0.075, c), q * 0.17, 0.02, 0.05, g).scale.y = 0.6;
    const home = V(basket.position.x + spots[i][0], spots[i][1], basket.position.z + spots[i][2]);
    return { g, home };
  });
  // The line across the kitchen, up under the ceiling, where it hangs afterwards.
  const line = group(s.home, mid, 2.12, -0.75);
  line.scale.setScalar(0.82);
  put(cyl(0.008, 0.008, 3.25, '#ffffff', { n: 6 }), 0, 0, 0, line).rotation.z = Math.PI / 2;
  const shirts = ['#ff5d5d', '#ffd23f', '#3d9be0', '#57c78a'].map((c, i) => {
    const g = group(line, -0.9 + i * 0.6, -0.02, 0);
    put(box(0.26, 0.34, 0.04, c, { r: 0.03 }), 0, -0.2, 0, g);
    for (const q of [-1, 1]) (put(box(0.16, 0.11, 0.04, c, { r: 0.03 }), q * 0.17, -0.09, 0, g).rotation.z = q * -0.35), put(box(0.025, 0.07, 0.06, '#c98f57', { r: 0.008 }), q * 0.09, 0, 0, g);
    g.visible = false;
    return g;
  });
  let spin = 0;
  const act = scene((l) => {
    spin = l.running ? 1 : 0;
    inside.visible = l.running;
    lumps.forEach(({ g, home }, i) => {
      g.visible = !l.running && i < Math.round(l.level * lumps.length);
      g.position.copy(home);
      g.rotation.set(0, i * 1.3, 0);
      g.scale.setScalar(1);
    });
    shirts.forEach((q) => (q.visible = !l.running && l.level < 0.3));
  });
  const hang = async () => {
    spin = 0;
    inside.visible = false;
    for (const [i, q] of shirts.entries()) {
      q.visible = true;
      s.noise.play('pop', i);
      void s.motion.run(0.4, (t) => q.scale.setScalar(Math.max(0.01, t)), ease.back);
      await s.motion.wait(0.14);
    }
    await s.motion.wait(0.3);
    sparkle(s, V(mid, 1.9, -0.5), 18);
  };
  return {
    id: 'laundry', root, anchor: V(by, 0.95, 0.3), focus: V((x + by) / 2, 1.05, -0.4), near: 0.44,
    hits: [hit(0.95, 1.1, 0.8, 0, 0.5, 0, root), hit(1.1, 0.95, 0.9, 0, 0.4, 0, basket)],
    set: act.set,
    play: () => act.play(async () => {
      for (const [i, { g, home }] of lumps.entries()) (g.position.copy(home), (g.visible = true), g.scale.setScalar(1), void i);
      shirts.forEach((q) => (q.visible = false));
      const mouth = V(x, 0.42, z + 0.4);
      await Promise.all(lumps.map(async ({ g }, i) => {
        const k = lumps.length - 1 - i;
        await s.motion.wait(k * 0.12);
        s.noise.play('pop', k);
        void s.motion.run(0.55, (t) => g.scale.setScalar(1 - t * 0.55), ease.in);
        await s.motion.throw(g, mouth, 0.75, 0.55, 0, 1);
        g.visible = false;
      }));
      inside.visible = true;
      spin = 1;
      s.noise.play('rumble');
      if (act.last.running) return s.motion.wait(1.6);
      s.foam.burst({ at: V(x, 1, z + 0.3), n: 20, colours: ['#ffffff', '#dff5ff'], speed: 1.1, pull: -0.5, life: 1.8, size: 0.8, spread: 1 });
      await s.motion.wait(2.4);
      await hang();
      act.set({ ...act.last, level: 0, due: false });
    }),
    stop: () => act.play(hang),
    tick(t, dt) {
      if (!spin) {
        machine.rotation.z = machine.position.y = 0;
        return;
      }
      inside.rotation.z -= dt * 9;
      machine.rotation.z = Math.sin(t * 46) * 0.012;
      machine.position.y = Math.abs(Math.sin(t * 31)) * 0.014;
      if (Math.random() < dt * 2.4) s.foam.burst({ at: V(x + 0.2, 1, z + 0.3), n: 1, colours: ['#ffffff'], speed: 0.6, pull: -0.5, life: 2, size: 0.7, spread: 0.5 });
    },
  };
}

// ── The bins, and the lorry that comes for them ─────────────────────────────────────────────────────
const BIN: Record<string, { x: number; body: string; lid: string }> = {
  'bin-black': { x: -2.0, body: '#565d6e', lid: '#3b4050' },
  'bin-blue': { x: -1.49, body: '#565d6e', lid: '#2f86d8' },
  'bin-yellow': { x: -0.98, body: '#565d6e', lid: '#ffc928' },
  'bin-brown': { x: -0.47, body: '#565d6e', lid: '#9a6237' },
};
type Lorry = { g: THREE.Group; fork: THREE.Group; wheels: THREE.Object3D[]; lamp: THREE.Mesh };
const lorries = new WeakMap<THREE.Object3D, Lorry>();
function truck(parent: THREE.Object3D) {
  const there = lorries.get(parent);
  if (there) return there;
  const g = group(parent, -40, -0.08, 7.0);
  g.rotation.y = Math.PI;
  // It drives along +x with its back to the left; drawn facing -x, hence the turn.
  put(box(2.5, 1.5, 1.5, '#ff9a2e', { r: 0.1 }), 0.55, 1.2, 0, g);
  put(box(2.52, 0.18, 1.52, '#ffffff', { r: 0.03 }), 0.55, 0.95, 0, g);
  put(box(1.0, 1.35, 1.44, '#ffffff', { r: 0.12 }), -1.35, 1.06, 0, g);
  put(box(0.1, 0.55, 1.2, '#33507e'), -1.83, 1.32, 0, g);
  for (const q of [-1, 1]) (put(box(0.5, 0.5, 0.05, '#33507e'), -1.4, 1.32, q * 0.71, g), put(ball(0.09, '#fff3b0', { glow: 0.7 }), -1.85, 0.62, q * 0.5, g));
  put(box(3.6, 0.2, 1.2, '#3b4050'), -0.1, 0.42, 0, g);
  const wheels = [-1.35, 0.5, 1.25].flatMap((x) => [-0.62, 0.62].map((z) => {
    const w = put(cyl(0.32, 0.32, 0.22, '#2b2d42', { n: 20 }), x, 0.32, z, g);
    w.rotation.x = Math.PI / 2;
    put(cyl(0.14, 0.14, 0.24, '#dfe8ec', { n: 6 }), 0, 0, 0, w);
    return w;
  }));
  const lamp = put(cyl(0.09, 0.09, 0.14, '#ffb02e', { glow: 0.8 }), -1.35, 1.82, 0, g);
  own(lamp);
  const fork = group(g, 0.6, 1.0, 0.8);
  g.visible = false;
  const lorry = { g, fork, wheels, lamp };
  lorries.set(parent, lorry);
  return lorry;
}

function bin(s: Stage, id: PropId): Thing {
  const { x, body: c, lid: top } = BIN[id];
  const rest = V(x, 0.05, 3.55);
  const root = group(s.bins, rest.x, rest.y, rest.z);
  const tilt = group(root);
  put(box(0.44, 0.78, 0.46, c, { r: 0.05 }), 0, 0.52, 0, tilt);
  put(box(0.24, 0.16, 0.02, top, { r: 0.01 }), 0, 0.62, 0.232, tilt);
  for (const q of [-0.2, 0.2]) (put(cyl(0.09, 0.09, 0.06, '#2b2d42', { n: 14 }), q, 0.09, -0.2, tilt).rotation.z = Math.PI / 2);
  put(box(0.4, 0.05, 0.06, c), 0, 0.86, -0.27, tilt);
  const lid = group(tilt, 0, 0.92, -0.23);
  put(box(0.48, 0.07, 0.52, top, { r: 0.03 }), 0, 0.02, 0.24, lid);
  const stuff = group(tilt, 0, 0.88, 0);
  const what = { 'bin-black': ['#e9eef2', '#8b93a5'], 'bin-blue': ['#e2b983', '#f4f1e4'], 'bin-yellow': ['#ffe27a', '#ff9f6b'], 'bin-brown': ['#8fc75a', '#ffb347'] }[id as string]!;
  put(id === 'bin-blue' ? box(0.3, 0.2, 0.26, what[0]) : ball(0.16, what[0]), -0.04, 0, 0.02, stuff).rotation.z = 0.3;
  put(ball(0.12, what[1]), 0.11, 0.02, 0.06, stuff);

  let full = false;
  const act = scene((l) => {
    root.position.copy(rest);
    root.rotation.set(0, 0, 0);
    tilt.rotation.set(0, 0, 0);
    stuff.visible = l.level > 0.4;
    stuff.position.y = 0.78 + l.level * 0.16;
    lid.rotation.x = -Math.max(0, l.level - 0.45) * 1.1;
    full = l.due;
  });
  return {
    id, root, anchor: V(x, 1.15, 3.55), focus: V(0.1, 1.7, 3.6), near: 0.84,
    hits: [hit(0.5, 1.2, 0.7, 0, 0.55, 0, root)],
    set: act.set,
    play: () => act.play(async () => {
      full = false;
      const t0 = truck(s.street);
      const curb = V(x + 0.9, 0, 5.15);
      s.noise.play('roll');
      await s.motion.run(0.3, (t) => (tilt.rotation.x = -0.42 * t), ease.out);
      await s.motion.run(0.95, (t) => {
        root.position.lerpVectors(rest, curb, t);
        root.position.y += Math.abs(Math.sin(t * 22)) * 0.025;
      }, ease.io);
      void s.motion.run(0.25, (t) => (tilt.rotation.x = -0.42 * (1 - t)), ease.bounce);
      // The lorry comes, takes it, shakes it, and is off again.
      t0.g.visible = true;
      s.noise.play('motor');
      const stop = curb.x + 0.6;
      const drive = (a: number, b: number, time: number, curve: (t: number) => number) => s.motion.run(time, (t) => {
        t0.g.position.x = mix(a, b, t);
        for (const w of t0.wheels) w.rotation.y = -t0.g.position.x / 0.32;
      }, curve);
      await drive(stop - 12, stop, 1.5, ease.out);
      // High enough to be seen over the lorry.
      const up = V(curb.x, 2.25, 6.0);
      s.noise.play('lift');
      await s.motion.run(0.6, (t) => (root.position.lerpVectors(curb, up, t), (tilt.rotation.x = t * 1.9), (lid.rotation.x = -t * 1.2)), ease.io);
      s.bits.burst({ at: V(curb.x, 2.6, 6.8), n: 34, colours: what.concat(['#ffffff']), speed: 1.6, life: 0.8, spread: 0.7 });
      await s.motion.run(0.5, (t) => (tilt.rotation.x = 1.9 + Math.sin(t * 28) * 0.13), ease.line);
      stuff.visible = false;
      await s.motion.run(0.5, (t) => (root.position.lerpVectors(up, curb, t), (tilt.rotation.x = 1.9 * (1 - t)), (lid.rotation.x = -1.2 * (1 - t))), ease.in);
      s.noise.play('thud');
      void drive(stop, stop + 15, 1.9, ease.in).then(() => (t0.g.visible = false));
      s.noise.play('honk');
      await s.motion.run(0.2, (t) => (tilt.rotation.x = -0.42 * t), ease.out);
      await s.motion.run(0.8, (t) => root.position.lerpVectors(curb, rest, t), ease.io);
      await s.motion.run(0.25, (t) => (tilt.rotation.x = -0.42 * (1 - t)), ease.bounce);
      sparkle(s, V(x, 1.1, 3.7));
      act.set({ ...act.last, level: 0, due: false });
    }),
    tick(t) {
      if (act.playing) {
        const l = lorries.get(s.street)?.lamp.material as THREE.MeshStandardMaterial | undefined;
        if (l) l.emissiveIntensity = Math.sin(t * 14) > 0 ? 2.4 : 0.3;
        return;
      }
      // Full: it rattles its lid now and then.
      const beat = (t + x * 3) % 3.2;
      tilt.rotation.z = full && beat < 0.5 ? Math.sin(beat * 50) * 0.05 * (1 - beat * 2) : 0;
    },
  };
}

// ── Vacuum ──────────────────────────────────────────────────────────────────────────────────────────
function vacuum(s: Stage): Thing {
  const dock = V(2.4, 0, 0.55);
  const root = group(s.home, dock.x, dock.y, dock.z);
  put(cyl(0.24, 0.25, 0.11, '#2b2d42', { n: 32 }), 0, 0.075, 0, root);
  put(cyl(0.17, 0.17, 0.02, '#66d9c5', { n: 32 }), 0, 0.14, 0, root);
  put(box(0.1, 0.04, 0.05, '#ffd23f', { r: 0.015 }), -0.19, 0.12, 0, root);
  put(box(0.06, 0.3, 0.34, '#ffffff'), dock.x + 0.3, dock.y + 0.15, dock.z, s.home);
  // Dust, with eyes.
  const spots: [number, number][] = [[0.55, 1.2], [1.35, 0.2], [1.75, 1.25], [0.5, 0.05], [2.0, -0.35], [1.1, 0.85]];
  const dust = spots.map(([a, b], i) => {
    const g = group(s.home, a, 0.1, b);
    const c = ['#a7a3b8', '#bbb6c9', '#958fae'][i % 3];
    put(ball(0.1, c), 0, 0, 0, g);
    for (let k = 0; k < 9; k++) {
      const q = put(cone(0.03, 0.1, c, 5), 0, 0, 0, g);
      const d = new THREE.Vector3().setFromSphericalCoords(0.105, 0.35 + (k % 3) * 0.75, k * 2.4);
      q.position.copy(d);
      q.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    }
    for (const e of [-0.04, 0.04]) (put(ball(0.03, '#ffffff'), e, 0.03, 0.085, g), put(ball(0.015, '#2b2d42'), e, 0.03, 0.11, g));
    return g;
  });
  let some = 0;
  const act = scene((l) => {
    some = Math.round(l.level * dust.length);
    dust.forEach((g, i) => ((g.visible = i < some), g.scale.setScalar(1)));
    root.position.copy(dock);
  });
  return {
    id: 'vacuum', root, anchor: V(1.35, 0.5, 0.6), focus: V(1.4, 0.75, 0.2), near: 0.44,
    hits: [hit(0.7, 0.5, 0.7, 0, 0.2, 0, root), ...dust.map((g) => hit(0.4, 0.4, 0.4, 0, 0.05, 0, g))],
    set: act.set,
    play: () => act.play(async () => {
      some = 0;
      dust.forEach((g) => (g.visible = true));
      s.noise.play('hum');
      const left = [...dust];
      let turn = root.rotation.y;
      const go = async (to: THREE.Vector3, speed = 3.6) => {
        const from = root.position.clone();
        const a = Math.atan2(to.z - from.z, -(to.x - from.x));
        const b = turn;
        const d = Math.atan2(Math.sin(a - b), Math.cos(a - b));
        turn = b + d;
        await s.motion.run(Math.max(0.12, from.distanceTo(to) / speed), (t) => (root.position.lerpVectors(from, to, t), (root.rotation.y = b + d * Math.min(1, t * 3))), ease.io);
      };
      while (left.length) {
        left.sort((a, b) => a.position.distanceTo(root.position) - b.position.distanceTo(root.position));
        const g = left.shift()!;
        await go(V(g.position.x, 0, g.position.z));
        const p = g.position.clone();
        s.noise.play('gulp', 6 - left.length);
        s.bits.burst({ at: p, n: 6, colours: ['#bbb6c9', '#ffffff'], speed: 1.1, life: 0.5, size: 0.5 });
        await s.motion.run(0.13, (t) => g.scale.setScalar(1 - t * 0.98), ease.in);
        g.visible = false;
      }
      // A lap of honour.
      await s.motion.run(0.6, (t) => (root.rotation.y = turn + t * Math.PI * 4), ease.io);
      await go(dock, 3);
      sparkle(s, V(1.4, 0.5, 0.5), 18);
      act.set({ ...act.last, level: 0, due: false });
    }),
    tick(t) {
      for (const [i, g] of dust.entries()) {
        if (!g.visible || act.playing) continue;
        const beat = (t * 0.7 + i * 0.37) % 1;
        const up = beat < 0.3 ? Math.sin((beat / 0.3) * Math.PI) : 0;
        g.position.y = 0.1 + up * 0.13;
        g.rotation.y = Math.sin(t * 0.8 + i) * 0.5;
      }
    },
  };
}

// ── Plants ──────────────────────────────────────────────────────────────────────────────────────────
function plants(s: Stage): Thing {
  const root = group(s.home);
  const bent = new THREE.Matrix4(), part = new THREE.Matrix4();
  const list = ([['living', 0.36, 0.95, 1.15, '#ffffff'], ['bedroom', -0.38, 0.75, 0.9, '#3d9be0'], ['office', 2.45, 0.95, 0.85, '#ffd23f']] as const).map(([id, x, z, size, c]) => {
    const room = s.rooms.list.get(id)!;
    const g = group(room.inside, x, 0, z);
    g.scale.setScalar(size);
    put(cyl(0.17, 0.12, 0.26, c), 0, 0.13, 0, g);
    put(cyl(0.15, 0.15, 0.02, '#6b4630'), 0, 0.26, 0, g);
    const green = new THREE.MeshStandardMaterial({ roughness: 0.7 });
    // Nine leaves in one draw; `lean` bends each from where it grows.
    const leaves = new THREE.InstancedMesh(ball(0.5, '#fff').geometry, green, 9);
    leaves.castShadow = leaves.receiveShadow = true;
    leaves.frustumCulled = false;
    put(leaves, 0, 0.26, 0, g);
    const lean = (v: number) => {
      for (let i = 0; i < 9; i++) {
        const long = 0.42 + (i % 3) * 0.12;
        bent.makeRotationY(i * 2.4).multiply(part.makeRotationX(0.18 + (i % 4) * 0.2 + Math.sign(v) * Math.abs(v) ** 1.6 * 1.55)).multiply(part.makeTranslation(0, long / 2, 0)).multiply(part.makeScale(0.2, long, 0.05));
        leaves.setMatrixAt(i, bent);
      }
      leaves.instanceMatrix.needsUpdate = true;
    };
    const bloom = group(g, 0, 0.92, 0);
    for (let i = 0; i < 5; i++) put(ball(0.065, '#ff7fa3'), Math.cos(i * 1.257) * 0.075, Math.sin(i * 1.257) * 0.075, 0, bloom);
    put(ball(0.05, '#ffd23f'), 0, 0, 0.04, bloom);
    put(cyl(0.012, 0.012, 0.66, '#57a75a', { n: 6 }), 0, -0.34, -0.01, bloom);
    return { g, green, lean, bloom, room, get at() {
      return room.inside.localToWorld(V(x, 0, z));
    }, size };
  });
  const here = () => list.filter((p) => p.room.g.visible);
  let dry = 0;
  const fresh = new THREE.Color('#3fa856');
  const wilted = new THREE.Color('#c9b04a');
  const droop = (v: number) => {
    dry = v;
    for (const p of list) {
      p.green.color.copy(fresh).lerp(wilted, clamp((v - 0.35) / 0.65));
      p.lean(v);
      p.bloom.scale.setScalar(Math.max(0.001, 1 - v * 1.5));
    }
  };
  const can = group(s.home);
  put(cyl(0.15, 0.17, 0.26, '#ff6f61'), 0, 0, 0, can);
  const spout = put(cyl(0.025, 0.04, 0.32, '#ff6f61'), -0.24, 0.04, 0, can);
  spout.rotation.z = 0.9;
  put(cyl(0.06, 0.03, 0.05, '#ffd1cc'), -0.37, 0.14, 0, can).rotation.z = 0.9;
  put(ring(0.12, 0.02, '#ff6f61'), 0.17, 0.03, 0, can);
  can.visible = false;
  const act = scene((l) => droop(l.level));
  return {
    id: 'plants', root, near: 0.6,
    // At the first one there is.
    get home() {
      return here()[0]?.room.inside;
    },
    get anchor() {
      return (here()[0] ?? list[0]).g.position.clone().add(V(0.04, 1.0, 0.05));
    },
    get focus() {
      return (here()[0] ?? list[0]).g.position.clone().add(V(0.34, 1.1, -0.55));
    },
    hits: list.map(({ g }) => hit(0.6, 0.95, 0.6, 0, 0.45, 0, g)),
    set: act.set,
    play: () => act.play(async () => {
      const from = dry;
      const all = here().map((p) => ({ ...p, at: p.at }));
      can.visible = true;
      can.scale.setScalar(0.01);
      for (const [i, p] of all.entries()) {
        const over = V(p.at.x + 0.42, p.at.y + 1.2 * p.size + 0.1, p.at.z + 0.1);
        if (!i) can.position.copy(over);
        else await s.motion.throw(can, over, 0.4, 0.5, 0, 0);
        const grow = can.scale.x;
        await s.motion.run(0.2, (t) => (can.scale.setScalar(mix(grow, 1, t)), (can.rotation.z = t * 0.75)), ease.out);
        s.noise.play('water');
        const pour = s.motion.run(0.8, (t) => {
          s.foam.burst({ at: V(over.x - 0.36, over.y - 0.12, over.z), n: 1, colours: ['#6cc8ff', '#a9e1ff'], speed: 0.5, dir: [-0.5, -0.4, 0], spread: 0.25, pull: 6, life: 0.6, size: 0.5 });
          const v = from * (1 - ease.back(t));
          p.green.color.copy(wilted).lerp(fresh, clamp(t * 1.2));
          p.lean(v);
          p.bloom.scale.setScalar(Math.max(0.001, ease.back(clamp(t * 2 - 1))));
        }, ease.line);
        await pour;
        await s.motion.run(0.15, (t) => (can.rotation.z = 0.75 * (1 - t)));
      }
      await s.motion.run(0.25, (t) => can.scale.setScalar(Math.max(0.01, 1 - t)), ease.in);
      can.visible = false;
      for (const p of all) sparkle(s, p.at.clone().add(V(0, 0.9, 0.2)), 7);
      act.set({ ...act.last, level: 0, due: false });
    }),
    tick(t) {
      for (const [i, p] of list.entries()) p.g.rotation.z = Math.sin(t * 1.1 + i * 2) * 0.018;
    },
  };
}

// ── Bath ────────────────────────────────────────────────────────────────────────────────────────────
function bath(s: Stage): Thing {
  const x = 0.62, z = -1.32;
  const root = group(s.home, x, 0, z);
  put(box(1.24, 0.46, 0.66, '#ffffff', { r: 0.16 }), 0, 0.34, 0, root);
  put(box(1.34, 0.08, 0.76, '#ffffff', { r: 0.04 }), 0, 0.56, 0, root);
  put(box(1.12, 0.03, 0.54, '#8fdcff', { r: 0.015 }), 0, 0.595, 0, root);
  for (const [a, b] of [[-0.48, -0.24], [0.48, -0.24], [-0.48, 0.24], [0.48, 0.24]]) put(ball(0.06, '#ffd34d', { metal: 0.4, rough: 0.35 }), a, 0.07, b, root);
  put(cyl(0.025, 0.025, 0.3, '#ffd34d', { metal: 0.4, rough: 0.35 }), 0.54, 0.72, 0, root);
  const duck = group(root, -0.2, 0.67, 0.05);
  put(ball(0.09, '#ffd23f'), 0, 0, 0, duck).scale.x = 1.25;
  put(ball(0.06, '#ffd23f'), -0.07, 0.1, 0, duck);
  put(cone(0.025, 0.06, '#ff8a3d', 8), -0.14, 0.095, 0, duck).rotation.z = Math.PI / 2;
  const grime = [[-0.4, 0.35], [0.1, 0.28], [0.42, 0.4], [-0.1, 0.46], [0.26, 0.5]].map(([a, b], i) => {
    const m = keep(put(ball(0.09 + (i % 2) * 0.035, '#8fa04a'), a, b, 0.32, root));
    m.scale.z = 0.25;
    return m;
  });
  const act = scene((l) => grime.forEach((m, i) => (m.scale.x = m.scale.y = Math.max(0.001, clamp(l.level * 5.5 - i)))));
  return {
    id: 'bath', root, anchor: V(x, 0.95, z + 0.2), focus: V(0.3, 1.0, -0.6), near: 0.44,
    hits: [hit(1.35, 0.85, 0.85, 0, 0.4, 0, root)],
    set: act.set,
    play: () => act.play(async () => {
      const sponge = put(box(0.24, 0.14, 0.12, '#ffd23f', { r: 0.03 }), -0.7, 0.4, 0.42, root);
      s.noise.play('water');
      await s.motion.run(2.2, (t) => {
        sponge.position.x = Math.sin(t * 26) * 0.5;
        sponge.position.y = 0.4 + Math.sin(t * 9) * 0.12;
        if (Math.random() < 0.5) s.foam.burst({ at: V(x + sponge.position.x, 0.6, z + 0.35), n: 2, colours: ['#ffffff', '#dff5ff', '#ffe1ec'], speed: 0.8, pull: -0.6, life: 1.7, size: 0.9, spread: 0.8 });
        grime.forEach((m) => (m.scale.x = m.scale.y = Math.max(0.001, m.scale.x * 0.965)));
      }, ease.line);
      sponge.removeFromParent();
      void s.motion.hop(duck, 0.35, 0.6);
      s.noise.play('quack');
      act.set({ ...act.last, level: 0, due: false });
      sparkle(s, V(x, 0.8, z + 0.4), 18);
      await s.motion.wait(0.5);
    }),
    tick(t) {
      if (duck.userData.restY === undefined || !act.playing) duck.position.y = 0.67 + Math.sin(t * 1.8) * 0.012;
      duck.rotation.z = Math.sin(t * 1.5) * 0.07;
    },
  };
}

// ── Bed ─────────────────────────────────────────────────────────────────────────────────────────────
function bed(s: Stage): Thing {
  const x = -1.6, z = -0.15;
  const root = group(s.home, x, 0, z);
  put(box(1.7, 0.2, 1.15, '#c98f57'), 0, 0.18, 0, root);
  put(box(0.1, 0.75, 1.2, '#b97b40'), -0.88, 0.42, 0, root);
  put(box(1.6, 0.2, 1.05, '#ffffff', { r: 0.08 }), 0.02, 0.36, 0, root);
  const pillow = keep(put(box(0.36, 0.16, 0.66, '#ffd966', { r: 0.08 }), -0.6, 0.52, 0, root));
  const geo = new THREE.PlaneGeometry(1.22, 1.24, 16, 14);
  geo.rotateX(-Math.PI / 2);
  const rest = Float32Array.from(geo.attributes.position.array);
  const sheet = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#3d9be0', roughness: 0.9, side: THREE.DoubleSide }));
  sheet.castShadow = sheet.receiveShadow = true;
  put(sheet, 0.24, 0.5, 0, root);
  const shapeIt = (mess: number, lift = 0, t = 0) => {
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const a = rest[i * 3], c = rest[i * 3 + 2];
      const edge = Math.max(0, Math.abs(c) - 0.5) * 2.2;
      const fold = (Math.sin(a * 11 + c * 7) + Math.sin(c * 15 - a * 5) * 0.7) * 0.055 * mess;
      p.setXYZ(i, a + mess * c * 0.16, -edge * (1 - lift) + fold + 0.01 + lift * (0.75 + 0.16 * Math.sin(a * 6 + t * 16)), c + mess * Math.sin(a * 4) * 0.06);
    }
    p.needsUpdate = true;
    geo.computeVertexNormals();
  };
  const act = scene((l) => {
    shapeIt(l.level);
    pillow.rotation.set(0, l.level * 0.55, l.level * 0.35);
  });
  return {
    id: 'bed', root, anchor: V(x, 0.95, z), focus: V(-1.2, 0.9, 0), near: 0.46,
    hits: [hit(1.8, 0.8, 1.25, 0, 0.4, 0, root)],
    set: act.set,
    play: () => act.play(async () => {
      s.noise.play('whoosh');
      const m = act.last.level;
      void s.motion.throw(pillow, V(-0.6, 0.52, 0), 0.6, 0.7, 0.1, 1);
      await s.motion.run(0.55, (t) => shapeIt(Math.max(m, 0.5) * (1 - t), t, t), ease.out);
      await s.motion.run(0.75, (t) => shapeIt(0, 1 - t, t), ease.in);
      s.noise.play('thud');
      s.bits.burst({ at: V(x, 0.6, z), n: 14, colours: ['#ffffff'], speed: 1.3, pull: 0.6, drag: 2, life: 1.8, size: 0.7, box: [0.6, 0, 0.4] });
      pillow.rotation.set(0, 0, 0);
      act.set({ ...act.last, level: 0, due: false });
      sparkle(s, V(x, 0.8, z + 0.3));
      await s.motion.wait(0.3);
    }),
  };
}

// ── Toys ────────────────────────────────────────────────────────────────────────────────────────────
function toys(s: Stage): Thing {
  const at = V(-0.62, 0, 1.15);
  const root = group(s.home, at.x, at.y, at.z);
  put(box(0.66, 0.3, 0.42, '#3fb08a'), 0, 0.16, 0, root);
  put(box(0.56, 0.03, 0.32, '#2b7a60', { r: 0.01 }), 0, 0.305, 0, root);
  const lid = group(root, 0, 0.32, -0.21);
  put(box(0.7, 0.05, 0.46, '#ffd23f'), 0, 0.02, 0.21, lid);
  const list = ([[-1.45, 1.35, 0], [-1.2, 0.75, 1], [-0.55, 0.4, 2], [-1.65, 0.45, 3], [-0.98, 1.4, 4], [-0.35, 0.75, 0]] as const).map(([x, z, k]) => {
    const g = group(s.home, x, 0, z);
    if (k === 0) put(box(0.18, 0.18, 0.18, '#ff5d5d', { r: 0.03 }), 0, 0.09, 0, g);
    if (k === 1) put(ball(0.12, '#ffffff'), 0, 0.12, 0, g), put(ring(0.12, 0.02, '#3d9be0'), 0, 0.12, 0, g);
    if (k === 2) put(cone(0.12, 0.24, '#9a7be8', 4), 0, 0.12, 0, g);
    if (k === 3) (put(box(0.26, 0.1, 0.14, '#ffd23f'), 0, 0.1, 0, g), put(box(0.13, 0.09, 0.13, '#ffd23f'), 0, 0.18, 0, g), [-0.08, 0.08].forEach((q) => (put(cyl(0.045, 0.045, 0.17, '#2b2d42', { n: 12 }), q, 0.045, 0, g).rotation.x = Math.PI / 2)));
    if (k === 4) (put(ball(0.1, '#c98f57'), 0, 0.1, 0, g), put(ball(0.08, '#c98f57'), 0, 0.24, 0, g), [-1, 1].forEach((q) => put(ball(0.03, '#c98f57'), q * 0.06, 0.31, 0, g)));
    g.rotation.y = x * 5;
    return { g, home: g.position.clone() };
  });
  const act = scene((l) => list.forEach(({ g, home }, i) => ((g.visible = i < Math.round(l.level * list.length)), g.position.copy(home), g.scale.setScalar(1), (g.rotation.z = 0))));
  return {
    id: 'toys', root, anchor: V(-0.62, 0.65, 1.15), focus: V(-1, 0.8, 0.5), near: 0.42,
    hits: [hit(0.85, 0.6, 0.6, 0, 0.2, 0, root), ...list.map(({ g }) => hit(0.3, 0.35, 0.3, 0, 0.15, 0, g))],
    set: act.set,
    play: () => act.play(async () => {
      list.forEach(({ g }) => (g.visible = true));
      await s.motion.run(0.25, (t) => (lid.rotation.x = -1.9 * t), ease.back);
      await Promise.all(list.map(async ({ g }, i) => {
        await s.motion.wait(i * 0.16);
        s.noise.play('pop', i);
        void s.motion.run(0.5, (t) => g.scale.setScalar(1 - t * 0.4), ease.in);
        await s.motion.throw(g, V(at.x, 0.25, at.z), 0.85, 0.5, 0, 1);
        g.visible = false;
      }));
      await s.motion.run(0.3, (t) => (lid.rotation.x = -1.9 * (1 - t)), ease.bounce);
      s.noise.play('thud');
      sparkle(s, V(at.x, 0.5, at.z + 0.1));
      act.set({ ...act.last, level: 0, due: false });
    }),
    tick() {},
  };
}

// ── The pinboard: every duty that has no thing of its own ───────────────────────────────────────────
const NOTE = ['#ffe14d', '#ff9ec2', '#8be0c9', '#8fc7ff', '#ffb35c', '#c9b2ff'];
export function board(all: Stage) {
  const s = inRoom(all, 'living');
  const g = group(s.home, 0.52, 1.32, BACK + 0.04);
  put(box(0.86, 0.72, 0.05, '#c98f57'), 0, 0, 0, g);
  put(box(0.76, 0.62, 0.055, '#e9c08a', { r: 0.01 }), 0, 0, 0.004, g);
  const pads: { set: (n: Look | undefined) => void }[] = [];
  const things = NOTE.map((c, i): Thing => {
    const col = i % 3, row = Math.floor(i / 3);
    const rest = V(0.52 - 0.24 + col * 0.24, 1.47 - row * 0.29, BACK + 0.085);
    const root = group(s.home, rest.x, rest.y, rest.z);
    const flap = group(root, 0, 0.1, 0);
    put(box(0.2, 0.2, 0.012, c, { r: 0.004 }), 0, -0.1, 0, flap);
    for (const q of [0.05, 0.09, 0.13]) put(box(0.13, 0.012, 0.004, '#5b5470', { r: 0.001 }), 0, -q - 0.01, 0.009, flap);
    put(ball(0.02, '#e2433b'), 0, 0.1, 0.02, root);
    // The same sheet, folded.
    const plane = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, roughness: 0.8 }));
    plane.geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.34, -0.2, 0.05, -0.16, 0, 0, -0.16, 0, 0, 0.34, 0, 0, -0.16, 0.2, 0.05, -0.16, 0, 0, 0.34, 0, 0, -0.16, 0, -0.1, -0.13], 3));
    plane.geometry.computeVertexNormals();
    plane.castShadow = true;
    plane.visible = false;
    s.home.add(plane);
    let due = false;
    const act = scene((l) => {
      due = l.due;
      root.visible = used;
      root.scale.setScalar(l.due ? 1.32 : 1);
      root.position.z = rest.z + (l.due ? 0.03 : 0);
    });
    let used = false;
    pads.push({
      set(l) {
        used = !!l;
        if (l) act.set(l);
        else if (!act.playing) root.visible = false;
      },
    });
    return {
      id: 'note', home: s.home, root, anchor: V(rest.x, rest.y, rest.z + 0.1), focus: V(0.9, 1.2, 0), near: 0.42,
      hits: [hit(0.24, 0.29, 0.12, 0, 0, 0.02, root)],
      set: act.set,
      play: () => act.play(async () => {
        s.noise.play('paper');
        await s.motion.run(0.3, (t) => root.scale.set(1.32 * (1 - t * 0.95), 1.32, 1), ease.in);
        root.visible = false;
        plane.visible = true;
        s.noise.play('whoosh');
        const way = new THREE.CatmullRomCurve3([rest.clone(), V(1.2, 1.3, 0.2), V(1.6, 1.7, 2.6), V(-0.6, 3.2, 5.0), V(-3.2, 5.6, 4.0), V(-1.0, 8.4, 2.4), V(4.5, 10.5, -3), V(14, 13, -12)]);
        const look = new THREE.Vector3();
        await s.motion.run(3.0, (t) => {
          way.getPointAt(t, plane.position);
          plane.lookAt(s.home.localToWorld(look.copy(plane.position).add(way.getTangentAt(t))));
          plane.rotateZ(Math.sin(t * 9) * 0.5);
          const k = Math.min(1, t * 6);
          plane.scale.setScalar(k * 1.35);
          if (Math.random() < 0.3) s.bits.burst({ at: plane.position, n: 1, colours: ['#ffffff', c], speed: 0.2, pull: 0.4, life: 0.9, size: 0.45 });
        }, (t) => t * (0.45 + 0.55 * t));
        plane.visible = false;
        root.visible = used;
        void s.motion.run(0.35, (t) => root.scale.setScalar(Math.max(0.01, t)), ease.back);
        s.noise.play('pop');
        act.set({ ...act.last, level: 0, due: false });
        await s.motion.wait(0.35);
      }),
      tick(t) {
        flap.rotation.x = due && !act.playing ? 0.18 + Math.max(0, Math.sin(t * 3 + i)) * 0.4 : 0.05;
      },
    };
  });
  return { things, pads, root: g };
}

export function things(s: Stage, washer: RoomId) {
  const of = (id: RoomId, make: (s: Stage) => Thing) => {
    const q = inRoom(s, id);
    return Object.assign(make(q), { home: q.home });
  };
  return [
    windows(s), of('nursery', diapers), of('kitchen', dishwasher), of(washer, laundry), bin(s, 'bin-black'), bin(s, 'bin-blue'), bin(s, 'bin-yellow'), bin(s, 'bin-brown'),
    of('living', vacuum), plants(s), of('bath', bath), of('bedroom', bed), of('nursery', toys),
  ];
}
