import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { light } from '../src/house/sky.ts';

const boot = readFileSync(new URL('../public/boot.js', import.meta.url), 'utf8');
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
test('the sky before the first paint is about the one the house paints', () => {
  for (const month of [0, 5, 11]) {
    for (let hour = 0; hour < 24; hour++) {
      const at = new Date(2026, month, 15, hour).getTime();
      const set = {};
      const D = class extends Date { constructor(...a) { super(...(a.length ? a : [at])); } };
      vm.runInNewContext(boot, { Date: D, localStorage: { getItem: () => null }, document: { getElementById: () => ({ textContent: '{}' }), querySelector: () => null, documentElement: { dataset: {}, style: { setProperty: (k, v) => (set[k] = v) } } } });
      const real = light(at);
      const off = Math.max(...rgb(set['--sky-top']).map((v, i) => Math.abs(v - rgb(real.top)[i])));
      assert.ok(off < 75, `${month}/${hour}: ${set['--sky-top']} against ${real.top}`);
    }
  }
});
