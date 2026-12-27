<!-- One duty's making: where it lives in the house, its name, how often, a timer. Nothing counts until Save. -->
<script lang="ts">
  import { CalendarPlus, Minus, Plus, X } from '@lucide/svelte';
  import { untrack } from 'svelte';
  import { toast } from '../../vendor/ewo/elements/toaster.js';
  import { airing, dateKey, lastDone, NOTES, PROPS, usual, type Duty, type PropId } from '../lib/duties.ts';
  import { remind } from '../lib/files.ts';
  import { house } from '../lib/house.svelte.ts';
  import { t } from '../lib/i18n.svelte.ts';
  import { SIGN } from '../lib/icons.ts';
  import { nameOf } from '../lib/words.ts';
  import { locale } from '../lib/i18n.svelte.ts';

  let { open = $bindable(false), id, prop: wish }: { open: boolean; id: string | undefined; prop: PropId | undefined } = $props();

  type Kind = 'times' | 'days' | 'week';
  const old = $derived(house.duties.find((d) => d.id === id));
  let prop = $state<PropId>('note');
  let name = $state('');
  let kind = $state<Kind>('days');
  let times = $state<string[]>([]);
  let days = $state(1);
  let weeks = $state(1);
  let from = $state('');
  let eve = $state(true);
  let timer = $state(0);

  const taken = (p: PropId) => {
    const others = house.duties.filter((d) => d.id !== id && d.prop === p);
    return p === 'note' ? others.length >= NOTES : others.length > 0;
  };
  function fill(d: Pick<Duty, 'rhythm' | 'timer'>) {
    const r = d.rhythm;
    kind = r.every;
    times = r.every === 'times' ? [...r.times] : ['08:00', '20:00'];
    days = r.every === 'days' ? r.days : 2;
    weeks = r.every === 'week' ? r.weeks : 1;
    from = r.every === 'week' ? upcoming(r.from, r.weeks) : dateKey(Date.now());
    eve = r.every === 'week' ? r.eve : true;
    timer = d.timer;
  }
  /** The saved day may lie in the past: the next one in its rhythm. */
  function upcoming(day: string, every: number) {
    const [y, m, d] = day.split('-').map(Number);
    const today = dateKey(Date.now());
    let at = new Date(y, m - 1, d);
    for (let i = 0; dateKey(at.getTime()) < today && i < 5000; i++) at = new Date(at.getFullYear(), at.getMonth(), at.getDate() + 7 * every);
    return dateKey(at.getTime());
  }
  $effect(() => {
    if (!open) return;
    untrack(() => {
      const d = old;
      prop = d?.prop ?? (wish && !taken(wish) ? wish : (PROPS.find((p) => !taken(p) && p !== 'note') ?? 'note'));
      name = d?.name ?? '';
      fill(d ?? usual(prop, Date.now()));
    });
  });
  function choose(p: PropId) {
    if (taken(p) || p === prop) return;
    prop = p;
    if (!old) fill(usual(p, Date.now()));
  }

  const good = $derived(kind === 'times' ? times.some((q) => /^\d\d:\d\d$/.test(q)) : kind === 'week' ? /^\d{4}-\d\d-\d\d$/.test(from) : true);
  function made(): Duty {
    const rhythm = kind === 'times'
      ? { every: 'times' as const, times: [...new Set(times.filter((q) => /^\d\d:\d\d$/.test(q)))].sort() }
      : kind === 'days' ? { every: 'days' as const, days }
      : { every: 'week' as const, day: new Date(`${from}T12:00`).getDay(), weeks, from, eve };
    return { id: old?.id ?? Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join(''), prop, name: name.trim().slice(0, 40), rhythm, timer: timer === -1 && prop !== 'windows' ? 0 : timer, base: old?.base ?? 0, log: old?.log ?? [] };
  }
  function save() {
    if (!good) return;
    house.save(made());
    open = false;
  }
  function remove() {
    if (!old) return;
    const gone = nameOf(old);
    const undo = house.remove(old.id);
    open = false;
    toast(t('say.deleted', { name: gone }), { duration: 7000, action: { label: t('say.undo'), run: undo } });
  }
  const step = (n: number, by: number, max: number) => Math.max(1, Math.min(max, n + by));
  const last = $derived(old && old.log.length ? new Date(lastDone(old)).toLocaleString(locale() === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
  const TIMERS = $derived([0, 5, 10, 30, 60, 90, 120].concat([0, 5, 10, 30, 60, 90, 120, -1].includes(timer) ? [] : [timer]).sort((a, b) => a - b));
</script>

{#snippet stepper(value: number, max: number, unit: string, set: (n: number) => void)}
  <div class="step">
    <ewo-button icon size="lg" label={t('edit.less')} disabled={value <= 1} onclick={() => set(step(value, -1, max))}><Minus size={18} /></ewo-button>
    <output>{unit}</output>
    <ewo-button icon size="lg" label={t('edit.more')} disabled={value >= max} onclick={() => set(step(value, 1, max))}><Plus size={18} /></ewo-button>
  </div>
{/snippet}

<!-- Asked first for a new duty; one that's there already seldom moves house. -->
{#snippet place()}
    <h3 class="label" id="thing">{t('edit.thing')}</h3>
    <div class="things" role="radiogroup" aria-labelledby="thing">
      {#each PROPS as p (p)}
        {const s = $derived(SIGN[p])}
        <button type="button" role="radio" aria-checked={prop === p} disabled={taken(p)} onclick={() => choose(p)}>
          <span class="sign" style:--c={s.colour}><s.icon size={22} /></span><small>{t(`short.${p}`)}</small>
        </button>
      {/each}
    </div>
{/snippet}

<ewo-sheet {open} label={t(old ? 'edit.title' : 'edit.new')} oncancel={() => (open = false)} onclose={() => (open = false)}>
  <span slot="heading">{t(old ? 'edit.title' : 'edit.new')}</span>
  {#if !old}<section>{@render place()}</section>{/if}
  <section>
    <ewo-field label={t('edit.name')} value={name} placeholder={t(`thing.${prop}`)} maxlength={40} oninput={(e) => (name = e.detail.value)}></ewo-field>
  </section>
  <section>
    <h3 class="label">{t('edit.rhythm')}</h3>
    <ewo-segmented stretch label={t('edit.rhythm')} value={kind} options={[{ value: 'times', label: t('edit.times') }, { value: 'days', label: t('edit.days') }, { value: 'week', label: t('edit.week') }]} onchange={(e) => (kind = e.detail.value as Kind)}></ewo-segmented>
    {#if kind === 'times'}
      <div class="times">
        {#each times as time, i (i)}
          <div class="time">
            <ewo-field nolabel type="time" label={t('edit.time', { n: i + 1 })} value={time} oninput={(e) => (times[i] = e.detail.value)}></ewo-field>
            {#if times.length > 1}<ewo-button icon size="lg" variant="quiet" label={t('edit.removeTime', { time })} onclick={() => (times = times.filter((_, k) => k !== i))}><X size={18} /></ewo-button>{/if}
          </div>
        {/each}
        {#if times.length < 6}<ewo-button size="lg" onclick={() => (times = [...times, '12:00'])}><Plus slot="start" size={18} />{t('edit.addTime')}</ewo-button>{/if}
      </div>
    {:else if kind === 'days'}
      {@render stepper(days, 365, t(days === 1 ? 'edit.day' : 'edit.daysUnit', { n: days }), (n) => (days = n))}
    {:else}
      <ewo-field type="date" label={t('edit.from')} value={from} onchange={(e) => (from = e.detail.value)} oninput={(e) => (from = e.detail.value)}></ewo-field>
      {@render stepper(weeks, 12, t(weeks === 1 ? 'edit.weekUnit' : 'edit.weeksUnit', { n: weeks }), (n) => (weeks = n))}
      <ewo-switch row checked={eve} onchange={(e) => (eve = e.detail.checked)}>{t('edit.eve')}</ewo-switch>
    {/if}
  </section>
  <section>
    <h3 class="label" id="timer">{t('edit.timer')}</h3>
    <div class="chips" role="radiogroup" aria-labelledby="timer">
      {#if prop === 'windows'}<button type="button" role="radio" aria-checked={timer === -1} onclick={() => (timer = -1)}>{t('edit.season')}</button>{/if}
      {#each TIMERS as m (m)}<button type="button" role="radio" aria-checked={timer === m} onclick={() => (timer = m)}>{m ? `${m} ${t('edit.minutes')}` : t('edit.none')}</button>{/each}
    </div>
    <p class="hint">{timer === -1 ? t('edit.seasonHint', { n: airing(new Date(house.now).getMonth()) }) : t('edit.timerHint')}</p>
  </section>
  {#if old}
    <section>{@render place()}</section>
    <section>
      <p class="hint">{old.log.length > 1 ? t('edit.log', { n: old.log.length, when: last }) : old.log.length ? t('edit.logOnce', { when: last }) : t('edit.logNever')}</p>
      <div class="more">
        <ewo-button size="lg" onclick={() => remind([made()])}><CalendarPlus slot="start" size={18} />{t('edit.calendar')}</ewo-button>
        <ewo-button size="lg" variant="danger" onclick={remove}>{t('edit.delete')}</ewo-button>
      </div>
    </section>
  {/if}
  <ewo-button slot="footer" variant="primary" size="lg" stretch disabled={!good} onclick={save}>{t('edit.save')}</ewo-button>
</ewo-sheet>

<style>
  section { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.8rem; padding-block: 0.25rem 1.1rem; }
  section + section { padding-top: 1.1rem; border-top: 1px solid var(--ewo-line); }
  .things { display: grid; grid-template-columns: repeat(auto-fill, minmax(72px, 1fr)); gap: 0.35rem; }
  .things button { display: grid; justify-items: center; gap: 0.3rem; min-width: 0; padding: 0.5rem 0.1rem 0.45rem; border: 2px solid transparent; border-radius: 16px; background: none; }
  .things button[aria-checked='true'] { border-color: var(--ewo-accent); background: var(--ewo-fill-2); }
  .things button:disabled { opacity: 0.32; cursor: default; }
  .things small { font-size: 0.8rem; font-weight: 500; }
  .step { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
  output { font-size: 1.25rem; font-weight: 700; font-variant-numeric: tabular-nums; }
  .times, .more { display: grid; gap: 0.6rem; }
  .time { display: flex; gap: 0.5rem; }
  .time ewo-field { flex: 1; }
  .chips { display: flex; flex-wrap: wrap; gap: 0.4rem; }
  .chips button { min-height: 44px; padding: 0 0.95rem; border: 1px solid var(--ewo-line-strong); border-radius: 99px; background: none; font-size: 0.93rem; }
  .chips button[aria-checked='true'] { border-color: transparent; background: var(--ewo-accent); color: var(--ewo-accent-ink); font-weight: 600; }
  .hint { font-size: 0.9rem; line-height: 1.45; color: var(--ewo-fg-2); }
</style>
