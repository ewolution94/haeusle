# Häusle

The regular duties around the house, in a little 3D house that shows them: the nappy bin smells, the
panes fog up, the lorry comes for the bins. Tap a thing and it gets done. For one household, phone first, on
the device only: no account, no server that knows anything, nothing sent.

- **Duties** (`src/lib/duties.ts`, pure and tested): times a day (a missed airing is gone at the next slot),
  every n days (waits), pick-up days (from 17:00 the evening before until noon). Timers: airing by the season, laundry.
- **Four houses** (`src/lib/plan.ts`, pure and tested): a white terraced house (the one it was made for, and the
  default), an old town house, a detached one and a flat, each with its storeys, its end of the row or the middle,
  its colours. `form.ts` turns the plan into measures; `shell.ts` builds the house and its street from them. Another
  house means another `World` on a fresh canvas.
- **Eight rooms** (`rooms.ts`): each is a module with its own walls, window and furniture that can stand in any cell.
  A duty's thing belongs to a room (`inRoom` in `things.ts`: everything is measured from there), so it moves along.
  Rooms that don't fit stay away; their duties work from the list. The editor is `components/House.svelte`.
- **Walking round**: dragging leads to the garden; what stands in the way sinks into the ground (`walk` in
  `shell.ts`). The front is one door that swings over the neighbour's, so a free end wall stays in sight.
- **Smooth on a phone**: `weld` (`kit.ts`) joins the parts of a group into one draw, so mark a mesh that moves by
  itself with `keep`; shadows are left alone while only the view turns; a phone that still can't keep up gets a
  slightly softer picture, if that helps it (`#judge` in `world.ts`).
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
```

Shared parts are Folio's, in `vendor/ewo` (`npm run vendor -- haeusle` there). The icon and the splash come from
`development/plans/app-icons` and `plans/splash-rollout`; the story and what's open: `plans/house-duties.md`.

## Deploy (NAS)

A push to `release` is the deploy: CI (`ci.yml`) checks, `docker-publish.yml` publishes
`ghcr.io/ewolution94/haeusle:latest`, and the shared Watchtower pulls it. The stack is
`deploy/portainer-stack.yml`; the app is at haeusle.ewolution.cloud, open to anyone with the address, since
everybody only ever sees the house kept in their own browser. Not indexed, not counted, nothing sent.

| Variable | Default | |
|---|---|---|
| `PORT` | `8080` | The port to listen on. |
| `HOST` | `0.0.0.0` | |
| `TZ` | `Europe/Berlin` | For the log only: the duties go by the device's clock. |
