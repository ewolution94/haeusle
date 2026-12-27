<!-- What the parcels have brought, and what's still to come. -->
<script lang="ts">
  import { Gift, Lock } from '@lucide/svelte';
  import { earned, TREASURES } from '../lib/duties.ts';
  import { house } from '../lib/house.svelte.ts';
  import { t } from '../lib/i18n.svelte.ts';
  let { open = $bindable(false), onopen }: { open: boolean; onopen: () => void } = $props();
  const FACE = { gnome: '🧙', flamingo: '🦩', lights: '💡', cock: '🐓', disco: '🪩', balloon: '🎈', duck: '🦆', train: '🚂', rocket: '🚀', ufo: '🛸' };
  const next = $derived(TREASURES[earned(house.total)]?.[1]);
</script>

<ewo-sheet {open} label={t('treasure.title')} oncancel={() => (open = false)} onclose={() => (open = false)}>
  <span slot="heading">{t('treasure.title')}</span>
  <p>{t('treasure.text')}</p>
  {#if house.waiting}
    <ewo-button variant="primary" size="lg" stretch onclick={onopen}><Gift slot="start" size={18} />{t('treasure.open')}</ewo-button>
  {:else}
    <p class="next">{next ? (next - house.total === 1 ? t('treasure.nextOne') : t('treasure.next', { n: next - house.total })) : t('treasure.all')}</p>
  {/if}
  <ul>
    {#each TREASURES as [id, after], i (id)}
      {const mine = $derived(i < house.opened)}
      <li class={{ mine }}>
        <span class="face" aria-hidden="true">{#if mine}{FACE[id]}{:else}<Lock size={18} />{/if}</span>
        {#if mine}
          <ewo-switch row checked={house.shown(id)} onchange={(e) => house.show(id, e.detail.checked)}>{t(`treasure.${id}`)}</ewo-switch>
        {:else}<span class="later">{t('treasure.after', { n: after })}</span>{/if}
      </li>
    {/each}
  </ul>
  <p class="total">{house.total === 1 ? t('treasure.totalOne') : t('treasure.total', { n: house.total })}</p>
</ewo-sheet>

<style>
  p { line-height: 1.5; color: var(--ewo-fg-2); padding-bottom: 0.9rem; }
  .next { font-size: 1.15rem; font-weight: 700; color: var(--ewo-fg); }
  ul { display: grid; margin: 0; padding: 0.5rem 0; list-style: none; }
  li { display: grid; grid-template-columns: 44px 1fr; align-items: center; gap: 0.75rem; min-height: 56px; }
  li + li { border-top: 1px solid var(--ewo-line); }
  .face { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 14px; background: var(--ewo-fill-2); font-size: 1.5rem; color: var(--ewo-fg-3); }
  .later, .total { color: var(--ewo-fg-2); }
  .total { padding-top: 0.5rem; font-size: 0.9rem; }
</style>
