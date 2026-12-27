<script lang="ts">
  import { CalendarPlus, House as HouseIcon } from '@lucide/svelte';
  import type { Language, Theme } from '../lib/defaults.ts';
  import { backup, remind, restore } from '../lib/files.ts';
  import { house } from '../lib/house.svelte.ts';
  import { language, setLanguage, t } from '../lib/i18n.svelte.ts';
  import { theme } from '../lib/theme.svelte.ts';
  let { open = $bindable(false), onhouse }: { open?: boolean; onhouse: () => void } = $props();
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
    <ewo-button size="lg" onclick={onhouse}><HouseIcon slot="start" size={18} />{t('house.change')}</ewo-button>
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
  .line.tall { display: grid; gap: 0.5rem; }
  .two { display: flex; flex-wrap: wrap; gap: 0.6rem; }
  .two ewo-button { flex: 1 1 11rem; }
</style>
