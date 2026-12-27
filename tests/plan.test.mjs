import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HOUSES, KINDS, planOf, readBuilding, roomOf, ROOMS, swapped, usual } from '../src/lib/plan.ts';
import { readTaste } from '../src/lib/saved.ts';

const fresh = readBuilding({});
test('without a word it is the terraced house at the right end, with the rooms where they were', () => {
  const p = planOf(fresh);
  assert.deepEqual([p.house, p.storeys, p.end, p.washer], ['row', 3, 'right', 'kitchen']);
  assert.deepEqual(p.rooms, ['kitchen', 'living', 'nursery', 'office', 'bedroom', 'dressing']);
});
test('the end chosen before there were other houses still counts', () => {
  assert.equal(readTaste({ facade: 2, number: '4', end: 'left' }).building.end, 'left');
  assert.equal(readTaste({ end: 'left', building: { end: 'middle' } }).building.end, 'middle');
});
test('every house has every room once, inside or away', () => {
  for (const house of HOUSES) for (const n of KINDS[house].storeys) {
    const p = planOf({ ...fresh, house, storeys: { [house]: n } });
    assert.equal(p.rooms.length, Math.min(ROOMS.length, p.cols * n));
    assert.deepEqual([...p.rooms, ...p.away].sort(), [...ROOMS].sort());
  }
});
test('two rooms change places, also with one from outside, and each house keeps its own order', () => {
  const b = { ...fresh, rooms: swapped(fresh, 'kitchen', 'hobby') };
  assert.equal(planOf(b).rooms[0], 'hobby');
  assert.ok(planOf(b).away.includes('kitchen'));
  assert.deepEqual(planOf({ ...b, house: 'villa' }).rooms, planOf({ ...fresh, house: 'villa' }).rooms);
  assert.deepEqual(planOf(readBuilding(JSON.parse(JSON.stringify(b)))), planOf(b));
  assert.deepEqual(planOf({ ...b, rooms: usual(b) }), planOf(fresh));
});
test('an arrangement with a room missing or twice is not taken', () => {
  const twice = [...ROOMS.slice(1), 'living'];
  assert.deepEqual(readBuilding({ house: 'castle', storeys: { row: 9 }, wall: { row: 77 }, rooms: { row3: twice, moon: [...ROOMS] } }), fresh);
});
test('the washing machine stands where there is a room for it', () => {
  assert.equal(planOf({ ...fresh, washer: 'bath' }).washer, 'kitchen');
  const b = { ...fresh, rooms: swapped(fresh, 'kitchen', 'bath') };
  assert.equal(planOf(b).washer, 'bath');
  assert.equal(roomOf('laundry', planOf(b)), 'bath');
  assert.equal(roomOf('bin-black', planOf(b)), undefined);
});
