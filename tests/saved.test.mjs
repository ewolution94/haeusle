import assert from 'node:assert/strict';
import test from 'node:test';
import { FORGET, fresh, readSaved, readTaste } from '../src/lib/saved.ts';
import { STRINGS } from '../src/lib/strings.ts';

const now = new Date(2026, 11, 27, 10).getTime();
test('what was saved comes back the same', () => {
  const s = { ...fresh(now), total: 9, opened: 2, hidden: ['gnome'] };
  s.timers = [{ duty: s.duties[0].id, start: now, end: now + 5 * 60e3 }];
  assert.deepEqual(readSaved(JSON.parse(JSON.stringify(s)), now), s);
});
test('a damaged part goes, the rest stays', () => {
  const s = fresh(now);
  const v = readSaved({ ...s, total: 'many', opened: -3, hidden: ['dragon', 'duck'], timers: [{ duty: 'nobody', start: now, end: now + 1 }, null] }, now);
  assert.equal(v.duties.length, s.duties.length);
  assert.deepEqual([v.total, v.opened, v.hidden, v.timers], [0, 0, ['duck'], []]);
  for (const bad of [null, 7, 'x', [], {}, { duties: 'no' }]) assert.equal(readSaved(bad, now), undefined);
});
test('a timer nobody answered is forgotten', () => {
  const s = fresh(now);
  s.timers = [{ duty: s.duties[0].id, start: now, end: now + 60e3 }];
  assert.equal(readSaved(s, now + 60e3 + FORGET - 1).timers.length, 1);
  assert.equal(readSaved(s, now + 60e3 + FORGET + 1).timers.length, 0);
});
test('tastes fall back one by one', () => {
  assert.deepEqual(readTaste({ facade: 99, number: '  12b ', light: 'dusk', sound: false }), { facade: 5, number: '12b', building: { house: 'row', storeys: {}, end: 'right', wall: {}, washer: 'kitchen', rooms: {} }, light: 'real', sound: false, calm: false });
  assert.equal(readTaste(null).number, '7');
});
test('both languages have the same words and gaps', () => {
  const gaps = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join();
  assert.deepEqual(Object.keys(STRINGS.en), Object.keys(STRINGS.de));
  for (const k of Object.keys(STRINGS.en)) assert.equal(gaps(STRINGS.en[k]), gaps(STRINGS.de[k]), k);
});
