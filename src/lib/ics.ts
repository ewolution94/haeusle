// The duties as calendar entries with an alarm. A web page can't ring by itself while it's closed and
// this one has no server to do it, so the phone's own calendar reminds: made here, on the device.
import { dateKey, status, type Duty } from './duties.ts';

const pad = (n: number) => String(n).padStart(2, '0');
/** Local time without a zone: eight in the morning stays eight in the morning. */
const stamp = (t: number) => {
  const d = new Date(t);
  return `${dateKey(t).replaceAll('-', '')}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
};
const escape = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');
/** Lines of at most 75 bytes; the rest goes on after a space. */
function fold(line: string) {
  const out: string[] = [];
  let now = '';
  let bytes = 0;
  for (const c of line) {
    const n = new TextEncoder().encode(c).length;
    if (bytes + n > 73) {
      out.push(now);
      now = ' ';
      bytes = 1;
    }
    now += c;
    bytes += n;
  }
  return [...out, now].join('\r\n');
}

function events(duty: Duty, now: number): { start: number; rule: string; key: string }[] {
  const r = duty.rhythm;
  if (r.every === 'times') {
    return r.times.map((time) => {
      const [h, m] = time.split(':').map(Number);
      const d = new Date(now);
      const start = new Date(d.getFullYear(), d.getMonth(), d.getDate() + (d.getHours() * 60 + d.getMinutes() >= h * 60 + m ? 1 : 0), h, m).getTime();
      return { start, rule: 'FREQ=DAILY', key: time.replace(':', '') };
    });
  }
  const s = status(duty, now);
  if (r.every === 'days') {
    const d = new Date(s.due ? now : s.at);
    let start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 9).getTime();
    if (start <= now) start = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 9).getTime();
    return [{ start, rule: `FREQ=DAILY;INTERVAL=${r.days}`, key: 'd' }];
  }
  const d = new Date(s.at);
  return [{ start: new Date(d.getFullYear(), d.getMonth(), d.getDate(), r.eve ? 18 : 7).getTime(), rule: `FREQ=WEEKLY;INTERVAL=${r.weeks}`, key: 'w' }];
}

export function calendar(duties: Duty[], nameOf: (d: Duty) => string, now: number) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Haeusle//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const duty of duties) {
    for (const e of events(duty, now)) {
      const name = escape(nameOf(duty));
      lines.push(
        'BEGIN:VEVENT', `UID:${duty.id}-${e.key}@haeusle`, `DTSTAMP:${new Date(now).toISOString().replace(/[-:]|\.\d+/g, '')}`,
        `DTSTART:${stamp(e.start)}`, 'DURATION:PT10M', `RRULE:${e.rule}`, `SUMMARY:${name}`, 'TRANSP:TRANSPARENT',
        'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${name}`, 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT',
      );
    }
  }
  return [...lines, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}
