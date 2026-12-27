// Files out of the page: the calendar and the backup. On a phone the backup goes through the share sheet;
// the calendar can't, because the iPhone's offers only Files for it. Opened as a page, Safari shows the events.
import { toast } from '../../vendor/ewo/elements/toaster.js';
import type { Duty } from './duties.ts';
import { house } from './house.svelte.ts';
import { t } from './i18n.svelte.ts';
import { calendar } from './ics.ts';
import { nameOf } from './words.ts';

async function give(name: string, type: string, text: string) {
  const file = new File([text], name, { type });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false;
    }
  }
  const url = URL.createObjectURL(file);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
  return true;
}
const APPLE = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export async function remind(duties: Duty[]) {
  if (!duties.length) return;
  const text = calendar(duties, nameOf, Date.now());
  if (APPLE) {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar' }));
    location.href = url;
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } else if (await give('haeusle.ics', 'text/calendar', text)) toast(t('say.calendar'));
}
export const backup = () => give(`haeusle-${new Date().toISOString().slice(0, 10)}.json`, 'application/json', house.backup());
export async function restore(file: File) {
  const ok = file.size < 2_000_000 && house.restore(await file.text());
  toast(t(ok ? 'say.restored' : 'say.badBackup'), { tone: ok ? 'ok' : 'bad' });
  return ok;
}
