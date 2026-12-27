// What the house gets for the work: a parcel by the door every so often, and in it something that stays.
import * as THREE from 'three';
import type { TreasureId } from '../lib/duties.ts';
import { ball, box, clamp, cone, cyl, ease, group, hit, mix, own, paint, put, ring, weld } from './kit.ts';
import { FRONT } from './form.ts';
import { inRoom, type Stage } from './things.ts';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type Treasure = { root: THREE.Group; hits: THREE.Object3D[]; at: THREE.Vector3; trick(): unknown; tick?(t: number, dt: number): void };

const make: Record<TreasureId, (s: Stage) => Treasure> = {
  gnome(s) {
    const root = group(s.street, 2.05, 0, 3.6);
    put(cone(0.16, 0.34, '#3d9be0'), 0, 0.17, 0, root);
    put(ball(0.11, '#ffd2b0'), 0, 0.38, 0, root);
    put(ball(0.11, '#ffffff'), 0, 0.31, 0.05, root).scale.set(0.95, 1.1, 0.8);
    put(cone(0.13, 0.34, '#e9566a'), 0, 0.6, 0, root).rotation.x = -0.12;
    put(ball(0.028, '#ff9f80'), 0, 0.39, 0.11, root);
    for (const q of [-0.04, 0.04]) put(ball(0.014, '#2b2d42'), q, 0.42, 0.1, root);
    return { root, at: V(2.05, 0.6, 3.6), hits: [hit(0.5, 0.95, 0.5, 0, 0.4, 0, root)], trick: () => (s.noise.play('pop'), s.motion.hop(root, 0.5, 0.6)) };
  },
  flamingo(s) {
    const root = group(s.street, 2.35, 0, 2.55);
    const body = group(root, 0, 0.72, 0);
    put(cyl(0.018, 0.018, 0.7, '#ff8fb0', { n: 8 }), 0, 0.35, 0, root);
    put(ball(0.2, '#ff6f9f'), 0, 0, 0, body).scale.set(1.35, 0.85, 0.8);
    put(cone(0.1, 0.24, '#ff8fb0'), 0.3, 0.06, 0, body).rotation.z = -1.3;
    put(ring(0.15, 0.04, '#ff6f9f', { arc: Math.PI }), -0.33, 0.12, 0, body).rotation.z = Math.PI;
    put(cyl(0.04, 0.04, 0.3, '#ff6f9f', { n: 10 }), -0.48, 0.27, 0, body);
    put(ball(0.075, '#ff6f9f'), -0.5, 0.45, 0, body);
    put(cone(0.035, 0.14, '#2b2d42', 8), -0.6, 0.41, 0, body).rotation.z = 2.1;
    return { root, at: V(2.35, 0.8, 2.55), hits: [hit(1.1, 1.3, 0.5, -0.1, 0.65, 0, root)], trick: () => (s.noise.play('quack'), s.motion.run(0.9, (t) => (body.rotation.y = ease.io(t) * Math.PI * 2), ease.line)), tick: (t) => (body.rotation.z = Math.sin(t * 1.3) * 0.05) };
  },
  lights(s) {
    const root = group(s.home);
    const { W, floors, storeys, ceiling } = s.form;
    const high = storeys > 1 ? floors[storeys - 1] - 0.16 : ceiling - 0.02;
    const colours = ['#ff5d5d', '#ffd23f', '#5de08a', '#5db8ff', '#ff8ee0'];
    const mats = colours.map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1 }));
    // Along the edge of the top floor, in front, where it stays while the front is open.
    for (let k = 0; k < 6; k++) {
      const x0 = -W / 2 + (k * W) / 6;
      for (let i = 0; i < 4; i++) {
        const f = (i + 0.5) / 4;
        const b = put(ball(0.052, '#fff'), x0 + (f * W) / 6, high - Math.sin(Math.PI * f) * 0.15, FRONT + 0.05, root);
        b.material = mats[(k * 4 + i) % 5];
        b.castShadow = false;
      }
    }
    let fast = 0;
    return {
      root, at: V(0, high - 0.04, FRONT), hits: [hit(W, 0.34, 0.2, 0, high - 0.08, FRONT + 0.05, root)],
      trick: () => (s.noise.play('tada'), (fast = 4)),
      tick(t, dt) {
        fast = Math.max(0, fast - dt);
        mats.forEach((m, i) => (m.emissiveIntensity = 0.25 + 1.3 * clamp(Math.sin(t * (fast ? 14 : 1.8) + i * 1.256) * 0.7 + 0.6)));
      },
    };
  },
  cock(s) {
    const root = group(s.home, s.form.W / 2 - 1.2, s.form.top + 0.1, s.form.ridge);
    put(cyl(0.02, 0.03, 0.75, '#37405a', { n: 8 }), 0, 0.35, 0, root);
    const g = group(root, 0, 0.72, 0);
    put(box(0.8, 0.025, 0.025, '#ffc928', { metal: 0.4, rough: 0.4 }), 0, 0, 0, g);
    put(cone(0.06, 0.14, '#ffc928', 4), 0.44, 0, 0, g).rotation.z = -Math.PI / 2;
    put(ball(0.13, '#ffc928', { metal: 0.4, rough: 0.4 }), 0, 0.17, 0, g).scale.set(1.3, 0.9, 0.35);
    put(ball(0.075, '#ffc928', { metal: 0.4, rough: 0.4 }), 0.15, 0.34, 0, g).scale.z = 0.4;
    put(box(0.09, 0.05, 0.03, '#e9566a', { r: 0.012 }), 0.15, 0.425, 0, g);
    put(cone(0.13, 0.26, '#ffb01f', 5), -0.22, 0.3, 0, g).scale.z = 0.25;
    let spin = 0, a = 0;
    return { root, at: V(1.6, s.form.top + 0.9, 0), hits: [hit(1, 0.9, 0.5, 0, 0.75, 0, root)], trick: () => (s.noise.play('creak'), (spin = 22)), tick(t, dt) {
      spin *= Math.exp(-dt * 0.9);
      a += spin * dt;
      g.rotation.y = a + Math.sin(t * 0.5) * 0.7;
    } };
  },
  disco(all) {
    const s = inRoom(all, 'living');
    const root = group(s.home, 0.62, 1.88, 0.95);
    put(cyl(0.008, 0.008, 0.34, '#2b2d42', { n: 6 }), 0, 0.3, 0, root);
    const g = put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 2), new THREE.MeshStandardMaterial({ color: '#e8f4ff', metalness: 0.55, roughness: 0.25, flatShading: true })), 0, 0, 0, root);
    g.castShadow = true;
    const spots = ['#ff5d8f', '#ffd23f', '#5de0ff', '#8dff7a', '#c08cff'].map((c) => {
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.17, 20), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      s.home.add(m);
      return m;
    });
    let party = 0;
    return { root, at: V(0.62, 1.9, 0.95), hits: [hit(0.5, 0.7, 0.5, 0, 0.05, 0, root)], trick: () => (s.noise.play('tada'), (party = 7)), tick(t, dt) {
      party = Math.max(0, party - dt);
      g.rotation.y += dt * (party ? 4 : 0.5);
      spots.forEach((m, i) => {
        (m.material as THREE.MeshBasicMaterial).opacity = clamp(party) * 0.55;
        m.visible = party > 0;
        const a = t * 1.6 + i * 1.257;
        // Over the living room's back wall and floor.
        if (i % 2) (m.position.set(1.4 + Math.sin(a) * 1.15, 1.2 + Math.cos(a * 1.3) * 0.9, -1.77), m.rotation.set(0, 0, 0));
        else (m.position.set(1.4 + Math.cos(a) * 1.1, 0.05, Math.sin(a * 1.2) * 1.2), m.rotation.set(-Math.PI / 2, 0, 0));
      });
    } };
  },
  balloon(s) {
    const root = group(s.street, 4.4, 9, -7);
    root.scale.setScalar(1.25);
    for (let i = 0; i < 8; i++) {
      const g = new THREE.Mesh(new THREE.SphereGeometry(0.95, 6, 18, (i * Math.PI) / 4, Math.PI / 4), paint(i % 2 ? '#ffffff' : '#ff5d6c'));
      g.scale.y = 1.12;
      root.add(g);
    }
    put(cyl(0.36, 0.2, 0.42, '#ffd23f'), 0, -1.08, 0, root);
    put(box(0.36, 0.28, 0.36, '#c98f57'), 0, -1.68, 0, root);
    for (const [x, z] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) put(cyl(0.01, 0.01, 0.34, '#8a5a3b', { n: 5 }), x, -1.4, z, root);
    let up = 0;
    return { root, at: V(4.4, 9, -7), hits: [hit(2.4, 3.6, 2.4, 0, -0.4, 0, root)], trick: () => (s.noise.play('whoosh'), (up = 1)), tick(t, dt) {
      up *= Math.exp(-dt * 0.35);
      root.position.set(3.4 * Math.sin(t * 0.07 + 1.2), s.form.top + 1.66 + Math.sin(t * 0.5) * 0.25 + up * 1.6, -7);
      root.rotation.y = t * 0.12;
    } };
  },
  duck(s) {
    const root = group(s.home, -0.35, s.form.top + (s.form.pitched ? -0.12 : 0.1), s.form.ridge);
    const g = group(root);
    put(ball(0.48, '#ffd23f'), 0, 0.36, 0, g).scale.set(1, 0.8, 1.25);
    put(ball(0.31, '#ffd23f'), 0, 0.92, 0.28, g);
    put(ball(0.14, '#ff8a3d'), 0, 0.86, 0.6, g).scale.set(1.2, 0.45, 1);
    for (const q of [-1, 1]) (put(ball(0.045, '#2b2d42'), q * 0.14, 1.0, 0.54, g), put(ball(0.24, '#ffc01f'), q * 0.42, 0.42, -0.05, g).scale.set(0.4, 0.6, 1.2));
    return { root, at: V(-0.35, s.form.top + 1, 0), hits: [hit(1.1, 1.3, 1.3, 0, 0.6, 0, root)], trick: () => (s.noise.play('quack'), s.motion.run(0.5, (t) => {
      const q = Math.sin(Math.PI * t) * 0.3;
      g.scale.set(1 + q * 0.6, 1 - q, 1 + q * 0.6);
    }, ease.line)), tick: (t) => (g.rotation.z = Math.sin(t * 1.1) * 0.035) };
  },
  train(s) {
    const root = group(s.street, 0.42, 0.05, 4.02);
    root.scale.setScalar(1);
    const [a, b] = [2.1, 0.32];
    const track = new THREE.Shape().absellipse(0, 0, a + 0.09, b + 0.09, 0, Math.PI * 2, false, 0) as THREE.Shape;
    track.holes.push(new THREE.Path().absellipse(0, 0, a - 0.02, b - 0.02, 0, Math.PI * 2, true, 0) as THREE.Path);
    const rail = put(new THREE.Mesh(new THREE.ShapeGeometry(track, 48), paint('#8a7a6a')), 0, 0, 0, root);
    rail.rotation.x = -Math.PI / 2;
    rail.receiveShadow = true;
    const cars = ['#e9566a', '#ffd23f', '#3d9be0', '#3fb08a'].map((c, i) => {
      const g = group(root);
      put(box(0.26, 0.13, 0.15, c, { r: 0.03 }), 0, 0.13, 0, g);
      if (!i) (put(box(0.11, 0.13, 0.14, c, { r: 0.02 }), -0.07, 0.24, 0, g), put(cyl(0.03, 0.022, 0.1, '#2b2d42', { n: 10 }), 0.08, 0.24, 0, g));
      else put(ball(0.055, ['#fff', '#ff8a3d', '#8fc75a', '#fff'][i]), 0, 0.21, 0, g);
      for (const x of [-0.08, 0.08]) put(cyl(0.04, 0.04, 0.17, '#2b2d42', { n: 10 }), x, 0.045, 0, g).rotation.x = Math.PI / 2;
      return g;
    });
    let way = 0, fast = 0, puff = 0;
    return { root, at: V(0.42, 0.3, 4.1), hits: [hit(4.4, 0.45, 0.9, 0, 0.18, 0, root)], trick: () => (s.noise.play('honk'), (fast = 4)), tick(t, dt) {
      fast = Math.max(0, fast - dt);
      way += dt * (fast ? 1.7 : 0.45);
      cars.forEach((g, i) => {
        // Even steps along the ellipse: turned by how long the way is there.
        let w = way;
        for (let k = 0; k < i * 6; k++) w -= 0.052 / Math.hypot(a * Math.sin(w), b * Math.cos(w) + 0.0001) * 1.0;
        g.position.set(Math.cos(w) * a, 0, -Math.sin(w) * b);
        g.rotation.y = Math.atan2(b * Math.cos(w), -a * Math.sin(w));
      });
      if ((puff -= dt) < 0) (puff = fast ? 0.12 : 0.5), s.foam.burst({ at: cars[0].localToWorld(V(0.08, 0.33, 0)), n: 1, colours: ['#ffffff'], speed: 0.3, pull: -0.6, life: 1.1, size: 0.45, spread: 0.2, grow: true });
    } };
  },
  rocket(s) {
    const root = group(s.street, -2.3, 0, 2.45);
    const g = group(root);
    put(cyl(0.19, 0.23, 0.8, '#ffffff'), 0, 0.68, 0, g);
    put(cone(0.19, 0.4, '#e9566a'), 0, 1.28, 0, g);
    put(ring(0.085, 0.025, '#3d9be0'), 0, 0.82, 0.2, g);
    put(ball(0.075, '#8fdcff'), 0, 0.82, 0.17, g);
    for (let i = 0; i < 3; i++) {
      const f = group(g);
      f.rotation.y = (i * Math.PI * 2) / 3 + 0.5;
      put(box(0.06, 0.4, 0.24, '#e9566a'), 0, 0.3, 0.27, f);
    }
    let away = false;
    return { root, at: V(-2.3, 0.9, 2.45), hits: [hit(0.75, 1.6, 0.75, 0, 0.75, 0, root)], async trick() {
      if (away) return;
      away = true;
      s.noise.play('rumble');
      const smoke = (n: number) => s.foam.burst({ at: V(-2.3, g.position.y + 0.15, 2.45), n, colours: ['#ffffff', '#ffd9a0', '#ffb35c'], speed: 1.6, dir: [0, -0.5, 0], spread: 1, pull: -0.3, life: 1.1, size: 1.3, grow: true });
      await s.motion.run(0.8, (t) => ((g.position.x = Math.sin(t * 90) * 0.02), smoke(1)), ease.line);
      await s.motion.run(1.7, (t) => ((g.position.y = t * 15), smoke(2)), ease.in);
      await s.motion.wait(1.2);
      await s.motion.run(1.6, (t) => ((g.position.y = 15 * (1 - t)), t > 0.4 && smoke(1)), ease.out);
      s.noise.play('thud');
      g.position.set(0, 0, 0);
      away = false;
    } };
  },
  ufo(s) {
    const root = group(s.street, -4.2, 8.6, 1);
    put(ball(0.8, '#b9c6e8', { metal: 0.3, rough: 0.35 }), 0, 0, 0, root).scale.y = 0.26;
    put(ball(0.38, '#9df5d8', { rough: 0.15 }), 0, 0.12, 0, root).scale.y = 0.9;
    put(ball(0.13, '#57c78a'), 0, 0.24, 0.24, root);
    const lamps = Array.from({ length: 8 }, (_, i) => {
      const b = put(ball(0.06, '#ffd23f', { glow: 0.9 }), Math.cos((i * Math.PI) / 4) * 0.68, -0.06, Math.sin((i * Math.PI) / 4) * 0.68, root);
      own(b);
      return b.material as THREE.MeshStandardMaterial;
    });
    const beam = put(new THREE.Mesh(new THREE.ConeGeometry(0.95, 4.4, 28, 1, true), new THREE.MeshBasicMaterial({ color: '#b8ffdf', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })), 0, -2.3, 0, root);
    let on = 0;
    return { root, at: V(0, 9.2, 1.6), hits: [hit(1.8, 1, 1.8, 0, 0, 0, root)], trick: () => (s.noise.play('zap'), (on = 3.5)), tick(t, dt) {
      on = Math.max(0, on - dt);
      root.position.set(Math.sin(t * 0.21) * 2.6, s.form.top + 1.36 + Math.sin(t * 1.4) * 0.12, 1.4 + Math.cos(t * 0.21) * 0.5);
      root.rotation.set(Math.sin(t * 1.1) * 0.08, t * 0.7, 0);
      (beam.material as THREE.MeshBasicMaterial).opacity = Math.min(0.38, on * 0.5);
      beam.visible = on > 0;
      lamps.forEach((m, i) => (m.emissiveIntensity = Math.floor(t * (on ? 14 : 4)) % 8 === i ? 2.4 : 0.35));
    } };
  },
};

