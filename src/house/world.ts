// The house on the screen: light, camera, fingers, and the loop. The page tells it how the duties stand
// (show), what to act out (play, stop) and where the page's own panels are (frame); it answers taps.
import * as THREE from 'three';
import type { PropId, TreasureId } from '../lib/duties.ts';
import type { Plan } from '../lib/plan.ts';
import { Bits, box, bake, ball, clamp, clean, ease, group, mix, Motion, put, weld } from './kit.ts';
import { cat } from './cat.ts';
import { Noise, type Sound } from './noise.ts';
import { rooms } from './rooms.ts';
import { form, GAP, STOREY, type Form } from './form.ts';
import { shell } from './shell.ts';
import { light, season } from './sky.ts';
import { board, things, type Look, type Stage, type Thing } from './things.ts';
import { treasures } from './treasures.ts';

/** A thing of the house, or one of the pinboard's notes. */
export type Slot = PropId | `note:${number}`;
export type Pick = { slot: Slot } | { gift: true } | { house: true } | { nothing: true };
export type Daylight = 'real' | 'day' | 'night';
type Insets = { top: number; right: number; bottom: number; left: number };

const FOV = 24;
const SLOW = 4.6, GLIDE = 9, HELD = 32;
/** Shut, the house shows its corner; open, one looks into the rooms. Both towards the end wall's side. */
const SHUT = { yaw: 0.56, pitch: 0.16, x: 0.3, near: 1.06 };
const OPEN = { yaw: 0.22, pitch: 0.17, x: 0.12, near: 1 };

/** Nothing above it is hidden. */
const shown = (o: THREE.Object3D | null): boolean => !o || (o.visible && shown(o.parent));

export class World {
  readonly motion = new Motion();
  readonly noise = new Noise();
  onpick: (p: Pick) => void = () => {};
  /** The sky's colours, for the page behind the canvas and the words on it. */
  onsky: (s: { top: string; mid: string; low: string; ink: string; night: number }) => void = () => {};
  /** The front has opened or shut. */
  isOpen = false;

  #gl: THREE.WebGLRenderer;
  #scene = new THREE.Scene();
  #cam = new THREE.PerspectiveCamera(FOV, 1, 1, 160);
  #sun = new THREE.DirectionalLight('#fff', 3);
  #air = new THREE.HemisphereLight('#fff', '#fff', 1.3);
  /** From the front, without a shadow: the back of the rooms wants to be seen. */
  #fill = new THREE.DirectionalLight('#fff', 0.5);
  #lamps: THREE.PointLight[] = [];
  #house;
  #home: THREE.Object3D;
  /** They stand in front of the kitchen, so they sink into the ground while somebody looks into a room. */
  #bins: THREE.Object3D;
  #sunk = false;
  #rooms;
  #things = new Map<Slot, Thing>();
  #board;
  #cat;
  #treasures;
  #stage: Stage;
  #bits: Bits[];
  #weather: THREE.Points;
  #clouds: THREE.Object3D[] = [];
  #disc: THREE.Mesh;
  #used = new Set<Slot>();
  #bubbles = new Map<Slot, HTMLElement>();
  #gift: HTMLElement | undefined;
  #size = { w: 1, h: 1 };
  #insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
  /** The house that's built: another one takes another World. */
  readonly form: Form;
  /** What has to fit into the picture, and its middle. */
  #tall: number;
  #wide: number;
  #at: THREE.Vector3;
  #pose;
  #want;
  /** Which end of the block the house stands at: 1 right, -1 left. */
  #end: 1 | -1;
  #zoomed = false;
  #front = 0;
  #light: Daylight = 'real';
  #calm = false;
  #paused = false;
  #frame = 0;
  #last = 0;
  #busy = 0;
  /** How fast the view follows what's wanted: at a finger's heels, gliding after it lets go, or slowly by itself. */
  #pace = SLOW;
  /** The shadows are out of date; how many pictures ago they were drawn. */
  #stale = true;
  #since = 0;
  /** How long pictures took lately while the view was moving, and what came of it. */
  #took: number[] = [];
  #sharp = { ratio: 1, best: 1, before: 0, settled: false };
  #speed = 0;
  #smoke = 0;
  #night = 0;
  #lit = 0;
  #watch: ResizeObserver;
  #ends = new AbortController();

