import { test } from 'node:test';
import assert from 'node:assert/strict';
import { airing, daysBetween, earned, NOTES, PROPS, readDuties, starters, status, usual } from '../src/lib/duties.ts';
import { calendar } from '../src/lib/ics.ts';

const T = (s) => new Date(s).getTime();
const duty = (rhythm, more = {}) => ({ id: 'a', prop: 'note', name: 'x', rhythm, timer: 0, base: 0, log: [], ...more });
const twice = { every: 'times', times: ['08:00', '20:00'] };

test('twice a day: due from its time, done until the next one, a missed one is simply gone', () => {
  const yesterday = { log: [T('2026-12-26T20:10')] };
  assert.equal(status(duty(twice, yesterday), T('2026-12-27T06:00')).due, false);
  assert.equal(status(duty(twice, yesterday), T('2026-12-27T08:00')).due, true);
  assert.equal(status(duty(twice, yesterday), T('2026-12-27T19:59')).due, true);
  const morning = duty(twice, { log: [T('2026-12-27T08:20')] });
  const s = status(morning, T('2026-12-27T12:00'));
  assert.equal(s.due, false);
  assert.equal(s.at, T('2026-12-27T20:00'));
  assert.equal(status(morning, T('2026-12-27T20:00')).at, T('2026-12-27T20:00'));
  // Missed in the evening: gone in the night, not waiting at breakfast.
  assert.equal(status(morning, T('2026-12-28T02:59')).due, true);
  assert.equal(status(morning, T('2026-12-28T03:00')).due, false);
});

test('a little early counts, far too early does not', () => {
  assert.equal(status(duty(twice, { log: [T('2026-12-27T18:45')] }), T('2026-12-27T20:30')).due, false);
  assert.equal(status(duty(twice, { log: [T('2026-12-27T18:45')] }), T('2026-12-27T19:00')).at, T('2026-12-28T08:00'));
  assert.equal(status(duty(twice, { log: [T('2026-12-27T17:00')] }), T('2026-12-27T20:30')).due, true);
});

test('every few days: by the calendar, and it waits', () => {
  const d = duty({ every: 'days', days: 2 }, { log: [T('2026-12-25T23:00')] });
  assert.equal(status(d, T('2026-12-26T23:59')).due, false);
  assert.deepEqual(status(d, T('2026-12-27T00:00')), { due: true, at: T('2026-12-27T00:00'), level: 1, late: 0 });
  assert.equal(status(d, T('2026-12-30T09:00')).late, 3);
  assert.equal(status(duty({ every: 'days', days: 2 }), T('2026-12-30T09:00')).due, true, 'never done is due');
});

test('the clocks change: the day of 23 hours is a day', () => {
  assert.equal(daysBetween(T('2027-03-27T12:00'), T('2027-03-29T12:00')), 2);
  const d = duty({ every: 'days', days: 1 }, { log: [T('2027-03-27T22:00')] });
  assert.equal(status(d, T('2027-03-28T00:00')).due, true);
  const bins = duty({ every: 'week', day: 1, weeks: 1, from: '2027-03-22', eve: true }, { log: [T('2027-03-21T18:00')] });
  assert.equal(status(bins, T('2027-03-28T17:00')).due, true);
});

test('pick-up every two weeks: from the evening before until noon, then gone', () => {
  const bins = duty({ every: 'week', day: 2, weeks: 2, from: '2026-12-29', eve: true });
  assert.equal(status(bins, T('2026-12-28T16:59')).due, false);
  assert.equal(status(bins, T('2026-12-28T17:00')).due, true);
  assert.equal(status(bins, T('2026-12-29T11:59')).due, true);
  const after = status(bins, T('2026-12-29T12:00'));
  assert.equal(after.due, false);
  assert.equal(after.at, T('2027-01-11T17:00'));
  const out = status({ ...bins, log: [T('2026-12-28T19:00')] }, T('2026-12-28T20:00'));
  assert.equal(out.due, false);
  assert.equal(out.at, T('2027-01-11T17:00'));
  assert.equal(status({ ...bins, rhythm: { ...bins.rhythm, from: '2027-01-12' } }, T('2026-12-28T18:00')).due, true, 'an anchor in the future counts back');
});

test('the level runs from 0 to 1 for every thing, at every hour', () => {
  for (const prop of PROPS) {
    for (let h = 0; h < 24 * 40; h += 5) {
      const now = T('2027-03-10T00:30') + h * 3600e3;
      for (const log of [[], [now - 3600e3], [now - 30 * 86400e3]]) {
        const s = status({ id: prop, prop, name: '', ...usual(prop, T('2027-03-10T00:00')), base: 0, log }, now);
        assert.ok(s.level >= 0 && s.level <= 1 && Number.isFinite(s.at), `${prop} ${h} ${JSON.stringify(s)}`);
        assert.ok(s.due ? s.at <= now : s.at > now, `${prop} at ${new Date(now)}: ${JSON.stringify(s)} ${new Date(s.at)}`);
      }
    }
  }
});

test('the first day: some of it is due, not all', () => {
  const now = T('2026-12-27T14:00');
  const due = starters(now).filter((d) => status(d, now).due).map((d) => d.prop);
  assert.deepEqual(due, ['windows', 'diapers', 'dishwasher']);
});

test('damaged entries go, the others stay', () => {
  const good = starters(T('2026-12-27T14:00'));
  const read = readDuties([null, [], 'x', { id: 'q' }, { ...good[0], rhythm: { every: 'times', times: ['25:00'] } }, ...good, good[1], { ...good[2], id: 'twin' }]);
  assert.deepEqual(read.slice(0, good.length), good);
  assert.equal(read.at(-1).id, 'twin');
  assert.equal(read.at(-1).prop, 'note', 'a second dishwasher is a note');
  assert.equal(readDuties(Array.from({ length: 9 }, (_, i) => ({ ...good[1], id: `n${i}`, prop: 'note' }))).length, NOTES);
  assert.equal(readDuties({}), undefined);
  assert.equal(readDuties([{ ...good[0], log: [5, 'x', 3, NaN, -1] }])[0].log.join(), '3,5');
});

test('presents arrive one by one; airing is short in winter', () => {
  assert.deepEqual([0, 2, 3, 8, 500].map(earned), [0, 0, 1, 2, 10]);
  assert.ok(airing(0) < airing(3) && airing(3) < airing(6));
});

test('the calendar file: one entry per time, local time, an alarm each, lines kept short', () => {
  const now = T('2026-12-27T14:00');
  const ics = calendar(starters(now), (d) => `${d.prop}; müll, ${'ö'.repeat(60)}`, now);
  assert.equal(ics.match(/BEGIN:VEVENT/g).length, 8);
  assert.equal(ics.match(/BEGIN:VALARM/g).length, 8);
  assert.match(ics, /DTSTART:20261227T200000\r\n/);
  assert.match(ics, /DTSTART:20261228T080000\r\n/);
  assert.match(ics, /DTSTART:20261228T180000\r\n[^]*?RRULE:FREQ=WEEKLY;INTERVAL=2/);
  assert.match(ics, /SUMMARY:windows\\; müll\\, /);
  for (const line of ics.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75);
});
