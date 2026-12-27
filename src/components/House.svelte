<!-- Which house, its colours, and which room stands where. The house itself changes once this is closed. -->
<script lang="ts">
  import { ArrowLeftRight } from '@lucide/svelte';
  import { flip } from 'svelte/animate';
  import { house } from '../lib/house.svelte.ts';
  import { t } from '../lib/i18n.svelte.ts';
  import { ROOM, SIGN } from '../lib/icons.ts';
  import { arranged, HOUSES, KINDS, planOf, roomOf, swapped, usual, WALLS, type RoomId } from '../lib/plan.ts';
  import type { Key } from '../lib/strings.ts';
  import { nameOf } from '../lib/words.ts';
  import Facade from './Facade.svelte';
  let { open = $bindable(false) }: { open?: boolean } = $props();

  // The same order as `facade` is saved in.
  const DOORS = ['#ff8a3d', '#f4b81f', '#e9566a', '#3d9be0', '#3fb08a', '#9a7be8'];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const b = $derived(house.taste.building);
  const plan = $derived(planOf(b));
  const kind = $derived(KINDS[b.house]);
  const pitched = $derived(b.house === 'town' || b.house === 'villa');
  /** Top floor first, like the house stands. */
  const cells = $derived(Array.from({ length: plan.storeys }, (_, k) => plan.storeys - 1 - k).flatMap((s) => plan.rooms.slice(s * plan.cols, (s + 1) * plan.cols)));
  const lost = $derived(house.duties.filter((d) => {
    const r = roomOf(d.prop, plan);
    return r && !plan.rooms.includes(r);
  }));
  let held = $state<RoomId>();
  let said = $state('');
  $effect(() => void (open || (held = undefined)));

  function tap(id: RoomId) {
    if (held === undefined) return void (held = id);
    if (held !== id && (plan.rooms.includes(held) || plan.rooms.includes(id))) {
      said = t('house.swapped', { one: t(`room.${held}`), two: t(`room.${id}`) });
      house.build({ rooms: swapped(b, held, id) });
      held = undefined;
    } else held = held === id ? undefined : id;
  }
</script>

