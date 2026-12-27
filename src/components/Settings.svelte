<script lang="ts">
  import { CalendarPlus } from '@lucide/svelte';
  import type { Language, Theme } from '../lib/defaults.ts';
  import { backup, remind, restore } from '../lib/files.ts';
  import { house } from '../lib/house.svelte.ts';
  import { language, setLanguage, t } from '../lib/i18n.svelte.ts';
  import type { Key } from '../lib/strings.ts';
  import { theme } from '../lib/theme.svelte.ts';
  let { open = $bindable(false) }: { open?: boolean } = $props();
  // The same as DOORS in src/house/shell.ts, which only loads with the 3D house.
  const COLOURS = ['#ff8a3d', '#f4b81f', '#e9566a', '#3d9be0', '#3fb08a', '#9a7be8'];
  let picker = $state<HTMLInputElement>();
</script>

<ewo-sheet {open} label={t('settings.title')} oncancel={() => (open = false)} onclose={() => (open = false)}>
  <span slot="heading">{t('settings.title')}</span>
  <section>
    <h3 class="label">{t('settings.general')}</h3>
    <ewo-settings-basics language={language()} theme={theme.preference} onlanguage-change={(e) => setLanguage(e.detail.value as Language)} ontheme-change={(e) => theme.set(e.detail.value as Theme)}></ewo-settings-basics>
    <ewo-switch row checked={house.taste.sound} onchange={(e) => house.like({ sound: e.detail.checked })}>{t('settings.sound')}</ewo-switch>
    <ewo-switch row checked={house.taste.calm} onchange={(e) => house.like({ calm: e.detail.checked })}>{t('settings.calm')}<span slot="hint">{t('settings.calmHint')}</span></ewo-switch>
  </section>
  <section>
    <h3 class="label">{t('settings.house')}</h3>
    <div class="line"><span id="facade">{t('settings.facade')}</span>
      <div class="colours" role="radiogroup" aria-labelledby="facade">
        {#each COLOURS as c, i (c)}<button type="button" role="radio" aria-checked={house.taste.facade === i} aria-label={t(`facade.${i}` as Key)} style:--c={c} onclick={() => house.like({ facade: i })}></button>{/each}
      </div>
    </div>
    <div class="line tall"><span>{t('settings.end')}</span>
      <ewo-segmented stretch label={t('settings.end')} value={house.taste.end} options={[{ value: 'left', label: t('settings.left') }, { value: 'right', label: t('settings.right') }]} onchange={(e) => house.like({ end: e.detail.value as 'left' })}></ewo-segmented>
    </div>
    <ewo-field label={t('settings.number')} value={house.taste.number} maxlength={4} onchange={(e) => house.like({ number: e.detail.value })}></ewo-field>
    <div class="line tall"><span>{t('settings.light')}</span>
      <ewo-segmented stretch label={t('settings.light')} value={house.taste.light} options={[{ value: 'real', label: t('settings.real') }, { value: 'day', label: t('settings.day') }, { value: 'night', label: t('settings.night') }]} onchange={(e) => house.like({ light: e.detail.value as 'real' })}></ewo-segmented>
    </div>
  </section>
  <section>
    <h3 class="label">{t('settings.remind')}</h3>
    <p>{t('settings.remindText')}</p>
    <ewo-button size="lg" disabled={!house.duties.length} onclick={() => remind(house.duties)}><CalendarPlus slot="start" size={18} />{t('settings.remindButton')}</ewo-button>
  </section>
  <section>
    <h3 class="label">{t('settings.data')}</h3>
    <p>{t('settings.dataText')}</p>
    <div class="two"><ewo-button size="lg" stretch onclick={() => void backup()}>{t('settings.export')}</ewo-button><ewo-button size="lg" stretch onclick={() => picker?.click()}>{t('settings.import')}</ewo-button></div>
    <input bind:this={picker} type="file" accept=".json,application/json" hidden onchange={async (e) => {
      const input = e.currentTarget;
      const file = input.files?.[0];
      input.value = '';
      if (file && (await restore(file))) open = false;
    }} />
  </section>
</ewo-sheet>

<style>
  section { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.85rem; padding-block: 0.25rem 1.1rem; }
  section + section { padding-top: 1.1rem; border-top: 1px solid var(--ewo-line); }
  p { line-height: 1.5; color: var(--ewo-fg-2); }
  .line { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem 1rem; }
  .line.tall { display: grid; justify-content: stretch; }
  .colours { display: flex; gap: 0; margin-right: -6px; }
  .colours button { display: grid; place-items: center; width: 40px; height: 44px; padding: 0; border: 0; background: none; }
  .colours button::before { content: ''; width: 28px; height: 28px; border-radius: 99px; background: var(--c); box-shadow: 0 0 0 1px var(--ewo-line-strong); }
  .colours button[aria-checked='true']::before { box-shadow: 0 0 0 3px var(--ewo-bg-raised), 0 0 0 6px var(--ewo-fg); }
  .two { display: flex; flex-wrap: wrap; gap: 0.6rem; }
  .two ewo-button { flex: 1 1 11rem; }
</style>
