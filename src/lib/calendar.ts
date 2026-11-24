// The club calendar, from the Notion snapshot in src/data/calendar.json
// (refreshed by scripts/fetch-notion-calendar.mjs; see docs/notion-calendar.md).
// All-day items are "YYYY-MM-DD"; timed ones are ISO strings in LA time with an offset.
import snapshot from '../data/calendar.json';

export type CalItem = {
  id: string;
  title: string;
  type: 'event' | 'deadline';
  start: string;
  end: string | null;
  allDay: boolean;
  tentative: boolean;
};

export const TZ = 'America/Los_Angeles';
export const items = snapshot.items as CalItem[];

export const firstDay = (e: CalItem) => e.start.slice(0, 10);
export const lastDay = (e: CalItem) => (e.end ?? e.start).slice(0, 10);

/** "YYYY-MM-DD" for a moment, in LA. */
export function laDate(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

// Calendar dates are formatted as UTC midnight so the day never shifts.
const day = (ymd: string) => new Date(`${ymd}T00:00:00Z`);
const fmt = (ymd: string, o: Intl.DateTimeFormatOptions) => day(ymd).toLocaleDateString('en-US', { ...o, timeZone: 'UTC' });
export const weekday = (ymd: string) => fmt(ymd, { weekday: 'short' });
export const monthDay = (ymd: string) => fmt(ymd, { month: 'short', day: 'numeric' });
export const monthName = (ym: string) => fmt(`${ym}-01`, { month: 'long', year: 'numeric' });

export function clock(iso: string) {
  const [h, m] = iso.slice(11, 16).split(':').map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`;
}

/** "4:30–7:30pm", "Jan 19 – 21", "Feb 6 – Mar 2", or "" for a single all-day item. */
export function whenText(e: CalItem) {
  if (!e.allDay) {
    const a = clock(e.start);
    if (!e.end) return a;
    const b = clock(e.end);
    const sameDay = firstDay(e) === lastDay(e);
    if (!sameDay) return `${a}, ${monthDay(firstDay(e))} – ${b}, ${monthDay(lastDay(e))}`;
    return a.slice(-2) === b.slice(-2) ? `${a.slice(0, -2)}–${b}` : `${a}–${b}`;
  }
  const s = firstDay(e);
  const l = lastDay(e);
  if (s === l) return '';
  return s.slice(0, 7) === l.slice(0, 7) ? `${monthDay(s)} – ${Number(l.slice(8))}` : `${monthDay(s)} – ${monthDay(l)}`;
}

export const covers = (e: CalItem, ymd: string) => firstDay(e) <= ymd && ymd <= lastDay(e);

function addDays(ymd: string, n: number) {
  const d = day(ymd);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export type Month = { ym: string; weeks: { date: string; inMonth: boolean; items: CalItem[] }[][] };

/** Sunday-first month grids from the first to the last month with items. */
export function months(list = items): Month[] {
  if (!list.length) return [];
  const from = list.map(firstDay).sort()[0].slice(0, 7);
  const to = list.map(lastDay).sort().at(-1)!.slice(0, 7);
  const out: Month[] = [];
  for (let ym = from; ym <= to; ym = addDays(`${ym}-28`, 7).slice(0, 7)) {
    const first = `${ym}-01`;
    let cur = addDays(first, -day(first).getUTCDay());
    const weeks: Month['weeks'] = [];
    while (weeks.length === 0 || cur.slice(0, 7) === ym) {
      const week = [];
      for (let i = 0; i < 7; i++, cur = addDays(cur, 1)) {
        week.push({ date: cur, inMonth: cur.slice(0, 7) === ym, items: list.filter((e) => covers(e, cur)) });
      }
      weeks.push(week);
    }
    out.push({ ym, weeks });
  }
  return out;
}
