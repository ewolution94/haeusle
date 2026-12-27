<!-- One duty: what, since when, and the round button that gets it done. A running one shows its clock. -->
<script lang="ts">
  import { Check, Play } from '@lucide/svelte';
  import { house } from '../lib/house.svelte.ts';
  import { minutes } from '../lib/duties.ts';
  import { t } from '../lib/i18n.svelte.ts';
  import { SIGN } from '../lib/icons.ts';
  import { countdown, nameOf, when } from '../lib/words.ts';

  type Entry = (typeof house.all)[number];
  let { entry, ondo, onshow, onfinish }: { entry: Entry; ondo: () => void; onshow: () => void; onfinish: () => void } = $props();
  const { duty, status, timer } = $derived(entry);
  const sign = $derived(SIGN[duty.prop]);
  const name = $derived(nameOf(duty));
  const over = $derived(timer && house.now >= timer.end);
  const part = $derived(timer ? Math.min(1, (house.now - timer.start) / Math.max(1, timer.end - timer.start)) : 0);
  const timed = $derived(minutes(duty, house.now) > 0);
</script>

<article class={["card", { over }]} style:--c={sign.colour} data-duty={duty.id}>
  <button type="button" class="what" onclick={onshow} aria-label={t('do.show', { name })}>
    <span class="sign"><sign.icon size={23} strokeWidth={2.2} /></span>
    <span class="words">
      <strong>{name}</strong>
      {#if timer}<span class="time">{over ? t('timer.over') : `${countdown(timer.end - house.now)} ${t('timer.left')}`}</span>
      {:else}<span class="when">{when(duty, status, house.now)}</span>{/if}
    </span>
  </button>
  {#if timer}
    <button type="button" class="shut" onclick={onfinish}>{t(duty.prop === 'windows' ? 'timer.windows' : duty.prop === 'laundry' ? 'timer.laundry' : 'timer.other')}</button>
    <i class="bar" style:scale={`${part} 1`}></i>
  {:else}
    <button type="button" class={["go", { early: !status.due }]} onclick={ondo} aria-label={t(!status.due ? 'do.again' : timed ? 'do.start' : 'do.done', { name })}>
      {#if timed}<Play size={22} fill="currentColor" />{:else}<Check size={26} strokeWidth={3} />{/if}
    </button>
  {/if}
</article>

<style>
  .card { position: relative; display: flex; align-items: center; gap: 0.5rem; min-height: 76px; padding: 0 0.75rem 0 0; overflow: hidden; border-radius: 24px; background: var(--card); box-shadow: 0 2px 0 rgb(12 24 60 / 0.14), 0 12px 26px -14px rgb(12 24 60 / 0.6); }
  .what { flex: 1; display: flex; align-items: center; gap: 0.75rem; min-width: 0; min-height: 76px; padding: 0 0 0 0.9rem; border: 0; border-radius: 24px; background: none; text-align: start; }
  .what:focus-visible { outline-offset: -4px; }
  .words { display: grid; gap: 0.1rem; min-width: 0; }
  strong { font-size: 1.06rem; font-weight: 700; line-height: 1.15; overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; }
  .when, .time { font-size: 0.9rem; color: var(--ewo-fg-2); }
  .time { font-variant-numeric: tabular-nums; font-weight: 600; }
  .go { flex: none; display: grid; place-items: center; width: 52px; height: 52px; padding: 0; border: 0; border-radius: 99px; background: var(--go); color: var(--go-ink); box-shadow: inset 0 -3px 0 rgb(120 40 0 / 0.22); transition: scale 0.25s var(--spring); }
  .go.early { background: var(--ewo-fill-3); color: var(--ewo-fg); box-shadow: none; }
  @media (hover: hover) and (pointer: fine) { .go:hover { scale: 1.07; } .go:active { scale: 0.94; } }
  .shut { flex: none; min-height: 44px; padding: 0 1rem; border: 0; border-radius: 99px; background: var(--ewo-fill-3); font-weight: 700; }
  .over .shut { background: var(--go); color: var(--go-ink); }
  .bar { position: absolute; inset: auto 0 0; height: 5px; background: var(--c); transform-origin: left; }
</style>
