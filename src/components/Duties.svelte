<!-- Every duty, with how often and when next. A tap opens it for changes. -->
<script lang="ts">
  import { CalendarPlus, ChevronRight, Plus } from '@lucide/svelte';
  import { remind } from '../lib/files.ts';
  import { house } from '../lib/house.svelte.ts';
  import { t } from '../lib/i18n.svelte.ts';
  import { SIGN } from '../lib/icons.ts';
  import { countdown, nameOf, rhythm, when } from '../lib/words.ts';
  let { open = $bindable(false), onedit }: { open: boolean; onedit: (id?: string) => void } = $props();
  const list = $derived([...house.running, ...house.due, ...house.coming]);
</script>

<ewo-sheet {open} label={t('list.title')} oncancel={() => (open = false)} onclose={() => (open = false)}>
  <span slot="heading">{t('list.title')}</span>
  <ul>
    {#each list as { duty, status, timer } (duty.id)}
      {const sign = $derived(SIGN[duty.prop])}
      <li>
        <button type="button" onclick={() => onedit(duty.id)}>
          <span class="sign small" style:--c={sign.colour}><sign.icon size={19} /></span>
          <span class="words"><strong>{nameOf(duty)}</strong><small>{rhythm(duty.rhythm)}</small></span>
          <span class={["when", { due: status.due }]}>{timer ? (house.now < timer.end ? `${countdown(timer.end - house.now)} ${t('timer.left')}` : t('timer.over')) : when(duty, status, house.now)}</span>
          <ChevronRight size={18} />
        </button>
      </li>
    {/each}
  </ul>
  <div class="foot">
    <ewo-button variant="primary" size="lg" stretch onclick={() => onedit()}><Plus slot="start" size={18} />{t('list.add')}</ewo-button>
    {#if house.duties.length}<ewo-button size="lg" stretch onclick={() => remind(house.duties)}><CalendarPlus slot="start" size={18} />{t('list.calendar')}</ewo-button>{/if}
  </div>
</ewo-sheet>

<style>
  ul { margin: 0; padding: 0; list-style: none; }
  li + li { border-top: 1px solid var(--ewo-line); }
  button { display: flex; align-items: center; gap: 0.75rem; width: 100%; min-height: 64px; padding: 0.5rem 0; border: 0; background: none; text-align: start; }
  .words { flex: 1; display: grid; min-width: 0; }
  strong { font-size: 1rem; line-height: 1.2; overflow-wrap: anywhere; }
  small { font-size: 0.85rem; color: var(--ewo-fg-2); }
  .when { max-width: 7.5rem; font-size: 0.85rem; text-align: end; color: var(--ewo-fg-2); }
  .due { font-weight: 700; color: var(--ewo-accent); }
  .foot { display: grid; gap: 0.6rem; padding-block: 1rem 0.5rem; }
</style>