{#snippet colours(label: string, id: string, list: readonly string[], now: number, names: string, pick: (i: number) => void)}
  <div class="line"><span {id}>{label}</span>
    <div class="colours" role="radiogroup" aria-labelledby={id}>
      {#each list as c, i (c)}<button type="button" role="radio" aria-checked={now === i} aria-label={t(`${names}.${i}` as Key)} style:--c={c} onclick={() => pick(i)}></button>{/each}
    </div>
  </div>
{/snippet}
{#snippet room(id: RoomId)}
  {const s = $derived(ROOM[id])}
  <button type="button" class="room" aria-pressed={held === id} style:--c={s.colour} onclick={() => tap(id)}><s.icon size={22} strokeWidth={2.2} /><span>{t(`room.${id}`)}</span></button>
{/snippet}

<ewo-sheet {open} label={t('house.title')} oncancel={() => (open = false)} onclose={() => (open = false)}>
  <span slot="heading">{t('house.title')}</span>
  <section>
    <div class="kinds" role="radiogroup" aria-label={t('house.kind')}>
      {#each HOUSES as h (h)}
        <button type="button" role="radio" aria-checked={b.house === h} onclick={() => ((held = undefined), house.build({ house: h }))}><Facade house={h} door={DOORS[house.taste.facade]} /><strong>{t(`house.${h}`)}</strong></button>
      {/each}
    </div>
    <div class="line tall"><span>{t('house.storeys')}</span>
      <ewo-segmented stretch label={t('house.storeys')} value={String(plan.storeys)} options={[...kind.storeys].sort().map((n) => ({ value: String(n), label: String(n) }))} onchange={(e) => ((held = undefined), house.build({ storeys: { ...b.storeys, [b.house]: Number(e.detail.value) } }))}></ewo-segmented>
    </div>
    {#if !kind.alone}
      <div class="line tall"><span>{t('house.end')}</span>
        <ewo-segmented stretch label={t('house.end')} value={b.end} options={[{ value: 'left', label: t('house.left') }, { value: 'middle', label: t('house.middle') }, { value: 'right', label: t('house.right') }]} onchange={(e) => house.build({ end: e.detail.value as 'left' })}></ewo-segmented>
      </div>
    {/if}
    {@render colours(t('house.wall'), 'wall', WALLS, plan.wall, 'wall', (i) => house.build({ wall: { ...b.wall, [b.house]: i } }))}
    {@render colours(t('settings.facade'), 'facade', DOORS, house.taste.facade, 'facade', (i) => house.like({ facade: i }))}
    <ewo-field label={t('settings.number')} value={house.taste.number} maxlength={4} onchange={(e) => house.like({ number: e.detail.value })}></ewo-field>
  </section>
  <section>
    <h3 class="label">{t('house.rooms')}</h3>
    <p>{t('house.roomsText')}</p>
    <div class={["plan", { pitched }]} style:--cols={plan.cols} style:--wall={WALLS[plan.wall]}>
      <div class="roof"></div>
      <div class="cells">{#each cells as id (id)}<div animate:flip={{ duration: still ? 0 : 380 }}>{@render room(id)}</div>{/each}</div>
    </div>
    {#if plan.away.length}
      <h4>{t('house.away')}</h4>
      <div class="away">{#each plan.away as id (id)}<div animate:flip={{ duration: still ? 0 : 380 }}>{@render room(id)}</div>{/each}</div>
    {/if}
    <p class="sr" aria-live="polite">{said}</p>
    {#if lost.length}
      <div class="lost"><p>{t('house.lost')}</p>
        <ul>{#each lost as d (d.id)}{const s = $derived(SIGN[d.prop])}<li><span class="sign small" style:--c={s.colour}><s.icon size={18} /></span><span>{t('house.needs', { name: nameOf(d), room: t(`room.${roomOf(d.prop, plan)!}`) })}</span></li>{/each}</ul>
      </div>
    {/if}
    <div class="line tall"><span>{t('house.washer')}</span>
      <ewo-segmented stretch label={t('house.washer')} value={plan.washer} options={(['kitchen', 'bath'] as const).map((r) => ({ value: r, label: t(`room.${r}`) }))} onchange={(e) => house.build({ washer: e.detail.value as 'bath' })}></ewo-segmented>
    </div>
    {#if arranged(b)}<ewo-button size="lg" onclick={() => ((held = undefined), house.build({ rooms: usual(b) }))}><ArrowLeftRight slot="start" size={18} />{t('house.usual')}</ewo-button>{/if}
  </section>
</ewo-sheet>

<style>
  section { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.95rem; padding-block: 0.25rem 1.1rem; }
  section + section { padding-top: 1.1rem; border-top: 1px solid var(--ewo-line); }
  p { line-height: 1.5; color: var(--ewo-fg-2); }
  h4 { margin: 0.2rem 0 -0.2rem; font-size: 0.95rem; font-weight: 600; }
  .kinds { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.6rem; }
  .kinds button { display: grid; gap: 0.45rem; padding: 0.4rem 0.4rem 0.6rem; border: 0; border-radius: 18px; background: var(--ewo-fill-2); text-align: center; }
  .kinds button[aria-checked='true'] { box-shadow: 0 0 0 3px var(--ewo-fg); }
  .kinds strong { font-size: 0.95rem; line-height: 1.2; }
  .line { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem 1rem; }
  .line.tall { display: grid; justify-content: stretch; }
  .colours { display: flex; margin-right: -6px; }
  .colours button { display: grid; place-items: center; width: 40px; height: 44px; padding: 0; border: 0; background: none; }
  .colours button::before { content: ''; width: 28px; height: 28px; border-radius: 99px; background: var(--c); box-shadow: 0 0 0 1px var(--ewo-line-strong); }
  .colours button[aria-checked='true']::before { box-shadow: 0 0 0 3px var(--ewo-bg-raised), 0 0 0 6px var(--ewo-fg); }

  /* The house cut open, floor by floor. */
  .plan { padding-inline: 6px; }
  .roof { height: 12px; margin-inline: -6px; border-radius: 4px 4px 0 0; background: #46506a; }
  .pitched .roof { height: 40px; background: #b54335; clip-path: polygon(9% 0, 91% 0, 100% 100%, 0 100%); }
  .cells { display: grid; grid-template-columns: repeat(var(--cols), minmax(0, 1fr)); gap: 6px; padding: 6px; border-radius: 0 0 10px 10px; background: var(--wall); box-shadow: 0 0 0 1px var(--ewo-line-strong); }
  .away { display: grid; grid-template-columns: repeat(auto-fill, minmax(6.6rem, 1fr)); gap: 6px; }
  .room { display: grid; justify-items: center; align-content: center; gap: 0.25rem; width: 100%; min-height: 78px; padding: 0.4rem 0.2rem; border: 0; border-radius: 9px; background: var(--c); color: #16182b; font-size: 0.88rem; font-weight: 600; line-height: 1.15; transition: scale 0.2s; }
  .room span { max-width: 100%; overflow-wrap: anywhere; hyphens: auto; }
  .away .room { min-height: 66px; }
  .room[aria-pressed='true'] { box-shadow: 0 0 0 3px var(--ewo-bg-raised), 0 0 0 6px var(--ewo-fg); scale: 0.95; }
  .room:active { scale: 0.96; }
  .lost { padding: 0.8rem 0.95rem; border-radius: 16px; background: var(--ewo-fill-2); }
  .lost ul { display: grid; gap: 0.5rem; margin: 0.6rem 0 0; padding: 0; list-style: none; }
  .lost li { display: flex; align-items: center; gap: 0.6rem; line-height: 1.3; }
</style>