const built = (id: TreasureId, s: Stage) => {
  const q = make[id](s);
  weld(q.root);
  return q;
};

/** The parcel: wobbles until somebody opens it. */
function parcel(s: Stage) {
  const root = group(s.street, 1.05, 0.05, 2.95);
  root.visible = false;
  const b = group(root);
  put(box(0.52, 0.42, 0.52, '#e9566a'), 0, 0.23, 0, b);
  for (const [w, d] of [[0.11, 0.54], [0.54, 0.11]]) put(box(w, 0.43, d, '#ffe08a', { r: 0.01 }), 0, 0.232, 0, b);
  const lid = group(b, 0, 0.46, 0);
  put(box(0.6, 0.12, 0.6, '#ff7384'), 0, 0.04, 0, lid);
  for (const [w, d] of [[0.115, 0.615], [0.615, 0.115]]) put(box(w, 0.125, d, '#ffe08a', { r: 0.01 }), 0, 0.042, 0, lid);
  for (const q of [-1, 1]) (put(ring(0.1, 0.03, '#ffe08a'), q * 0.09, 0.17, 0, lid).rotation.z = q * -0.5);
  return { root, b, lid, touch: hit(0.8, 0.9, 0.8, 0, 0.35, 0, root) };
}

export function treasures(s: Stage) {
  const list = new Map<TreasureId, Treasure>();
  const box_ = parcel(s);
  let opening = false;
  return {
    gift: box_,
    list,
    /** Builds what isn't there yet and shows what's meant to be seen. */
    show(ids: TreasureId[]) {
      for (const id of ids) if (!list.has(id) && !opening) list.set(id, built(id, s));
      for (const [id, q] of list) q.root.visible = ids.includes(id);
    },
    waiting(yes: boolean) {
      if (!opening) box_.root.visible = yes;
    },
    async open(id: TreasureId) {
      opening = true;
      s.noise.play('paper');
      await s.motion.run(0.4, (t) => box_.b.scale.set(1 + 0.18 * Math.sin(t * Math.PI), 1 - 0.25 * Math.sin(t * Math.PI), 1 + 0.18 * Math.sin(t * Math.PI)), ease.line);
      s.noise.play('tada');
      const at = V(1.05, 0.6, 2.95);
      s.bits.burst({ at, n: 70, colours: ['#ff5d8f', '#ffd23f', '#5de0ff', '#8dff7a', '#ffffff', '#c08cff'], speed: 4.6, dir: [0, 1.2, 0.1], spread: 0.6, pull: 5, life: 2 });
      void s.motion.run(0.7, (t) => ((box_.lid.position.y = 0.46 + Math.sin(t * Math.PI) * 1.6), (box_.lid.rotation.z = t * 7)), ease.line);
      const q = built(id, s);
      list.set(id, q);
      const home = q.root.position.clone();
      const size = q.root.scale.x;
      const from = q.root.parent!.worldToLocal(at.clone());
      // Something built in place (the string of lights) only grows; the rest flies to where it lives.
      const flies = home.lengthSq() > 0;
      await s.motion.run(1.15, (t) => {
        const k = ease.io(t);
        q.root.scale.setScalar(size * Math.max(0.01, mix(0.05, 1, ease.back(clamp(t * 1.15)))));
        if (flies) (q.root.position.lerpVectors(from, home, k), (q.root.position.y += Math.sin(Math.PI * k) * 1.4));
      }, ease.line);
      q.root.position.copy(home);
      q.root.scale.setScalar(size);
      s.noise.play('pop');
      await s.motion.run(0.25, (t) => box_.b.scale.setScalar(Math.max(0.01, 1 - t)), ease.in);
      box_.root.visible = false;
      box_.b.scale.setScalar(1);
      box_.lid.position.y = 0.46;
      box_.lid.rotation.z = 0;
      opening = false;
      return q;
    },
    tick(t: number, dt: number) {
      for (const q of list.values()) if (q.root.visible) q.tick?.(t, dt);
      if (box_.root.visible && !opening) {
        const beat = t % 1.7;
        box_.b.rotation.z = beat < 0.5 ? Math.sin(beat * 38) * 0.09 * (1 - beat * 2) : 0;
        box_.b.position.y = beat < 0.5 ? Math.abs(Math.sin(beat * 6.28)) * 0.08 : 0;
      }
    },
  };
}
