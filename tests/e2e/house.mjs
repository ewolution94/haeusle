// The house in a real browser, against the built app: npm run build && npm run test:e2e
// Folio's Playwright drives it, so ../folio has to be there; it runs on the Mac only, never in CI.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { after, before, describe, test } from 'node:test';

const { chromium, webkit } = createRequire(new URL('../../../folio/package.json', import.meta.url))('playwright');
const PORT = 8339;
const URL_ = `http://localhost:${PORT}`;
const seen = { 'haeusle:taste': { sound: false, light: 'day' }, 'ewo:lang': 'en' };
let server, chrome, safari;

before(async () => {
  server = spawn(process.execPath, ['server/server.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    if (await fetch(`${URL_}/healthz`).then((r) => r.ok, () => false)) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  [chrome, safari] = await Promise.all([chromium.launch({ args: ['--use-angle=metal', '--mute-audio'] }), webkit.launch()]);
});
after(async () => {
  await Promise.all([chrome?.close(), safari?.close()]);
  server?.kill();
});

const errors = [];
async function open(browser, { store = {}, at, offline = false, opened = true, ...more } = {}) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: offline ? 'allow' : 'block', acceptDownloads: true, ...more });
  const p = await c.newPage();
  p.on('pageerror', (e) => errors.push(e.stack));
  p.on('request', (r) => !r.url().startsWith(URL_) && !/^(data|blob):/.test(r.url()) && errors.push(`Outside: ${r.url()}`));
  if (at) await p.clock.install({ time: at });
  await p.addInitScript((s) => { for (const [k, v] of Object.entries(s)) if (localStorage.getItem(k) === null) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); }, { ...seen, ...store });
  await p.goto(URL_);
  await p.waitForFunction(() => window.world);
  if (opened) {
    await p.getByRole('button', { name: 'Open up' }).click();
    await p.waitForFunction(() => window.world.isOpen);
    await p.waitForTimeout(2300);
  }
  return p;
}
/** Into the editor. */
async function rebuild(p) {
  await p.getByRole('button', { name: 'Settings' }).click();
  await p.getByRole('button', { name: 'Change the house' }).click();
  await p.getByRole('radio', { name: 'Terraced house' }).waitFor();
  await p.waitForTimeout(500);
}
const saved = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('haeusle:house')));
const count = (s, prop) => s.duties.find((d) => d.prop === prop).log.length;
const tap = async (p, slot) => {
  const { x, y } = await p.evaluate((s) => window.world.where(s), slot);
  await p.touchscreen.tap(x, y);
};

