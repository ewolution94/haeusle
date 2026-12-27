<!-- What's to do: a row of cards under the thumb on a phone, a column beside the house on a wide screen. -->
<script lang="ts">
  import { Gift, List, PartyPopper, Plus } from '@lucide/svelte';
  import { flip } from 'svelte/animate';
  import { fly } from 'svelte/transition';
  import { earned, TREASURES } from '../lib/duties.ts';
  import { house } from '../lib/house.svelte.ts';
  import { t } from '../lib/i18n.svelte.ts';
  import { nameOf, when } from '../lib/words.ts';
  import Card from './Card.svelte';

  let { wide, picked, welcome, ondo, onshow, onfinish, onlist, ontreasures, onadd, onwelcome, onhouse }: {
    wide: boolean; picked: string | undefined; welcome: boolean; ondo: (id: string) => void; onshow: (id: string) => void; onfinish: (id: string) => void;
    onlist: () => void; ontreasures: () => void; onadd: () => void; onwelcome: () => void; onhouse: () => void;
  } = $props();

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cards = $derived.by(() => {
    const list = [...house.running, ...house.due];
    const one = house.coming.find((d) => d.duty.id === picked);
    return one && !wide ? [one, ...list] : list;
  });
  const next = $derived(house.coming[0]);
  const from = $derived(TREASURES[earned(house.total) - 1]?.[1] ?? 0);
  const to = $derived(TREASURES[earned(house.total)]?.[1]);
  const part = $derived(house.waiting || !to ? 1 : (house.total - from) / (to - from));

  let row = $state<HTMLElement>();
  // The picked card comes to the front; only the row moves, never the page.
  $effect(() => {
    const card = picked && row?.querySelector<HTMLElement>(`[data-duty="${CSS.escape(picked)}"]`)?.parentElement;
    if (card && row && !wide) row.scrollTo({ left: card.offsetLeft - row.offsetLeft - 16, behavior: still ? 'auto' : 'smooth' });
  });
</script>

