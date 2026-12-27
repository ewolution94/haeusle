<!-- One screen: the house, what's to do, and sheets for the rest. -->
<script lang="ts">
  import { ArrowLeft, DoorClosed, DoorOpen, Gift } from '@lucide/svelte';
  import { onMount, tick, untrack } from 'svelte';
  import { toast } from '../vendor/ewo/elements/toaster.js';
  import type { Pick, World } from './house/world.ts';
  import Dock from './components/Dock.svelte';
  import Duties from './components/Duties.svelte';
  import Edit from './components/Edit.svelte';
  import House from './components/House.svelte';
  import Settings from './components/Settings.svelte';
  import Treasures from './components/Treasures.svelte';
  import type { PropId } from './lib/duties.ts';
  import { house, type Slot } from './lib/house.svelte.ts';
  import { t } from './lib/i18n.svelte.ts';
  import { SIGN } from './lib/icons.ts';
  import { planOf } from './lib/plan.ts';
  import { nameOf } from './lib/words.ts';

  let canvas = $state<HTMLCanvasElement>();
  let world = $state.raw<World>();
  let welcome = $state(house.first);
  let front = $state(false);
  let near = $state(false);
  let picked = $state<string>();
  let sheet = $state<'list' | 'edit' | 'treasures' | 'settings' | 'house'>();
  let editing = $state<string>();
  let wish = $state<PropId>();
  let ready = $state(false);

  const media = matchMedia('(min-width: 900px), (min-width: 560px) and (max-height: 480px)');
  let wide = $state(media.matches);
  let dockHeight = $state(0);
  let headHeight = $state(0);
  let width = $state(innerWidth);
  let height = $state(innerHeight);

  onMount(() => {
    const change = () => (wide = media.matches);
    media.addEventListener('change', change);
    void import('./house/world.ts').then((m) => {
      if (gone) return;
      Built = m.World;
      return raise();
    }).catch((e) => {
      console.warn('No 3D house here:', e);
      welcome = false;
      dispatchEvent(new Event('splash:ready'));
      toast(t('say.no3d'), { duration: 9000 });
    });
    return () => {
      gone = true;
      media.removeEventListener('change', change);
      world?.destroy();
    };
  });

  // ── Building the house, and another one in its place ──────────────────────────────────────────────
  let Built: typeof World | undefined;
  let gone = false;
  let key = '';
  /** Counts the houses: each has a canvas of its own. */
  let built = $state(0);
  async function raise() {
    const plan = planOf(house.taste.building);
    key = plan.key;
    if (world) {
      const old = world;
      ready = near = false;
      world = undefined;
      scenes++;
      if (!old.motion.still) await new Promise((r) => setTimeout(r, 300));
      old.destroy();
      built++;
      await tick();
      if (key !== plan.key) return;
    }
    const w = new Built!(canvas!, { still: matchMedia('(prefers-reduced-motion: reduce)').matches, plan });
    w.onpick = pick;
    w.onzoom = (v) => {
      near = v;
      if (!v) picked = undefined;
    };
    w.onsky = (s) => {
      const root = document.documentElement.style;
      for (const [k, v] of [['top', s.top], ['mid', s.mid], ['low', s.low], ['ink', s.ink]]) root.setProperty(`--sky-${k}`, v);
      document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content = s.top;
    };
    w.daylight(house.taste.light);
    world = w;
    (window as { world?: World }).world = w;
    requestAnimationFrame(() => {
      ready = true;
      dispatchEvent(new Event('splash:ready'));
    });
    if (!welcome) setTimeout(() => void w.motion.wait(0.35).then(() => void (world === w && swing(true))));
  }
  // What was changed in the editor happens once it's closed: the same house moves its rooms, another one is built.
  $effect(() => {
    if (!world || sheet) return;
    const plan = planOf(house.taste.building);
    untrack(() => (plan.key === key ? void world!.arrange(plan.rooms) : void raise()));
  });

  // ── The page tells the house ──────────────────────────────────────────────────────────────────────
  $effect(() => {
    const looks = new Map(house.all.map((d) => [house.slot(d.duty), { level: d.status.level, due: d.status.due && !d.timer, running: !!d.timer }]));
    world?.show(looks);
  });
  $effect(() => world?.treasure(house.treasures, house.waiting));
  $effect(() => world?.facade(['#ff8a3d', '#f4b81f', '#e9566a', '#3d9be0', '#3fb08a', '#9a7be8'][house.taste.facade], house.taste.number));
  $effect(() => {
    if (!world) return;
    world.noise.on = house.taste.sound;
    world.calm = house.taste.calm;
  });
  // The light moves on with the clock, minute by minute.
  const minute = $derived(Math.floor(house.now / 60_000));
  $effect(() => {
    void minute;
    world?.daylight(house.taste.light);
  });
  $effect(() => {
    if (world) world.paused = sheet !== undefined;
  });
  $effect(() => document.documentElement.style.setProperty('--toast', wide ? '20px' : `${dockHeight + 4}px`));
  $effect(() => {
    const side = Math.max(16, (width - 1240) / 2);
    const low = height <= 480;
    world?.frame(wide ? { top: low ? 6 : headHeight, right: side + (low ? 300 : 348), bottom: low ? 0 : 20, left: side } : { top: headHeight, right: 0, bottom: dockHeight, left: 0 });
  });
  // A clock that has run out rings once.
  let rung = new Set<number>();
  $effect(() => {
    for (const { timer } of house.running) {
      if (!timer || house.now < timer.end || rung.has(timer.end)) continue;
      rung.add(timer.end);
      untrack(() => world?.sound('ring'));
    }
  });

  // ── What a tap does ───────────────────────────────────────────────────────────────────────────────
  let say: (() => void) | undefined;
  function tell(text: string, undo?: () => void) {
    say?.();
    say = toast(text, { duration: undo ? 6000 : 3000, action: undo && { label: t('say.undo'), run: undo } });
  }
  async function swing(yes: boolean) {
    front = yes;
    await world?.open(yes);
  }
  function hello() {
    welcome = false;
    house.met();
    world?.noise.wake();
    world?.sound('bell');
    void swing(true);
  }
  let scenes = 0;
  async function act(id: string) {
    const entry = house.all.find((d) => d.duty.id === id);
    if (!entry || entry.timer) return;
    world?.noise.wake();
    const wasDue = house.due.length;
    const done = house.done(id);
    if (!done) return;
    tell(t(done.timer ? 'say.started' : 'say.done', { name: nameOf(entry.duty) }), done.undo);
    picked = undefined;
    if (!world) return;
    const slot = house.slot(house.duties.find((d) => d.id === id)!);
    const mine = ++scenes;
    // Its room isn't in the house: it's done all the same.
    if (!world.has(slot)) return void (wasDue && !house.due.length && world.cheer());
    front = true;
    near = true;
    await world.play(slot);
    // Undone or changed while it played: the house shows what's true.
    show();
    await world.motion.wait(0.7);
    if (mine !== scenes) return;
    back();
    if (wasDue && !house.due.length) (await world.motion.wait(0.5), await world.cheer());
  }
  const show = () => world?.show(new Map(house.all.map((d) => [house.slot(d.duty), { level: d.status.level, due: d.status.due && !d.timer, running: !!d.timer }])));
  async function finish(id: string) {
    const duty = house.duties.find((d) => d.id === id);
    if (!duty) return;
    world?.noise.wake();
    const slot = house.slot(duty);
    // First the scene, then the state, or the windows would be shut before they swing.
    world?.look(slot);
    near = !!world?.has(slot);
    const mine = ++scenes;
    const scene = world?.stop(slot);
    house.finish(id);
    await scene;
    show();
    await world?.motion.wait(0.6);
    if (mine === scenes) back();
  }
  function look(id: string) {
    const duty = house.duties.find((d) => d.id === id);
    if (!duty) return;
    scenes++;
    picked = id;
    if (world && !front && !duty.prop.startsWith('bin-')) void swing(true);
    world?.look(house.slot(duty));
    near = !!world?.has(house.slot(duty));
  }
  function back() {
    picked = undefined;
    near = false;
    world?.look();
  }
  function pick(p: Pick) {
    if (welcome) return hello();
    if ('gift' in p) return void unwrap();
    if ('slot' in p) {
      const entry = house.at(p.slot);
      if (entry?.status.due && !entry.timer) return void act(entry.duty.id);
      if (entry) return look(entry.duty.id);
      if (!p.slot.startsWith('note:')) return edit(undefined, p.slot as PropId);
      return;
    }
    if (!front && 'house' in p) return void swing(true);
    if (near || world?.zoomed) back();
  }
  async function unwrap() {
    sheet = undefined;
    const id = house.waiting ? house.unpack() : undefined;
    if (!id) return;
    world?.noise.wake();
    const mine = ++scenes;
    near = true;
    picked = undefined;
    // The sheet has to be gone first: the house stands still behind it.
    if (world) world.paused = false;
    await world?.openGift(id);
    if (mine === scenes) near = false;
    tell(t('say.treasure', { name: t(`treasure.${id}`) }));
  }
  function edit(id?: string, prop?: PropId) {
    editing = id;
    wish = prop;
    sheet = 'edit';
  }

  const title = $derived(welcome ? t('welcome.head') : house.due.length === 1 ? t('head.one') : house.due.length ? t('head.many', { n: house.due.length }) : house.running.some((d) => d.duty.prop === 'windows') ? t('head.airing') : t('head.none'));
  const bubbles = $derived(house.due.map((d) => ({ id: d.duty.id, slot: house.slot(d.duty), prop: d.duty.prop })));
  const pin = (slot: Slot) => (el: HTMLElement) => {
    world?.bubble(slot, el);
    return () => world?.bubble(slot, null);
  };
  const pinGift = (el: HTMLElement) => {
    world?.giftBubble(el);
    return () => world?.giftBubble(null);
  };
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && !sheet && near && back()} bind:innerWidth={width} bind:innerHeight={height} />

