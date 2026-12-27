// The building blocks of the house: painted wooden parts, tweens, and little bits that fly about.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type V3 = [number, number, number];
export const v3 = (p: V3) => new THREE.Vector3(...p);

const paints = new Map<string, THREE.MeshStandardMaterial>();
type Finish = { glow?: number; rough?: number; metal?: number; alpha?: number };
/** One material per colour and finish: shared, so never change one in place (`own` makes a private copy). */
export function paint(colour: THREE.ColorRepresentation, f: Finish = {}) {
  const key = `${new THREE.Color(colour).getHexString()}|${f.glow ?? 0}|${f.rough ?? ''}|${f.metal ?? 0}|${f.alpha ?? 1}`;
  let m = paints.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: colour, roughness: f.rough ?? 0.78, metalness: f.metal ?? 0 });
    if (f.glow) (m.emissive.set(colour), (m.emissiveIntensity = f.glow));
    if (f.alpha !== undefined && f.alpha < 1) (m.transparent = true), (m.opacity = f.alpha), (m.depthWrite = false);
    paints.set(key, m);
  }
  return m;
}
export const own = (mesh: THREE.Mesh) => (mesh.material = (mesh.material as THREE.MeshStandardMaterial).clone());

const shapes = new Map<string, THREE.BufferGeometry>();
function shape(key: string, make: () => THREE.BufferGeometry) {
  let g = shapes.get(key);
  if (!g) shapes.set(key, (g = make()));
  return g;
}
function mesh(g: THREE.BufferGeometry, c: THREE.ColorRepresentation, f?: Finish) {
  const m = new THREE.Mesh(g, paint(c, f));
  m.castShadow = !(f?.alpha && f.alpha < 1);
  m.receiveShadow = true;
  return m;
}
/** A box with softened edges, its origin in the middle. */
export function box(w: number, h: number, d: number, c: THREE.ColorRepresentation, f?: Finish & { r?: number }) {
  const r = Math.min(f?.r ?? 0.03, w / 2.01, h / 2.01, d / 2.01);
  return mesh(shape(`b${w}|${h}|${d}|${r}`, () => new RoundedBoxGeometry(w, h, d, 2, r)), c, f);
}
export const cyl = (top: number, bottom: number, h: number, c: THREE.ColorRepresentation, f?: Finish & { n?: number }) =>
  mesh(shape(`c${top}|${bottom}|${h}|${f?.n ?? 20}`, () => new THREE.CylinderGeometry(top, bottom, h, f?.n ?? 20)), c, f);
export const ball = (r: number, c: THREE.ColorRepresentation, f?: Finish) => mesh(shape(`s${r}`, () => new THREE.SphereGeometry(r, 18, 12)), c, f);
export const ring = (r: number, tube: number, c: THREE.ColorRepresentation, f?: Finish & { arc?: number }) =>
  mesh(shape(`t${r}|${tube}|${f?.arc ?? 0}`, () => new THREE.TorusGeometry(r, tube, 8, 24, f?.arc ?? Math.PI * 2)), c, f);
export const cone = (r: number, h: number, c: THREE.ColorRepresentation, n = 18) => mesh(shape(`k${r}|${h}|${n}`, () => new THREE.ConeGeometry(r, h, n)), c);

