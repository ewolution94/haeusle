// The house's state: the duties, the clock, what's been earned. Kept in this browser and nowhere else.
import { toast } from '../../vendor/ewo/elements/toaster.js';
import { earned, LOG, minutes, status, TREASURES, type Duty, type PropId, type TreasureId } from './duties.ts';
import { t } from './i18n.svelte.ts';
import type { Building } from './plan.ts';
import { fresh, readSaved, readTaste, type Saved, type Taste, type Timer } from './saved.ts';

const HOUSE = 'haeusle:house';
const TASTE = 'haeusle:taste';

function read(key: string): { raw: string | null; value: unknown } {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(key);
    return { raw, value: raw === null ? undefined : JSON.parse(raw) };
  } catch {
    return { raw, value: undefined };
  }
}

export type Slot = PropId | `note:${number}`;

class House {
  now = $state(Date.now());
  /** Nobody has been here before. */
  first = false;
  #saved = $state.raw<Saved>(fresh(Date.now()));
  taste = $state.raw<Taste>(readTaste(undefined));
  #told = false;
  /** Taps so close together that the second is the first one's echo. */
  #last = { id: '', at: -Infinity };

  constructor() {
    const { raw, value } = read(HOUSE);
    const saved = readSaved(value, this.now);
    if (saved) this.#saved = saved;
    else if (raw === null) this.first = true;
    else {
      try {
        localStorage.setItem(`${HOUSE}:damaged`, raw);
      } catch {}
      setTimeout(() => toast(t('say.damaged'), { tone: 'bad', duration: 9000 }), 600);
    }
    this.taste = readTaste(read(TASTE).value);
    // Another tab has changed something: take it over, and write nothing back.
    addEventListener('storage', (e) => {
      if (e.key === HOUSE) this.#saved = readSaved(read(HOUSE).value, Date.now()) ?? this.#saved;
      if (e.key === TASTE) this.taste = readTaste(read(TASTE).value);
    });
    const tick = () => (this.now = Date.now());
    setInterval(() => !document.hidden && (this.timers.length || Date.now() - this.now > 15_000) && tick(), 1000);
    document.addEventListener('visibilitychange', () => !document.hidden && tick());
  }

  #write(key: string, value: unknown) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      if (!this.#told) void navigator.storage?.persist?.().catch(() => {});
      this.#told = true;
    } catch {
      if (!this.#told) toast(t('say.full'), { tone: 'bad', duration: 8000 });
      this.#told = true;
    }
  }
  #set(change: Partial<Saved>) {
    this.#saved = { ...this.#saved, ...change };
    this.now = Date.now();
    this.#write(HOUSE, this.#saved);
  }
  get duties() {
    return this.#saved.duties;
  }
  get total() {
    return this.#saved.total;
  }
  get opened() {
    return this.#saved.opened;
  }
  get timers() {
    return this.#saved.timers;
  }

  #all = $derived(this.duties.map((duty) => ({ duty, status: status(duty, this.now), timer: this.timers.find((q) => q.duty === duty.id) })));
  /** Every duty with how it stands. */
  get all() {
    return this.#all;
  }
  due = $derived(this.all.filter((d) => d.status.due && !d.timer).sort((a, b) => a.status.at - b.status.at));
  coming = $derived(this.all.filter((d) => !d.status.due && !d.timer).sort((a, b) => a.status.at - b.status.at));
  running = $derived(this.all.filter((d) => d.timer));

  /** Where a duty lives in the house: its thing, or its own note on the board. */
  slot(duty: Duty): Slot {
    return duty.prop === 'note' ? `note:${this.duties.filter((d) => d.prop === 'note').indexOf(duty)}` : duty.prop;
  }
  at(slot: Slot) {
    return this.all.find((d) => this.slot(d.duty) === slot);
  }

  /** Marks it as done now; gives back the way to undo it, or nothing for an echo of the last tap. */
  done(id: string): { undo: () => void; timer?: Timer } | undefined {
    const at = Date.now();
    if (this.#last.id === id && at - this.#last.at < 600) return;
    this.#last = { id, at };
    const duty = this.duties.find((d) => d.id === id);
    if (!duty) return;
    const long = minutes(duty, at);
    const timer = long ? { duty: id, start: at, end: at + long * 60_000 } : undefined;
    this.#set({
      duties: this.duties.map((d) => (d.id === id ? { ...d, log: [...d.log, at].slice(-LOG) } : d)),
      total: this.total + 1,
      timers: timer ? [...this.timers.filter((q) => q.duty !== id), timer] : this.timers,
    });
    let undone = false;
    return {
      timer,
      undo: () => {
        if (undone) return;
        undone = true;
        this.#last.at = -Infinity;
        this.#set({
          duties: this.duties.map((d) => (d.id === id ? { ...d, log: d.log.filter((q) => q !== at) } : d)),
          total: Math.max(0, this.total - 1),
          timers: this.timers.filter((q) => q.duty !== id || q.start !== at),
        });
      },
    };
  }
  finish(id: string) {
    this.#set({ timers: this.timers.filter((q) => q.duty !== id) });
  }
  save(duty: Duty) {
    const known = this.duties.some((d) => d.id === duty.id);
    // The clock may have run on while the editor was open: what has been done stays.
    this.#set({ duties: known ? this.duties.map((d) => (d.id === duty.id ? { ...duty, log: d.log } : d)) : [...this.duties, duty] });
  }
  remove(id: string) {
    const i = this.duties.findIndex((d) => d.id === id);
    if (i < 0) return () => {};
    const duty = this.duties[i];
    this.#set({ duties: this.duties.filter((d) => d.id !== id), timers: this.timers.filter((q) => q.duty !== id) });
    return () => {
      if (this.duties.some((d) => d.id === id)) return;
      const taken = duty.prop !== 'note' && this.duties.some((d) => d.prop === duty.prop);
      this.#set({ duties: this.duties.toSpliced(i, 0, taken ? { ...duty, prop: 'note' } : duty) });
    };
  }

  // ── Treasures ─────────────────────────────────────────────────────────────────────────────────────
  waiting = $derived(earned(this.total) > this.opened);
  treasures = $derived(TREASURES.slice(0, this.opened).map(([id]) => id).filter((id) => !this.#saved.hidden.includes(id)));
  shown(id: TreasureId) {
    return !this.#saved.hidden.includes(id);
  }
  show(id: TreasureId, yes: boolean) {
    const { hidden } = this.#saved;
    this.#set({ hidden: yes ? hidden.filter((h) => h !== id) : [...hidden.filter((h) => h !== id), id] });
  }
  /** The next parcel is opened: what's in it. */
  unpack(): TreasureId | undefined {
    if (!this.waiting) return;
    const id = TREASURES[this.opened][0];
    this.#set({ opened: this.opened + 1 });
    return id;
  }

  like(change: Partial<Taste>) {
    this.taste = readTaste({ ...this.taste, ...change });
    this.#write(TASTE, this.taste);
  }
  build(change: Partial<Building>) {
    this.like({ building: { ...this.taste.building, ...change } });
  }
  /** Been here once. */
  met() {
    this.first = false;
    this.#set({});
  }

  backup() {
    return JSON.stringify({ app: 'haeusle', at: new Date().toISOString(), house: this.#saved, taste: this.taste }, null, 2);
  }
  restore(text: string) {
    try {
      const v = JSON.parse(text);
      const saved = v?.app === 'haeusle' ? readSaved(v.house, Date.now()) : undefined;
      if (!saved) return false;
      this.#set(saved);
      this.like(readTaste(v.taste));
      return true;
    } catch {
      return false;
    }
  }
}
export const house = new House();