<section class={["dock", { wide }]} aria-label={t('list.title')}>
  {#if welcome}
    <div class="note first" in:fly={{ y: 30, duration: still ? 0 : 400 }}>
      <p>{t('welcome.text')}</p>
      <div><button type="button" class="big second" onclick={onhouse}>{t('house.choose')}</button><button type="button" class="big" onclick={onwelcome}>{t('welcome.open')}</button></div>
    </div>
  {:else}
    {#if !house.duties.length}
      <div class="note"><p><strong>{t('dock.empty')}</strong>{t('dock.emptyText')}</p><button type="button" class="big" onclick={onadd}><Plus size={20} />{t('list.add')}</button></div>
    {:else if !cards.length && next && !wide}
      <div class="note calm"><span class="sign" style:--c="#ffe14d"><PartyPopper size={23} /></span><p><strong>{t('dock.next')}</strong>{t('dock.nextText', { name: nameOf(next.duty), when: when(next.duty, next.status, house.now) })}</p></div>
    {/if}
    {#if cards.length || wide}
      <div class="scroll">
        {#if wide && cards.length}<h2 class="label">{t('dock.now')}</h2>{/if}
        <!-- svelte-ignore a11y_no_redundant_roles -->
        <ul class={["cards", { one: cards.length === 1 }]} role="list" bind:this={row}>
          {#each cards as entry (entry.duty.id)}
            <li animate:flip={{ duration: still ? 0 : 320 }} in:fly={{ y: 24, duration: still ? 0 : 320 }} out:fly={{ y: 40, duration: still ? 0 : 220 }}>
              <Card {entry} ondo={() => ondo(entry.duty.id)} onshow={() => onshow(entry.duty.id)} onfinish={() => onfinish(entry.duty.id)} />
            </li>
          {/each}
        </ul>
        {#if wide && house.coming.length}
          <h2 class="label">{t('dock.coming')}</h2>
          <!-- svelte-ignore a11y_no_redundant_roles -->
          <ul class="cards soon" role="list">
            {#each house.coming as entry (entry.duty.id)}
              <li><Card {entry} ondo={() => ondo(entry.duty.id)} onshow={() => onshow(entry.duty.id)} onfinish={() => onfinish(entry.duty.id)} /></li>
            {/each}
          </ul>
        {/if}
      </div>
    {/if}
    <nav>
      <button type="button" class="float" onclick={onlist}><List size={19} />{t('dock.all')}</button>
      <button type="button" class={["float", { here: house.waiting }]} onclick={ontreasures}>
        <span class="ring" style:--p={`${Math.round(part * 100)}%`}><Gift size={15} /></span>{t(house.waiting ? 'treasure.waiting' : 'treasure.title')}
      </button>
    </nav>
  {/if}
</section>

<style>
  .dock { position: absolute; z-index: 3; inset: auto 0 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.7rem; padding-bottom: calc(0.9rem + env(safe-area-inset-bottom)); pointer-events: none; }
  .dock > :global(*) { pointer-events: auto; }
  .cards { display: flex; gap: 0.6rem; margin: 0; padding: 0.4rem var(--gutter) 0.9rem; margin-bottom: -0.9rem; overflow-x: auto; list-style: none; scroll-snap-type: x proximity; scroll-padding-inline: var(--gutter); scrollbar-width: none; overscroll-behavior-x: contain; }
  .cards::-webkit-scrollbar { display: none; }
  li { flex: 0 0 min(19rem, 82vw); scroll-snap-align: start; }
  .cards.one li { flex-basis: 100%; }
  nav { display: flex; gap: 0.6rem; padding-inline: var(--gutter); }
  nav .float { flex: 1; }
  .ring { display: grid; place-items: center; width: 28px; height: 28px; margin-left: -0.35rem; border-radius: 99px; background: radial-gradient(closest-side, var(--card) 80%, transparent 82%), conic-gradient(var(--go) var(--p), var(--ewo-fill-3) 0); }
  .here { background: var(--go); color: var(--go-ink); }
  .here .ring { background: none; }
  .note { display: flex; align-items: center; gap: 0.9rem; margin-inline: var(--gutter); padding: 0.9rem 1rem; border-radius: 24px; background: var(--card); box-shadow: 0 2px 0 rgb(12 24 60 / 0.14), 0 12px 26px -14px rgb(12 24 60 / 0.6); }
  .note p { flex: 1; line-height: 1.35; color: var(--ewo-fg-2); }
  .note strong { display: block; color: var(--ewo-fg); font-size: 1.06rem; }
  .first { display: grid; }
  .first div { display: flex; flex-wrap: wrap; gap: 0.6rem; }
  .first .big { flex: 1 1 auto; justify-content: center; }
  .big.second { background: var(--ewo-fill-3); color: var(--ewo-fg); }
  .big { flex: none; display: inline-flex; align-items: center; gap: 0.4rem; min-height: 48px; padding: 0 1.2rem; border: 0; border-radius: 99px; background: var(--go); color: var(--go-ink); font-weight: 700; font-size: 1rem; }

  .wide { inset: auto max(var(--gutter), (100% - var(--page-w)) / 2) auto auto; top: 5.5rem; bottom: 1.5rem; width: 348px; display: flex; flex-direction: column; align-content: start; padding: 0; }
  .wide .scroll { mask-image: linear-gradient(#000 calc(100% - 1.4rem), transparent); min-height: 0; overflow-y: auto; scrollbar-width: none; margin-inline: -0.6rem; padding: 0 0.6rem 1rem; }
  .wide .cards { display: grid; margin: 0; padding: 0.5rem 0 1.1rem; overflow: visible; }
  .wide nav, .wide .note { padding-inline: 0; margin-inline: 0; }
  .wide .note { padding: 1rem; }
  .wide .label { width: max-content; padding: 0.25rem 0.8rem; border-radius: 99px; background: var(--card); font-size: 0.9rem; }
  /* A phone held sideways. */
  @media (max-height: 480px) { .wide { top: calc(4rem + env(safe-area-inset-top)); bottom: calc(0.6rem + env(safe-area-inset-bottom)); width: 292px; } .wide nav .float { padding-inline: 0.5rem; font-size: 0.88rem; } }
</style>
