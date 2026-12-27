// When and how often, in words.
import { daysBetween, type Duty, type Rhythm, type Status } from './duties.ts';
import { locale, t } from './i18n.svelte.ts';

const tag = () => (locale() === 'de' ? 'de-DE' : 'en-GB');
export const clock = (at: number) => new Date(at).toLocaleTimeString(tag(), { hour: '2-digit', minute: '2-digit' });
export const weekday = (at: number) => new Date(at).toLocaleDateString(tag(), { weekday: 'long' });
export const nameOf = (d: Pick<Duty, 'name' | 'prop'>) => d.name || t(`thing.${d.prop}`);

export function when(d: Duty, s: Status, now: number): string {
  const r = d.rhythm;
  if (s.due) {
    if (r.every === 'times') return t('when.since', { time: clock(s.at) });
    if (r.every === 'week') return t(r.eve && daysBetween(s.at, now) === 0 ? 'when.pickup' : 'when.pickupToday');
    return s.late === 0 ? t('when.today') : s.late === 1 ? t('when.late1') : t('when.late', { n: s.late });
  }
  const n = daysBetween(now, s.at);
  const exact = r.every === 'times' || r.every === 'week';
  if (n === 0) return t('when.todayAt', { time: clock(s.at) });
  if (n === 1) return exact ? t('when.tomorrowAt', { time: clock(s.at) }) : t('when.tomorrow');
  return n < 7 ? weekday(s.at) : t('when.in', { n });
}
export function rhythm(r: Rhythm): string {
  if (r.every === 'times') return t('every.times', { times: r.times.length > 1 ? r.times.slice(0, -1).join(', ') + t('every.and') + r.times.at(-1) : r.times[0] });
  if (r.every === 'days') return r.days === 1 ? t('every.day') : t('every.days', { n: r.days });
  const day = weekday(new Date(2026, 0, 4 + r.day).getTime());
  return r.weeks === 1 ? t('every.week', { day }) : t('every.weeks', { day, n: r.weeks });
}
export const countdown = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(s / 60);
  return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${m}:${String(s % 60).padStart(2, '0')}`;
};