<div class="edge"></div>
<div class={["stage", { ready }]}>
  {#key built}<canvas bind:this={canvas} aria-hidden="true"></canvas>{/key}
  {#if world && !welcome}
    <!-- The same as the cards, for a finger on the house; the cards are what a screen reader gets. -->
    {#key world}<div class={["bubbles", { near }]} aria-hidden="true">
      {#each bubbles as b, i (b.id)}
        {const s = $derived(SIGN[b.prop])}
        <div class="pin" {@attach pin(b.slot)}><button type="button" tabindex="-1" style:--c={s.colour} style:--i={i} onclick={() => act(b.id)}><s.icon size={22} strokeWidth={2.3} /></button></div>
      {/each}
      {#if house.waiting}<div class="pin" {@attach pinGift}><button type="button" tabindex="-1" style:--c="#ff7a2f" onclick={unwrap}><Gift size={22} /></button></div>{/if}
    </div>{/key}
  {/if}
</div>

<header bind:clientHeight={headHeight}>
  <!-- Near a thing, the way back stands where the words were: they would lie on the picture. -->
  {#if near}<button type="button" class="float" onclick={back}><ArrowLeft size={18} />{t('dock.back')}</button>{/if}
  <h1 class={{ sr: near }} aria-live="polite">{title}</h1>
  {#if near}<span class="gap"></span>{/if}
  {#if !welcome}
    {#if world}<button type="button" class="float round" aria-label={t(front ? 'front.shut' : 'front.open')} onclick={() => (back(), void swing(!front))}>{#if front}<DoorOpen size={21} />{:else}<DoorClosed size={21} />{/if}</button>{/if}
    <ewo-settings-button label={t('settings.title')} onclick={() => (sheet = 'settings')}></ewo-settings-button>
  {/if}
</header>

<main>
  <div class={{ side: wide }} bind:clientHeight={dockHeight}>
    <Dock {wide} {picked} {welcome} ondo={act} onshow={look} onfinish={finish} onlist={() => (sheet = 'list')} ontreasures={() => (sheet = 'treasures')} onadd={() => edit()} onwelcome={hello} onhouse={() => (sheet = 'house')} />
  </div>
</main>

<Duties bind:open={() => sheet === 'list', (v) => !v && sheet === 'list' && (sheet = undefined)} onedit={edit} />
<Edit bind:open={() => sheet === 'edit', (v) => !v && sheet === 'edit' && (sheet = undefined)} id={editing} prop={wish} />
<Treasures bind:open={() => sheet === 'treasures', (v) => !v && sheet === 'treasures' && (sheet = undefined)} onopen={unwrap} />
<Settings bind:open={() => sheet === 'settings', (v) => !v && sheet === 'settings' && (sheet = undefined)} onhouse={() => (sheet = 'house')} />
<House bind:open={() => sheet === 'house', (v) => !v && sheet === 'house' && (sheet = undefined)} />

<style>
  /* iOS colours the strip behind the clock from the page's top edge: one solid band of the sky. */
  .edge { position: fixed; z-index: 4; inset: 0 0 auto; height: max(6px, env(safe-area-inset-top)); background: var(--sky-top); }
  .stage { position: absolute; inset: 0; overflow: hidden; opacity: 0; transition: opacity 0.7s; }
  .stage.ready { opacity: 1; }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; touch-action: none; outline: none; }
  header { position: absolute; z-index: 3; inset: 0 0 auto; display: flex; align-items: center; gap: 0.6rem; min-height: 44px; box-sizing: content-box; padding: calc(0.8rem + env(safe-area-inset-top)) max(var(--gutter), (100% - var(--page-w)) / 2) 0.6rem; pointer-events: none; color: var(--sky-ink); }
  header > :global(:not(h1, .gap)) { pointer-events: auto; }
  h1 { flex: 1; font-size: clamp(1.7rem, 7.4vw, 2.5rem); font-weight: 800; line-height: 1; letter-spacing: -0.02em; text-wrap: balance; }
  main > div:not(.side) { position: absolute; z-index: 3; inset: auto 0 0; pointer-events: none; }
  main > div:not(.side) :global(.dock) { position: static; }
  .gap { flex: 1; }

  .bubbles { position: absolute; inset: 0; pointer-events: none; }
  .pin { will-change: transform; position: absolute; top: 0; left: 0; width: 0; height: 0; transition: opacity 0.25s; }
  .pin:global([data-off]) { opacity: 0; }
  .pin:global([data-off]) button { pointer-events: none; }
  .near .pin { opacity: 0; }
  .near .pin button { pointer-events: none; }
  .pin button { position: absolute; left: -24px; top: -58px; display: grid; place-items: center; width: 48px; height: 48px; padding: 0; border: 3px solid #fff; border-radius: 99px 99px 99px 99px; background: var(--c); color: #16182b; pointer-events: auto; box-shadow: 0 6px 14px -4px rgb(12 24 60 / 0.55); animation: pop 0.5s var(--spring) backwards, bob 2.6s ease-in-out calc(var(--i, 0) * -0.5s) infinite; animation-delay: calc(1.5s + var(--i, 0) * 0.12s), calc(var(--i, 0) * -0.5s); }
  .pin button::after { content: ''; position: absolute; left: 50%; bottom: -11px; width: 14px; height: 10px; translate: -50% 0; background: #fff; clip-path: polygon(0 0, 100% 0, 50% 100%); }
  @keyframes pop { from { scale: 0; } }
  @keyframes bob { 50% { transform: translateY(-5px); } }
</style>
