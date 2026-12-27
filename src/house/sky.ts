// The light over the street, from the device's own clock: where the sun stands on this day of the year
// at about the middle of Germany (nobody is asked for a place), and the colours that go with it.
import * as THREE from 'three';

export type Season = 'winter' | 'spring' | 'summer' | 'autumn';
export const season = (t: number): Season => (['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'] as const)[new Date(t).getMonth()];

/** Sine of the sun's height, and how far through the day it is (0 at sunrise, 1 at sunset). */
export function sun(t: number) {
  const d = new Date(t);
  const day = (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 1)) / 86400e3;
  const tilt = -0.409 * Math.cos((2 * Math.PI * (day + 10)) / 365);
  const north = 0.89;
  const hour = d.getUTCHours() + d.getUTCMinutes() / 60 + 0.66;
  const h = Math.sin(north) * Math.sin(tilt) + Math.cos(north) * Math.cos(tilt) * Math.cos(((hour - 12) * Math.PI) / 12);
  const half = (Math.acos(Math.max(-1, Math.min(1, -Math.tan(north) * Math.tan(tilt)))) * 12) / Math.PI;
  return { height: h, day: (hour - (12 - half)) / (2 * half) };
}

type Look = { at: number; top: string; mid: string; low: string; sun: string; power: number; sky: string; ground: string; fill: number; lamps: number; ink: string };
const LOOKS: Look[] = [
  { at: -0.3, top: '#141c46', mid: '#26306b', low: '#4a4a8c', sun: '#9fb4ff', power: 0.75, sky: '#6f80d8', ground: '#2c2f5c', fill: 0.85, lamps: 1, ink: '#ffffff' },
  { at: -0.09, top: '#2b2f73', mid: '#6b4f9c', low: '#f08a7b', sun: '#c7b3ff', power: 0.8, sky: '#9a8be0', ground: '#4d3f72', fill: 1.0, lamps: 1, ink: '#ffffff' },
  { at: 0.05, top: '#4d6fc4', mid: '#e79aa6', low: '#ffc27a', sun: '#ffb070', power: 2.3, sky: '#c9b8e8', ground: '#8a6a6a', fill: 1.2, lamps: 0.65, ink: '#ffffff' },
  { at: 0.2, top: '#57aeea', mid: '#a5d8f3', low: '#ffe3b0', sun: '#ffdfae', power: 3.0, sky: '#cfe6ff', ground: '#a8a184', fill: 1.35, lamps: 0.12, ink: '#0c2440' },
  { at: 0.5, top: '#4fb4f2', mid: '#97d7f7', low: '#def3f3', sun: '#fff2d8', power: 3.2, sky: '#d8edff', ground: '#aab38c', fill: 1.4, lamps: 0, ink: '#0c2440' },
];

export type Light = Omit<Look, 'at' | 'ink'> & { ink: string; sunAt: THREE.Vector3; night: number; height: number; day: number };
const lerp = (a: string, b: string, t: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;

export function light(t: number, mode: 'real' | 'day' | 'night' = 'real'): Light {
  let { height, day } = sun(t);
  if (mode === 'day') (height = 0.6), (day = 0.38);
  if (mode === 'night') (height = -0.4), (day = -0.3);
  const i = Math.max(1, LOOKS.findIndex((l) => l.at >= height));
  const b = height > 0.5 ? LOOKS.at(-1)! : LOOKS[i];
  const a = height > 0.5 ? b : LOOKS[i - 1];
  const k = b === a ? 1 : Math.max(0, Math.min(1, (height - a.at) / (b.at - a.at)));
  const n = (x: number, y: number) => x + (y - x) * k;
  // The sun wanders from the left to the right in front of the house, never behind it: the rooms want light.
  const along = height > -0.05 ? Math.max(0, Math.min(1, day)) : 0.3;
  return {
    top: lerp(a.top, b.top, k), mid: lerp(a.mid, b.mid, k), low: lerp(a.low, b.low, k), sun: lerp(a.sun, b.sun, k),
    sky: lerp(a.sky, b.sky, k), ground: lerp(a.ground, b.ground, k), power: n(a.power, b.power), fill: n(a.fill, b.fill), lamps: n(a.lamps, b.lamps),
    ink: k > 0.5 ? b.ink : a.ink, height, day, night: Math.max(0, Math.min(1, (0.02 - height) / 0.18)),
    sunAt: new THREE.Vector3(-7 + along * 14, 6.5 + Math.max(0, height) * 6, 11),
  };
}