describe('the house', { concurrency: 3 }, () => {
  for (const name of ['chrome', 'safari']) {
    test(`${name}: a tap on a thing gets it done, and undo takes it back`, async () => {
      const p = await open(name === 'chrome' ? chrome : safari);
      await tap(p, 'diapers');
      await p.getByText('Nappy bin: done').waitFor();
      assert.equal(count(await saved(p), 'diapers'), 1);
      await p.getByRole('button', { name: 'Undo' }).click();
      const s = await saved(p);
      assert.deepEqual([count(s, 'diapers'), s.total], [0, 0]);
      await p.getByRole('heading', { name: '3 things to do' }).waitFor({ state: 'attached' });
      await p.context().close();
    });
  }
  test('one can walk round to the garden, where nothing is tapped through the wall', async () => {
    const p = await open(chrome);
    const pins = p.locator('.pin:not([data-off])');
    assert.ok((await pins.count()) >= 3);
    for (let i = 0; i < 2; i++) {
      await p.mouse.move(350, 300);
      await p.mouse.down();
      await p.mouse.move(100, 300, { steps: 6 });
      await p.mouse.up();
    }
    await p.waitForFunction(() => !document.querySelector('.pin:not([data-off])'));
    await tap(p, 'diapers');
    await p.waitForTimeout(500);
    assert.equal((await saved(p)).total, 0);
    await p.context().close();
  });
  test('the view stays under the finger, and glides on when let go in the swing', async () => {
    const p = await open(chrome);
    const x = () => p.evaluate(() => window.world.where('bin-black').x);
    await p.mouse.move(330, 300);
    await p.mouse.down();
    await p.mouse.move(230, 300, { steps: 8 });
    await p.waitForTimeout(120);
    const there = await x();
    await p.waitForTimeout(700);
    assert.ok(Math.abs((await x()) - there) < 4, 'it was there after a tenth of a second');
    await p.mouse.move(300, 300, { steps: 5 });
    await p.mouse.up();
    const let_go = await x();
    await p.waitForTimeout(700);
    assert.ok(Math.abs((await x()) - let_go) > 3, 'it glides');
    await p.context().close();
  });
  test('the house can stand at the other end of the row, and stays there', async () => {
    const p = await open(chrome);
    const x = () => p.evaluate(() => window.world.where('bin-black').x);
    const right = await x();
    await rebuild(p);
    await p.getByRole('radio', { name: 'Left end' }).click();
    await p.waitForFunction(() => JSON.parse(localStorage['haeusle:taste']).building.end === 'left');
    await p.evaluate(() => (window.before = window.world));
    // The house stands still behind the sheet.
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => window.world !== window.before && window.world.isOpen);
    await p.waitForTimeout(2300);
    // Seen from the other side, what stands in front of the house shifts.
    assert.ok(Math.abs((await x()) - right) > 30);
    await p.reload();
    await p.waitForFunction(() => window.world);
    assert.equal(await p.evaluate(() => JSON.parse(localStorage['haeusle:taste']).building.end), 'left');
    await p.context().close();
  });
  test('two rooms change places, and their things go with them', async () => {
    const p = await open(chrome);
    const y = (slot) => p.evaluate((s) => window.world.where(s).y, slot);
    assert.ok((await y('bed')) < (await y('diapers')) - 50, 'the bedroom is above the nursery');
    await rebuild(p);
    await p.locator('.plan').getByRole('button', { name: 'Nursery' }).click();
    await p.locator('.plan').getByRole('button', { name: 'Bedroom' }).click();
    await p.keyboard.press('Escape');
    await p.waitForTimeout(3600);
    assert.ok((await y('diapers')) < (await y('bed')) - 50, 'now the nursery is on top');
    await tap(p, 'diapers');
    await p.getByText('Nappy bin: done').waitFor();
    await p.reload();
    await p.waitForFunction(() => window.world);
    assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage['haeusle:taste']).building.rooms.row3.slice(2, 5)), ['bedroom', 'office', 'nursery']);
    assert.equal(count(await saved(p), 'diapers'), 1);
    await p.context().close();
  });
  for (const [name, browser] of [['Chrome', () => chrome], ['Safari', () => safari]]) test(`every other house is built and left again without a trace of trouble: ${name}`, async () => {
    const p = await open(browser());
    for (const kind of ['Old town house', 'Detached house', 'Flat']) {
      await rebuild(p);
      await p.evaluate(() => (window.before = window.world));
      await p.getByRole('radio', { name: kind }).click();
      await p.keyboard.press('Escape');
      await p.waitForFunction(() => window.world !== window.before && window.world.isOpen, null, { timeout: 15000 });
      assert.equal(await p.locator('canvas').count(), 1);
      assert.ok(await p.evaluate(() => window.world.stats.triangles > 50000), kind);
    }
    // The flat has no nursery: its duty has nowhere to be shown, and is done all the same.
    assert.equal(await p.evaluate(() => window.world.has('diapers')), false);
    await p.evaluate(() => window.world.onpick({ slot: 'diapers' }));
    await p.getByText('Nappy bin: done').waitFor();
    assert.equal(count(await saved(p), 'diapers'), 1);
    await p.context().close();
  });
  test('a double tap counts once', async () => {
    const p = await open(chrome);
    await p.getByRole('button', { name: /^Done: Nappy/ }).evaluate((b) => (b.click(), b.click()));
    assert.equal((await saved(p)).total, 1);
    await p.context().close();
  });
  test('airing runs a clock that outlives a reload and rings at its end', async () => {
    const p = await open(chrome);
    await p.getByRole('button', { name: 'Start: Air the rooms' }).click();
    await p.locator('.card').getByText(/4:5\d left/).waitFor();
    await p.evaluate(() => { const s = JSON.parse(localStorage['haeusle:house']); s.timers[0].start -= 298e3; s.timers[0].end -= 298e3; localStorage['haeusle:house'] = JSON.stringify(s); });
    await p.reload();
    await p.locator('.card').getByText('Time’s up').waitFor({ timeout: 8000 });
    await p.getByRole('button', { name: 'Windows shut' }).click();
    assert.equal((await saved(p)).timers.length, 0);
    await p.context().close();
  });
  test('a duty is made, changed and deleted, and the delete can be undone', async () => {
    const p = await open(chrome);
    await p.getByRole('button', { name: 'All duties' }).click();
    await p.getByRole('button', { name: 'New duty' }).click();
    await p.getByRole('radio', { name: 'Note' }).click();
    await p.getByRole('textbox', { name: 'Name' }).fill('Pay the nursery');
    await p.getByRole('button', { name: 'More' }).click();
    await p.getByRole('button', { name: 'Save' }).click();
    let one = (await saved(p)).duties.at(-1);
    assert.deepEqual([one.prop, one.name], ['note', 'Pay the nursery']);
    await p.waitForTimeout(500);
    await p.getByRole('button', { name: 'All duties' }).click();
    await p.getByRole('button', { name: /^Pay the nursery/ }).click();
    await p.getByRole('radio', { name: 'Times a day' }).click();
    await p.getByRole('button', { name: 'Save' }).click();
    one = (await saved(p)).duties.at(-1);
    assert.deepEqual(one.rhythm, { every: 'times', times: ['08:00', '20:00'] });
    await p.waitForTimeout(500);
    await p.getByRole('button', { name: 'All duties' }).click();
    await p.getByRole('button', { name: /^Pay the nursery/ }).click();
    await p.getByRole('button', { name: 'Delete' }).click();
    assert.equal((await saved(p)).duties.some((d) => d.name), false);
    await p.getByRole('button', { name: 'Undo' }).click();
    assert.equal((await saved(p)).duties.at(-1).name, 'Pay the nursery');
    await p.context().close();
  });
  test('furniture without a duty offers to take one', async () => {
    const p = await open(chrome);
    await tap(p, 'bed');
    await p.getByRole('radio', { name: 'Bed', checked: true }).waitFor();
    await p.context().close();
  });
  test('the third duty brings a parcel with the gnome in it', async () => {
    const p = await open(chrome);
    await p.evaluate(() => { const s = JSON.parse(localStorage['haeusle:house']); s.total = 2; localStorage['haeusle:house'] = JSON.stringify(s); });
    await p.reload();
    await p.waitForTimeout(2600);
    await p.getByRole('button', { name: /^Done: Nappy/ }).click();
    await p.getByRole('button', { name: 'A parcel is here' }).click();
    await p.getByRole('button', { name: 'Open the parcel' }).click();
    await p.getByText('New: Garden gnome').waitFor({ timeout: 9000 });
    assert.equal((await saved(p)).opened, 1);
    await p.context().close();
  });
  test('the calendar and the backup come out as files, and the backup goes back in', async () => {
    const p = await open(chrome, { hasTouch: false });
    await p.getByRole('button', { name: 'Settings' }).click();
    const file = async (name) => (await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name }).click()]))[0];
    assert.equal((await file('Add to the calendar')).suggestedFilename(), 'haeusle.ics');
    const backup = await (await file('Save a backup')).path();
    await p.evaluate(() => { const s = JSON.parse(localStorage['haeusle:house']); s.duties = s.duties.slice(0, 1); localStorage['haeusle:house'] = JSON.stringify(s); });
    await p.reload();
    await p.getByRole('button', { name: 'Settings' }).click();
    await p.locator('input[type=file]').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: await import('node:fs').then((f) => f.readFileSync(backup)) });
    await p.getByText('Your house is back').waitFor();
    assert.equal((await saved(p)).duties.length, 7);
    await p.context().close();
  });
  test('it opens without a network, 3D house included', async () => {
    const p = await open(chrome, { offline: true });
    await p.evaluate(() => navigator.serviceWorker.ready);
    await p.waitForFunction(async () => (await caches.keys()).length === 2 && !!navigator.serviceWorker.controller);
    await p.context().setOffline(true);
    await p.reload();
    await p.waitForFunction(() => window.world);
    await p.getByRole('heading', { name: '3 things to do' }).waitFor();
    await p.context().close();
  });
  test('without WebGL the list still works', async () => {
    const c = await chrome.newContext({ serviceWorkers: 'block' });
    const p = await c.newPage();
    await p.addInitScript(() => { localStorage['ewo:lang'] = 'en'; HTMLCanvasElement.prototype.getContext = () => null; });
    await p.goto(URL_);
    await p.getByRole('button', { name: /^Done: Nappy/ }).click();
    assert.equal((await saved(p)).total, 1);
    await c.close();
  });
  test('nothing sticks out on small and huge screens', async () => {
    for (const [width, height] of [[320, 568], [390, 844], [844, 390], [768, 1024], [1440, 900], [2560, 1440]]) {
      const p = await open(chrome, { viewport: { width, height }, opened: false, store: { 'ewo:lang': 'de' } });
      await p.getByRole('button', { name: 'Aufmachen' }).click();
      const out = await p.evaluate(() => [...document.querySelectorAll('header *, .dock nav *, .dock .note *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && (r.right > innerWidth + 1 || r.left < -1 || r.bottom > innerHeight + 1); }).map((e) => e.outerHTML.slice(0, 80)));
      assert.deepEqual(out, [], `${width}×${height}`);
      await p.context().close();
    }
  });
});
test('no error and no request to anybody else', () => assert.deepEqual(errors, []));