  constructor(readonly canvas: HTMLCanvasElement, options: { still: boolean; plan: Plan }) {
    this.motion.still = options.still;
    clean();
    const f = (this.form = form(options.plan));
    this.#end = f.side;
    this.#tall = f.top + (f.pitched ? 2.1 : 1.56);
    this.#wide = 2 * f.EDGE + 0.82;
    this.#at = new THREE.Vector3(0, f.top / 2 + (f.pitched ? 0.05 : 0.28), 0);
    const shut = this.#shut;
    this.#pose = { yaw: 0.95 * f.side, pitch: 0.1, near: 1.5, at: this.#at.clone() };
    this.#want = { yaw: shut.yaw * f.side, pitch: shut.pitch, near: shut.near, at: this.#at.clone().setX(shut.x * f.side) };
    const gl = (this.#gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }));
    gl.setPixelRatio((this.#sharp.ratio = this.#sharp.best = Math.min(devicePixelRatio, 2)));
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFShadowMap;
    gl.shadowMap.autoUpdate = false;
    gl.toneMapping = THREE.NeutralToneMapping;
    gl.toneMappingExposure = 1.02;
    this.#scene.fog = new THREE.Fog('#def3f3', 44, 105);

    const now = season(Date.now());
    const phone = Math.min(screen.width, screen.height) < 600;
    const street = group(this.#scene);
    this.#bins = group(street);
    const home = (this.#home = group(this.#scene));
    this.#rooms = rooms(home, f, options.plan);
    void this.#rooms.arrange(options.plan.rooms);
    this.#house = shell(this.#scene, home, this.#rooms, f, now, !phone);

    const sun = this.#sun;
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 5;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    const c = sun.shadow.camera;
    (c.left = -f.EDGE - 10), (c.right = f.EDGE + 10), (c.top = f.top + 2.3), (c.bottom = -8), (c.near = 0.5), (c.far = 44);
    sun.target.position.set(0, 3.2, 0);
    this.#fill.position.set(2.5, 5, 14);
    this.#fill.target.position.set(0, 3, 0);
    this.#scene.add(sun, sun.target, this.#air, this.#fill, this.#fill.target);
    // Never more than three: each costs for every point of the picture.
    const spots: [number, number][] = f.storeys === 1 ? [[-f.W / 4, 1.6], [f.W / 4, 1.6]] : f.storeys === 2 && f.cols === 3 ? [[-f.W / 4, STOREY], [f.W / 4, STOREY]] : Array.from({ length: Math.min(3, f.storeys) }, (_, i, { length } = { length: Math.min(3, f.storeys) }) => [0, ((i + 0.65) * f.storeys * STOREY) / length]);
    for (const [x, y] of spots) {
      const l = new THREE.PointLight('#ffc27a', 0, 9, 1.1);
      put(l, x, f.floors[0] + y, 2.7, home);
      this.#lamps.push(l);
    }

    const paper = new Bits(box(0.1, 0.1, 0.03, '#fff', { r: 0.01 }).geometry, new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide }), 320);
    const foam = new Bits(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshStandardMaterial({ roughness: 0.4, transparent: true, opacity: 0.8 }), 160);
    this.#bits = [paper, foam];
    this.#scene.add(paper.mesh, foam.mesh);
    const stage: Stage = (this.#stage = { home, street, bins: this.#bins, motion: this.motion, bits: paper, foam, noise: this.noise, season: () => season(Date.now()), form: f, rooms: this.#rooms });
    for (const t of things(stage, options.plan.washer)) this.#things.set(t.id, t);
    this.#board = board(stage);
    this.#board.things.forEach((t, i) => this.#things.set(`note:${i}`, t));
    this.#cat = cat(stage);
    this.#treasures = treasures(stage);
    // By now everything stands; what belongs together becomes one.
    weld(home);
    weld(street);
    this.#weather = this.#makeWeather(now);
    this.#makeClouds();
    this.#disc = new THREE.Mesh(new THREE.SphereGeometry(1.5, 28, 18), new THREE.MeshBasicMaterial({ color: '#fff3b8', fog: false }));
    this.#scene.add(this.#disc);

    this.#house.front.set(0);
    this.#watch = new ResizeObserver(() => this.#resize());
    this.#watch.observe(canvas.parentElement!);
    this.#resize();
    this.#fingers();
    document.addEventListener('visibilitychange', () => this.#run(), { signal: this.#ends.signal });
    this.daylight('real');
    this.#run();
  }

  destroy() {
    cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    this.#paused = true;
    this.#ends.abort();
    this.#watch.disconnect();
    this.#gl.dispose();
    this.#gl.forceContextLoss();
  }

  // ── What the page says ────────────────────────────────────────────────────────────────────────────
  /** How every duty stands. A thing without one is only furniture; bins without one aren't there. */
  show(looks: Map<Slot, Look>) {
    this.#used = new Set(looks.keys());
    for (const [slot, t] of this.#things) {
      const look = looks.get(slot);
      if (slot.startsWith('note:')) this.#board.pads[Number(slot.slice(5))].set(look);
      else {
        // Bins are only there for somebody who has them to put out.
        if (slot.startsWith('bin-')) t.root.visible = !!look;
        t.set(look ?? { level: 0, due: false, running: false });
      }
    }
    this.#dirty();
  }
  treasure(shown: TreasureId[], waiting: boolean) {
    this.#treasures.show(shown);
    this.#treasures.waiting(waiting);
  }
  bubble(slot: Slot, el: HTMLElement | null) {
    if (el) this.#bubbles.set(slot, el);
    else this.#bubbles.delete(slot);
  }
  giftBubble(el: HTMLElement | null) {
    this.#gift = el ?? undefined;
  }
  frame(insets: Insets) {
    this.#insets = insets;
    this.#lens();
  }
  set calm(v: boolean) {
    this.#calm = v;
    this.#weather.visible = !v;
  }
  set paused(v: boolean) {
    if (v === this.#paused) return;
    this.#paused = v;
    this.#run();
  }
  facade(colour: string, number: string) {
    this.#house.front.colour(colour);
    this.#house.front.number(number);
    this.#dirty();
  }
  /** Whether a duty's thing is in the house: its room may not be. */
  has(slot: Slot) {
    const t = this.#things.get(slot);
    return !!t && (slot.startsWith('bin-') || (!!t.home && shown(t.home)));
  }
  /** Rooms change places; seen from outside with the front open they fly. */
  async arrange(order: Plan['rooms']) {
    if (order.join() === this.#rooms.order.join()) return;
    const fly = this.isOpen;
    this.look();
    this.#cat.away(true);
    if (fly) (await this.motion.wait(0.25), this.noise.play('whoosh'));
    await this.#rooms.arrange(order, fly ? this.motion : undefined);
    this.#house.repaint();
    this.#cat.away(false);
    if (fly) {
      this.noise.play('thud');
      this.#stage.bits.burst({ at: this.form.mid.clone().setZ(2.2), n: 40, colours: ['#ffffff', '#ffd23f', '#ff9ec2', '#7be0d2'], speed: 2.6, spread: 1, pull: 3, life: 1.1, size: 0.8, box: [this.form.W / 2, (this.form.storeys * STOREY) / 2, 0] });
    }
    this.#dirty();
  }
  daylight(mode: Daylight) {
    this.#light = mode;
    const l = light(Date.now(), mode);
    this.#sun.color.set(l.sun);
    this.#sun.intensity = l.power;
    this.#sun.position.copy(l.sunAt);
    this.#air.color.set(l.sky);
    this.#air.groundColor.set(l.ground);
    this.#air.intensity = l.fill * 1.25;
    this.#scene.fog!.color.set(l.low);
    // By night a little warmer than the sky, or the front's colour would drown in blue.
    this.#fill.color.set(l.sky).lerp(new THREE.Color('#ffe2c4'), l.lamps * 0.65);
    this.#lit = l.lamps;
    // A lamp that's off costs as much as one that's on: by day there are none.
    for (const p of this.#lamps) p.visible = l.lamps > 0.01;
    this.#glow();
    this.#rooms.night(l.lamps);
    this.#house.night(l.lamps);
    this.#night = l.night;
    const disc = this.#disc.material as THREE.MeshBasicMaterial;
    disc.color.set(l.height > 0 ? '#fff3b8' : '#f4f1ff');
    // Up in the sky over the roofs, beside the chimney: always somewhere the phone can see it.
    this.#disc.position.set(l.height > 0 ? mix(-7, 7, clamp(l.day)) : 3.6, this.form.top + (l.height > 0 ? 1.3 + l.height * 6 : 4.9), -24);
    this.#disc.scale.setScalar(l.height > 0 ? 1 : 0.8);
    this.onsky({ top: l.top, mid: l.mid, low: l.low, ink: l.ink, night: l.night });
    this.#dirty();
  }
  /** The rooms' lamps, which light the street only once the front is open. */
  #glow() {
    for (const p of this.#lamps) p.intensity = this.#lit * mix(0, 5, Math.max(this.#front, clamp(-Math.cos(this.#pose.yaw) * 2)));
  }
  sound(name: Sound) {
    this.noise.play(name);
  }

  async open(yes: boolean) {
    if (this.isOpen === yes) return;
    this.isOpen = yes;
    if (!this.#zoomed) this.look();
    this.noise.play('creak');
    const from = this.#front;
    const to = yes ? 1 : 0;
    await this.motion.run(1.7, (t) => {
      if (this.isOpen !== yes) return;
      this.#house.front.set((this.#front = mix(from, to, t)));
      this.#glow();
    }, ease.io);
    if (this.isOpen !== yes) return;
    if (!yes) this.noise.play('thud');
  }
  /** Goes near a thing; without one, back to where all of it can be seen. */
  look(slot?: Slot) {
    const t = slot && this.has(slot) ? this.#things.get(slot) : undefined;
    this.#zoomed = !!t;
    this.#sunk = !!slot && !slot.startsWith('bin-');
    this.#pace = SLOW;
    if (t) Object.assign(this.#want, { at: this.#from(t, t.focus), near: t.near * this.#scale, yaw: 0.14 * this.#end, pitch: 0.15 });
    else {
      const h = this.isOpen ? OPEN : this.#shut;
      Object.assign(this.#want, { at: this.#at.clone().setX(h.x * this.#end), near: h.near, yaw: h.yaw * this.#end, pitch: h.pitch });
    }
    this.#dirty();
  }
  /** In the middle of a block there's no corner to see. */
  get #shut() {
    return this.form.free.length ? SHUT : { ...SHUT, yaw: 0.34, x: 0.1 };
  }
  /** A place of a thing's, measured from its room, in the world. */
  #from(t: Thing, at: THREE.Vector3) {
    return t.home ? t.home.localToWorld(at.clone()) : at.clone();
  }
  /** How near a thing is looked at was tried out in a house of three storeys and two rooms; others are nearer or further. */
  get #scale() {
    return this.#span(9.3, 6.7) / this.#span(this.#tall, this.#wide);
  }
  /** The page hears when the view goes near or back out. */
  onzoom: (near: boolean) => void = () => {};
  get zoomed() {
    return this.#zoomed;
  }
  async play(slot: Slot) {
    const t = this.#things.get(slot);
    if (!t || !this.has(slot)) return;
    if (!this.isOpen && !slot.startsWith('bin-')) await this.open(true);
    this.look(slot);
    await this.motion.wait(0.45);
    this.#cat.look(this.#from(t, t.anchor).y);
    await t.play();
  }
  async stop(slot: Slot) {
    await this.#things.get(slot)?.stop?.();
  }
  async openGift(id: TreasureId) {
    this.#want.at.set(0.9, 1.9, 2.9);
    this.#pace = SLOW;
    this.#want.near = 0.55 * this.#scale;
    this.#want.yaw = 0.05;
    this.#zoomed = true;
    await this.motion.wait(0.5);
    const p = this.#treasures.open(id);
    await this.motion.wait(0.9);
    this.look();
    await p;
  }
  /** All done: the house is pleased. */
  async cheer() {
    const home = this.#home;
    this.noise.play('tada');
    const colours = ['#ff5d8f', '#ffd23f', '#5de0ff', '#8dff7a', '#ffffff', '#c08cff'];
    for (let i = 0; i < 4; i++) {
      this.#stage.bits.burst({ at: this.form.chimney.clone().add(new THREE.Vector3(0, 0.3, 0.2)), n: 46, colours, speed: 5.2, dir: [0.35, 1.1, 0.5], spread: 0.55, pull: 4.4, life: 2.6, size: 1.25 });
      void this.motion.run(0.42, (t) => {
        const q = Math.sin(t * Math.PI * 2) * 0.035 * (1 - i * 0.2);
        home.scale.set(1 - q * 0.6, 1 + q, 1);
        home.position.y = Math.max(0, Math.sin(t * Math.PI)) * 0.16 * (1 - i * 0.25);
      }, ease.line).then(() => (home.scale.set(1, 1, 1), (home.position.y = 0)));
      await this.motion.wait(0.46);
    }
  }

  // ── The picture ───────────────────────────────────────────────────────────────────────────────────
  #makeWeather(now: string) {
    const n = 420;
    const p = new Float32Array(n * 3);
    const r = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      p.set([(Math.random() - 0.5) * 34, Math.random() * 15, -9 + Math.random() * 19], i * 3);
      r[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('r', new THREE.BufferAttribute(r, 1));
    const look = { winter: ['#ffffff', 0.55, 0.075, 1], spring: ['#ffb3cf', 0.5, 0.085, 0.3], summer: ['#fff27a', -0.05, 0.075, 0.22], autumn: ['#ee8a33', 0.75, 0.12, 0.35] }[now] as [string, number, number, number];
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { side: { value: this.form.side }, t: { value: 0 }, colour: { value: new THREE.Color(look[0]) }, fall: { value: look[1] }, size: { value: look[2] }, some: { value: look[3] }, scale: { value: 1 }, glow: { value: now === 'summer' ? 1 : 0 }, night: { value: 0 } },
      // Nothing falls through the roofs: the blocks are left out, the gaps between them aren't.
      vertexShader: `attribute float r; uniform float side, t, fall, size, scale, some, glow, night; varying float a;
        void main() { vec3 p = position; float v = fall * (0.6 + r);
          p.y = mod(p.y - t * v, 15.0); p.x += sin(t * (0.5 + r) + r * 40.0) * 0.6; p.z += cos(t * 0.4 + r * 25.0) * 0.4;
          bool house = mod(p.x * side - ${this.form.R.toFixed(2)}, ${(this.form.BLOCK + GAP).toFixed(2)}) > ${GAP.toFixed(2)} && abs(p.z) < 2.15 && p.y < ${this.form.top.toFixed(2)} - ${this.form.pitched ? 'abs(p.z) * 0.9' : '0.0'};
          a = (r < some ? 1.0 : 0.0) * (house ? 0.0 : 1.0) * smoothstep(0.0, 0.5, p.y) * smoothstep(15.0, 13.5, p.y);
          if (glow > 0.5) { p.y = mod(position.y, 3.0) + sin(t + r * 60.0) * 0.4 + 0.5; a *= night * max(0.0, sin(t * 1.7 + r * 90.0)); }
          vec4 q = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * q; gl_PointSize = a > 0.0 ? size * (0.6 + r * 0.8) * scale / -q.z : 0.0; }`,
      fragmentShader: `uniform vec3 colour; varying float a; void main() { float d = length(gl_PointCoord - 0.5); if (d > 0.5 || a < 0.01) discard; gl_FragColor = vec4(colour, a * smoothstep(0.5, 0.3, d) * 0.95); }`,
    });
    const w = new THREE.Points(g, m);
    w.frustumCulled = false;
    this.#scene.add(w);
    return w;
  }
  #makeClouds() {
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0.92, fog: false });
    for (const [x, y, z, s] of [[-5, 12.6, -18, 1.1], [4.5, 11.2, -20, 1.3], [16, 12.5, -20, 1.6], [-18, 11.4, -21, 1.7], [29, 11, -22, 1.4], [-31, 12.4, -22, 1.5]] as const) {
      const g = group(this.#scene, x, y, z);
      for (const [a, b, r] of [[0, 0, 0.8], [0.9, -0.12, 0.58], [-0.9, -0.15, 0.62], [0.4, 0.38, 0.55], [-1.5, -0.3, 0.36], [1.5, -0.3, 0.36]] as const) put(ball(r, '#fff'), a, b, 0, g);
      const one = bake(g)!;
      one.material = m;
      one.castShadow = one.receiveShadow = false;
      g.scale.set(s, s * 0.8, s * 0.6);
      g.userData.x = x;
      this.#clouds.push(g);
    }
  }
  #resize() {
    const box = this.canvas.parentElement!.getBoundingClientRect();
    if (!box.width || !box.height) return;
    this.#size = { w: Math.round(box.width), h: Math.round(box.height) };
    this.#gl.setSize(this.#size.w, this.#size.h, false);
    this.#cam.aspect = this.#size.w / this.#size.h;
    this.#lens();
    this.#draw();
  }
  /** The middle of what's free of panels is the middle of the picture. */
  #lens() {
    const { w, h } = this.#size;
    const i = this.#insets;
    this.#cam.setViewOffset(w, h, (i.right - i.left) / 2, (i.bottom - i.top) / 2, w, h);
    (this.#weather.material as THREE.ShaderMaterial).uniforms.scale.value = (h * this.#gl.getPixelRatio()) / (2 * Math.tan((FOV * Math.PI) / 360));
    this.#dirty();
  }
  #dirty() {
    this.#busy = 0.4;
    this.#stale = true;
  }
  /** How far away something so tall and wide just fits between the panels. */
  #span(tall: number, wide: number) {
    const { w, h } = this.#size;
    const i = this.#insets;
    const half = Math.tan((FOV * Math.PI) / 360);
    const freeH = Math.max(120, h - i.top - i.bottom) / h;
    const freeW = Math.max(120, w - i.left - i.right) / w;
    return Math.max(tall / (2 * half * freeH), wide / (2 * half * this.#cam.aspect * freeW));
  }
  /** How far the view still is from where it wants to be. */
  #off = 0;
  #place(dt: number) {
    const p = this.#pose, q = this.#want;
    const k = this.motion.still ? 1 : 1 - Math.exp(-dt * this.#pace);
    p.yaw += (q.yaw - p.yaw) * k;
    p.pitch += (q.pitch - p.pitch) * k;
    p.near += (q.near - p.near) * k;
    p.at.lerp(q.at, k);
    const deep = this.#sunk && this.#zoomed ? -1.45 : 0;
    const b = this.#bins.position;
    if (Math.abs(deep - b.y) > 0.001) {
      b.y = Math.abs(deep - b.y) < 0.01 ? deep : b.y + (deep - b.y) * (1 - Math.exp(-dt * 7));
      this.#stale = true;
    }
    const far = this.#span(this.#tall, this.#wide) * p.near + 1.8;
    this.#cam.position.set(p.at.x + Math.sin(p.yaw) * Math.cos(p.pitch) * far, p.at.y + Math.sin(p.pitch) * far, p.at.z + Math.cos(p.yaw) * Math.cos(p.pitch) * far);
    this.#cam.lookAt(p.at);
    // The soft light walks along, and what stands between the eye and the house makes way.
    this.#fill.position.set(Math.sin(p.yaw + 0.18) * 14, 5, Math.cos(p.yaw + 0.18) * 14);
    this.#fill.intensity = mix(1.5, 1.05, this.#lit) * (1 + 0.75 * clamp(1.1 - Math.cos(p.yaw)));
    if (this.#house.walk(Math.max(0, p.yaw * this.#end))) this.#stale = true;
    this.#glow();
    this.#off = Math.abs(q.yaw - p.yaw) + Math.abs(q.pitch - p.pitch) + Math.abs(q.near - p.near) + q.at.distanceTo(p.at);
    return this.#off > 0.004;
  }
  #v = new THREE.Vector3();
  #pin(el: HTMLElement, at: THREE.Vector3, shown: boolean) {
    const p = this.#v.copy(at).project(this.#cam);
    const { w, h } = this.#size;
    const x = ((p.x + 1) / 2) * w;
    const y = ((1 - p.y) / 2) * h;
    const seen = shown && p.z < 1 && x > -20 && x < w + 20 && y > this.#insets.top - 10 && y < h - this.#insets.bottom + 6;
    el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    el.toggleAttribute('data-off', !seen);
  }
  #run() {
    cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    if (document.hidden || this.#paused) return;
    this.#last = performance.now();
    const loop = (now: number) => {
      this.#frame = requestAnimationFrame(loop);
      const moving = this.motion.busy || this.#busy > 0 || !!this.#held.size;
      // While only the snow falls, thirty pictures a second do; at rest under "calm", hardly any.
      const gap = moving ? 0 : this.#calm || this.motion.still ? 250 : 31;
      if (now - this.#last < gap) return;
      const dt = Math.min(0.05, (now - this.#last) / 1000);
      if (moving) this.#clock(now - this.#last);
      else if (this.#took.length) this.#judge();
      this.#last = now;
      this.#step(dt);
    };
    this.#frame = requestAnimationFrame(loop);
  }
  #clock(ms: number) {
    if (ms < 200 && this.#took.length < 240) this.#took.push(ms);
  }
  /** At rest after a move: a phone that can't keep up gets a slightly softer picture, if that helps it. */
  #judge() {
    const list = this.#took.sort((a, b) => a - b);
    this.#took = [];
    const s = this.#sharp;
    if (s.settled || list.length < 45) return;
    const usual = list[Math.floor(list.length * 0.7)];
    if (s.before && usual > s.before * 0.88) {
      // It didn't: something else sets the pace (saving battery, for one). Sharp again, for good.
      s.ratio = s.best;
      s.settled = true;
    } else if (usual > 21 && s.ratio > 1.25) {
      s.before = usual;
      s.ratio = Math.max(1.25, s.ratio - 0.4);
    } else return;
    this.#gl.setPixelRatio(s.ratio);
    this.#lens();
  }
  #step(dt: number) {
    this.#busy -= dt;
    this.motion.tick(dt);
    const t = this.motion.now;
    if (this.#place(dt)) this.#busy = Math.max(this.#busy, 0.1);
    const alive = !this.#calm && !this.motion.still;
    for (const q of this.#things.values()) q.tick?.(alive ? t : 0, alive || this.motion.busy ? dt : 0);
    if (alive) {
      this.#cat.tick(t, dt);
      this.#treasures.tick(t, dt);
      this.#rooms.mobile.rotation.y = t * 0.5;
      this.#rooms.lamps.forEach((l, i) => (l.rotation.z = Math.sin(t * 0.9 + i) * 0.025));
      const u = (this.#weather.material as THREE.ShaderMaterial).uniforms;
      u.t.value = t;
      u.night.value = this.#night;
      for (const c of this.#clouds) c.position.x = c.userData.x + Math.sin(t * 0.03 + c.userData.x) * 2.2;
      if ((this.#smoke -= dt) < 0) {
        this.#smoke = 0.7;
        this.#stage.foam.burst({ at: this.form.chimney.clone().add(new THREE.Vector3(0, 0.1, 0)), n: 1, colours: ['#ffffff'], speed: 0.6, dir: [0.35, 1, 0], spread: 0.12, pull: -0.25, drag: 0.4, life: 3.4, size: 2, grow: true });
      }
    }
    for (const b of this.#bits) b.tick(dt);
    this.#draw();
  }
  #draw() {
    // Turning the view changes no shadow, so while it turns they're left alone, but for a scene (or scenery that
    // sinks), and then every third time. That's half of all the work in a picture.
    const turning = this.#held.size > 0 || this.#off > 0.02;
    const every = turning ? (this.motion.busy || this.#stale ? 3 : Infinity) : this.motion.busy ? 1 : 4;
    if (++this.#since >= every) {
      this.#since = 0;
      this.#stale = false;
      this.#gl.shadowMap.needsUpdate = true;
    }
    this.#gl.render(this.#scene, this.#cam);
    for (const [slot, el] of this.#bubbles) {
      const t = this.#things.get(slot)!;
      this.#pin(el, this.#from(t, t.anchor), !this.#behind && this.has(slot) && (slot.startsWith('bin-') || this.#front > 0.8));
    }
    if (this.#gift) this.#pin(this.#gift, new THREE.Vector3(1.05, 1.0, 2.95), !this.#behind);
  }
  /** The eye is behind the house, or beside it: nothing in the rooms can be tapped through the wall. */
  get #behind() {
    return Math.cos(this.#pose.yaw) < 0.25;
  }

  // ── Fingers ───────────────────────────────────────────────────────────────────────────────────────
  #held = new Map<number, { x: number; y: number }>();
  #fingers() {
    const el = this.canvas;
    const o = { signal: this.#ends.signal };
    let far = 0;
    let gap = 0;
    let from = { x: 0, y: 0, at: 0 };
    let several = false;
    let moved = 0;
    const turn = (dx: number) => {
      const k = 0.0062 * (this.#zoomed ? 0.6 : 1);
      // All the way round, but not through the neighbours: from their side to the garden and a bit further.
      this.#want.yaw = clamp((this.#want.yaw - dx * k) * this.#end, -0.85, (this.#zoomed && this.isOpen) || this.form.right ? 0.95 : 3.7) * this.#end;
    };
    el.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      this.noise.wake();
      try {
        el.setPointerCapture(e.pointerId);
      } catch {}
      this.#held.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.#held.size === 1) (far = 0), (several = false), (from = { x: e.clientX, y: e.clientY, at: performance.now() });
      else (several = true), (gap = 0);
    }, o);
    el.addEventListener('pointermove', (e) => {
      const was = this.#held.get(e.pointerId);
      if (!was) return;
      const dx = e.clientX - was.x, dy = e.clientY - was.y;
      this.#held.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.#held.size > 1) {
        const [a, b] = [...this.#held.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (gap) this.#zoom(gap / d);
        gap = d;
        return;
      }
      far = Math.max(far, Math.hypot(e.clientX - from.x, e.clientY - from.y));
      if (far < 7) return;
      // The view is under the finger; how fast it goes is remembered for the moment it lets go.
      this.#pace = HELD;
      const ms = Math.max(1, e.timeStamp - moved);
      moved = e.timeStamp;
      this.#speed += (dx / ms - this.#speed) * Math.min(1, ms / 40);
      const k = 0.0062 * (this.#zoomed ? 0.6 : 1);
      turn(dx);
      this.#want.pitch = clamp(this.#want.pitch + dy * k * 0.7, 0.02, 0.75);
      // Near something, a finger also moves along it.
      if (this.#want.near < 0.9) {
        const near = this.#want.near / this.#scale;
        const half = this.form.W / 2 - 0.2;
        this.#want.at.x = clamp(this.#want.at.x - dx * 0.006 * near, -half, half);
        this.#want.at.y = clamp(this.#want.at.y + dy * 0.012 * near, 0.6, this.form.top);
      }
    }, o);
    const up = (e: PointerEvent) => {
      if (!this.#held.delete(e.pointerId)) return;
      gap = 0;
      this.#dirty();
      if (!this.#held.size && !several && far >= 7) {
        // Let go in the swing, it glides on a little; held still first, it stays.
        this.#pace = GLIDE;
        if (e.timeStamp - moved < 60) turn(clamp(this.#speed, -2.5, 2.5) * 110);
      }
      this.#speed = 0;
      if (e.type === 'pointercancel' || several || far >= 7 || performance.now() - from.at > 600) return;
      this.#tap(e.clientX, e.clientY);
    };
    el.addEventListener('pointerup', up, o);
    el.addEventListener('pointercancel', up, o);
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.#zoom(Math.exp(clamp(e.deltaY, -60, 60) * 0.0032));
    }, { ...o, passive: false });
  }
  #zoom(by: number) {
    this.#pace = this.#held.size ? HELD : GLIDE;
    this.#want.near = clamp(this.#want.near * by, 0.32 * this.#scale, 1.25);
    // Going back out, the whole house comes back to the middle.
    if (by > 1) this.#want.at.lerp(this.#at, clamp((by - 1) * 3));
    const near = this.#want.near < 0.88;
    if (near !== this.#zoomed) this.onzoom((this.#zoomed = near));
    this.#dirty();
  }
  #tap(x: number, y: number) {
    const b = this.canvas.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((x - b.left) / b.width) * 2 - 1, 1 - ((y - b.top) / b.height) * 2), this.#cam);
    const nearest = (list: THREE.Object3D[]) => ray.intersectObjects(list.filter((o) => shown(o.parent)), false)[0]?.distance ?? Infinity;
    const best = { d: Infinity, run: () => {} };
    const offer = (d: number, run: () => void) => d < best.d && ((best.d = d), (best.run = run));
    if (this.#treasures.gift.root.visible) offer(nearest([this.#treasures.gift.touch]), () => this.onpick({ gift: true }));
    for (const q of this.#treasures.list.values()) if (q.root.visible) offer(nearest(q.hits), () => void q.trick());
    const inside = this.isOpen && !this.#behind;
    for (const [slot, t] of this.#things) {
      if (!t.root.visible || (!inside && !slot.startsWith('bin-'))) continue;
      if (slot.startsWith('note:') && !this.#used.has(slot)) continue;
      if (slot.startsWith('bin-') && this.#bins.position.y < -0.5) continue;
      offer(nearest(t.hits), () => this.onpick({ slot }));
    }
    if (inside) offer(nearest([this.#cat.touch]) - 0.4, () => void this.#cat.pet());
    if (best.d < Infinity) return best.run();
    // The house as a whole.
    const hull = new THREE.Box3(new THREE.Vector3(-this.form.EDGE, 0, -1.9), new THREE.Vector3(this.form.EDGE, this.form.top, 2));
    this.onpick(ray.ray.intersectsBox(hull) ? { house: true } : { nothing: true });
  }
  /** For the tests: where a thing is on the screen. */
  where(slot: Slot) {
    const p = this.#things.get(slot)!.hits[0].getWorldPosition(new THREE.Vector3()).project(this.#cam);
    const b = this.canvas.getBoundingClientRect();
    return { x: b.left + ((p.x + 1) / 2) * b.width, y: b.top + ((1 - p.y) / 2) * b.height };
  }
  get stats() {
    return { calls: this.#gl.info.render.calls, triangles: this.#gl.info.render.triangles };
  }
}
