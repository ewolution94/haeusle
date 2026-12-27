# Häusle (working name)

The regular duties around the house, in a little 3D terraced house that shows them: the nappy bin smells, the
panes fog up, the lorry comes for the bins. Tap a thing and it gets done. For one household, phone first, on
the device only: no account, no server that knows anything, nothing sent.

- **Duties** (`src/lib/duties.ts`, pure and tested): times a day (a missed airing is gone at the next slot),
  every n days (waits), pick-up days (from 17:00 the evening before until noon). Timers: airing by the season, laundry.
- **The house** (`src/house`, three.js, loaded after the page): `world.ts` is the only door in. `shell` house and
  street, `rooms` furniture, `things` one object per duty with its scene, `treasures` what the parcels bring,
  `cat`, `sky` (the sun by the device's clock), `noise` (synthesised). Everything is built from code, no models.
- **State** (`src/lib/house.svelte.ts`): `haeusle:house` and `haeusle:taste` in `localStorage`, read back field by
  field (`saved.ts`). Backup as a file in Settings.
- **Reminders**: a closed web page can't ring, so duties go to the phone's calendar as an `.ics` (`ics.ts`).
- Without WebGL the cards and the list work alone.

```bash
npm run dev        # http://localhost:8330
npm run check && npm test
npm run build && npm run test:e2e   # Playwright from ../folio, on the Mac only
PORT=8331 npm start
node tools/icons.mjs                # the icons from public/icon.svg
```

Shared parts are Folio's, in `vendor/ewo`. Server variables: `PORT`, `HOST`, `HAEUSLE_CENSUS`.
Not deployed yet; the story and what's open: `../plans/house-duties.md`.