export function put<T extends THREE.Object3D>(o: T, x: number, y: number, z: number, parent?: THREE.Object3D): T {
  o.position.set(x, y, z);
  parent?.add(o);
  return o;
}
export function group(parent?: THREE.Object3D, x = 0, y = 0, z = 0) {
  return put(new THREE.Group(), x, y, z, parent);
}
/** An unseen box that takes the taps for something fiddly. */
export function hit(w: number, h: number, d: number, x: number, y: number, z: number, parent: THREE.Object3D) {
  const m = new THREE.Mesh(shape(`h${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d)), paint('#f0f'));
  m.visible = false;
  return put(m, x, y, z, parent);
}

/** A flat shape pushed through, with holes: walls with windows. Its texture runs in metres. */
export function slab(points: [number, number][], depth: number, material: THREE.Material, holes: [number, number, number, number][] = []) {
  const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const [x, y, w, h] of holes) {
    s.holes.push(new THREE.Path([[x, y], [x, y + h], [x + w, y + h], [x + w, y]].map(([a, b]) => new THREE.Vector2(a, b))));
  }
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }), material);
  m.castShadow = m.receiveShadow = true;
  return m;
}
export const rect = (x: number, y: number, w: number, h: number): [number, number][] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

/** A picture drawn here and repeated every `size` metres. */
export function pattern(px: number, size: number, draw: (g: CanvasRenderingContext2D, px: number) => void) {
  const c = document.createElement('canvas');
  c.width = c.height = px;
  draw(c.getContext('2d')!, px);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / size, 1 / size);
  t.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 });
}

/** Everything still in a group as one mesh with painted corners: one draw instead of hundreds. */
export function bake(g: THREE.Object3D) {
  g.updateMatrixWorld(true);
  const back = g.matrixWorld.clone().invert();
  const parts: THREE.BufferGeometry[] = [];
  const gone: THREE.Mesh[] = [];
  g.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh || !o.visible) return;
    const m = o.material as THREE.MeshStandardMaterial;
    if (Array.isArray(o.material) || m.map || m.transparent || m.emissiveIntensity !== 1 || m.emissive.getHex()) return;
    let q: THREE.BufferGeometry = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const name of Object.keys(q.attributes)) if (name !== 'position' && name !== 'normal') q.deleteAttribute(name);
    q.applyMatrix4(back.clone().multiply(o.matrixWorld));
    const n = q.attributes.position.count;
    const colours = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) m.color.toArray(colours, i * 3);
    q.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    parts.push(q);
    gone.push(o);
  });
  if (!parts.length) return;
  for (const o of gone) o.removeFromParent();
  const one = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
  one.castShadow = one.receiveShadow = true;
  g.add(one);
  return one;
}

/** A part that moves by itself although it has no group of its own: weld leaves it alone. */
export const keep = <T extends THREE.Object3D>(o: T) => ((o.userData.keep = true), o);
const welds = new Map<string, THREE.MeshStandardMaterial>();
const stock = new Set<THREE.Material>();
/** Another house is about to be built: nothing of the last one is held on to. */
export function clean() {
  for (const m of [paints, shapes, welds, stock]) m.clear();
}
/** Parts that lie in the same group move together, so each group draws as one mesh per finish. On a phone it's
 *  the number of draws that costs, not the triangles. Groups stay as they are; so does what's kept, sees through,
 *  glows, has parts of its own or a material that isn't from `paint`. */
export function weld(root: THREE.Object3D) {
  if (stock.size !== paints.size) for (const m of paints.values()) stock.add(m);
  const nodes: THREE.Object3D[] = [];
  root.traverse((o) => void (o instanceof THREE.Mesh || nodes.push(o)));
  for (const node of nodes) {
    const sorts = new Map<string, THREE.Mesh[]>();
    for (const o of node.children) {
      if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh || !o.visible || o.userData.keep || o.children.length) continue;
      const m = o.material as THREE.MeshStandardMaterial;
      if (!stock.has(m) || m.transparent || m.emissive.getHex()) continue;
      const key = `${m.roughness}|${m.metalness}|${o.castShadow}`;
      sorts.set(key, [...(sorts.get(key) ?? []), o]);
    }
    for (const [key, list] of sorts) {
      if (list.length < 2) continue;
      const parts = list.map((o) => {
        o.updateMatrix();
        const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        for (const name of Object.keys(q.attributes)) if (name !== 'position' && name !== 'normal') q.deleteAttribute(name);
        q.applyMatrix4(o.matrix);
        const colours = new Float32Array(q.attributes.position.count * 3);
        const c = (o.material as THREE.MeshStandardMaterial).color;
        for (let i = 0; i < colours.length; i += 3) c.toArray(colours, i);
        q.setAttribute('color', new THREE.BufferAttribute(colours, 3));
        o.removeFromParent();
        return q;
      });
      const [rough, metal] = key.split('|').map(Number);
      const finish = `${rough}|${metal}`;
      if (!welds.has(finish)) welds.set(finish, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal }));
      const one = new THREE.Mesh(mergeGeometries(parts), welds.get(finish)!);
      one.castShadow = list[0].castShadow;
      one.receiveShadow = true;
      node.add(one);
    }
  }
}

export const ease = {
  io: (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
  out: (t: number) => 1 - (1 - t) ** 3,
  in: (t: number) => t ** 3,
  line: (t: number) => t,
  back: (t: number) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2,
  bounce: (t: number) => {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  },
};
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n));

type Tween = { from: number; time: number; step: (t: number) => void; curve: (t: number) => number; done: () => void };
/** Everything that moves for a while. Time is the house's own: it stands still while nobody looks. */
export class Motion {
  now = 0;
  /** Under reduced motion everything arrives at once. */
  still = false;
  #list: Tween[] = [];

  run(time: number, step: (t: number) => void, curve = ease.io, delay = 0) {
    return new Promise<void>((done) => this.#list.push({ from: this.now + (this.still ? 0 : delay), time: this.still ? 0 : time, step, curve, done }));
  }
  wait(time: number) {
    return this.run(time, () => {});
  }
  tick(dt: number) {
    this.now += dt;
    const over: Tween[] = [];
    this.#list = this.#list.filter((w) => {
      if (this.now < w.from) return true;
      const t = w.time ? Math.min(1, (this.now - w.from) / w.time) : 1;
      w.step(w.curve(t));
      if (t < 1) return true;
      over.push(w);
      return false;
    });
    for (const w of over) w.done();
  }
  get busy() {
    return this.#list.length > 0;
  }

  /** Something thrown from where it is to somewhere, in an arc, turning on the way. */
  throw(o: THREE.Object3D, to: THREE.Vector3, high: number, time: number, delay = 0, turns = 1) {
    let from: THREE.Vector3 | undefined;
    let turn = 0;
    return this.run(time, (t) => {
      if (!from) (from = o.position.clone()), (turn = o.rotation.z);
      o.position.lerpVectors(from, to, t);
      o.position.y += Math.sin(Math.PI * t) * high;
      o.rotation.z = turn + turns * Math.PI * 2 * t;
    }, ease.line, delay);
  }
  /** A squash and a stretch: something noticed the tap. */
  hop(o: THREE.Object3D, high = 0.12, time = 0.45) {
    const y = o.userData.restY ?? (o.userData.restY = o.position.y);
    return this.run(time, (t) => {
      const up = Math.sin(Math.PI * t);
      o.position.y = y + up * high;
      const s = 1 + Math.sin(Math.PI * 2 * t) * 0.09;
      o.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
      if (t === 1) o.scale.set(1, 1, 1);
    }, ease.line);
  }
}

type Bit = { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Vector3; w: THREE.Vector3; life: number; age: number; size: number; pull: number; drag: number; grow: boolean };
export type Burst = {
  at: THREE.Vector3; n: number; colours: string[]; speed?: number; dir?: V3; spread?: number; pull?: number; drag?: number;
  life?: number; size?: number; grow?: boolean; box?: V3;
};
/** Small pieces that fly and vanish: confetti, leaves, foam, steam. */
export class Bits {
  readonly mesh: THREE.InstancedMesh;
  #bits: (Bit | undefined)[];
  #next = 0;
  #live = 0;
  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, readonly max: number) {
    this.mesh = new THREE.InstancedMesh(geometry, material, max);
    this.mesh.frustumCulled = false;
    this.#bits = Array.from({ length: max });
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    const white = new THREE.Color('#fff');
    for (let i = 0; i < max; i++) (this.mesh.setMatrixAt(i, zero), this.mesh.setColorAt(i, white));
    this.mesh.visible = false;
  }
  burst(b: Burst) {
    const c = new THREE.Color();
    const any = (n: number) => (Math.random() - 0.5) * 2 * n;
    for (let k = 0; k < b.n; k++) {
      const i = this.#next;
      this.#next = (this.#next + 1) % this.max;
      const s = b.speed ?? 2;
      const w = b.spread ?? 1;
      const [dx, dy, dz] = b.dir ?? [0, 1, 0];
      const [bx, by, bz] = b.box ?? [0, 0, 0];
      this.#bits[i] = {
        p: b.at.clone().add(new THREE.Vector3(any(bx), any(by), any(bz))),
        v: new THREE.Vector3(dx + any(w), dy + any(w), dz + any(w)).multiplyScalar(s * (0.5 + Math.random() * 0.7)),
        r: new THREE.Vector3(any(3), any(3), any(3)), w: new THREE.Vector3(any(9), any(9), any(9)),
        life: (b.life ?? 1.4) * (0.7 + Math.random() * 0.6), age: 0, size: (b.size ?? 1) * (0.6 + Math.random() * 0.8),
        pull: b.pull ?? 5, drag: b.drag ?? 1.2, grow: !!b.grow,
      };
      this.mesh.setColorAt(i, c.set(b.colours[Math.floor(Math.random() * b.colours.length)]));
    }
    this.mesh.instanceColor!.needsUpdate = true;
    this.#live = 1;
    this.mesh.visible = true;
  }
  #o = new THREE.Object3D();
  tick(dt: number) {
    if (!this.#live) return;
    let live = 0;
    for (let i = 0; i < this.max; i++) {
      const b = this.#bits[i];
      if (!b) continue;
      b.age += dt;
      const t = b.age / b.life;
      if (t >= 1) this.#bits[i] = undefined;
      else live++;
      b.v.y -= b.pull * dt;
      b.v.multiplyScalar(Math.exp(-b.drag * dt));
      b.p.addScaledVector(b.v, dt);
      this.#o.position.copy(b.p);
      this.#o.rotation.set(b.r.x + b.w.x * b.age, b.r.y + b.w.y * b.age, b.r.z + b.w.z * b.age);
      this.#o.scale.setScalar(t >= 1 ? 0 : b.size * (b.grow ? (0.35 + t) * Math.min(1, (1 - t) * 3) : Math.min(1, t * 12, (1 - t) * 4)));
      this.#o.updateMatrix();
      this.mesh.setMatrixAt(i, this.#o.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.#live = live;
    this.mesh.visible = live > 0;
  }
}
