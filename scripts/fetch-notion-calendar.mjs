// Pulls the club's Notion "Calendar" database into src/data/calendar.json,
// the snapshot the /calendar page and /calendar.ics are built from.
//
//   NOTION_TOKEN=... NOTION_CALENDAR_DB_ID=... node scripts/fetch-notion-calendar.mjs [--strict]
//
// Without NOTION_TOKEN it does nothing, so the build uses the committed snapshot.
// If Notion fails it keeps the old snapshot and only warns, unless --strict is
// passed (the GitHub Action uses --strict so a broken token shows up as a red run).
//
// Only rows officers mark public ever reach the file (the repo is public):
//   - the "Show on website" checkbox must be ticked (missing or unticked = hidden);
//   - and, as a safety net, Type must be Event or Deadline, so Marketing, Task and
//     the untyped "Week N" marker rows never show even if ticked.
// Consecutive all-day rows with the same name (e.g. HACKATHON on Feb 6 and Feb 7)
// become one multi-day item. See docs/notion-calendar.md.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const OUT = new URL('../src/data/calendar.json', import.meta.url);
const TZ = 'America/Los_Angeles';
const PUBLIC_TYPES = { Event: 'event', Deadline: 'deadline' };
const TENTATIVE = /\b(potential|tentative|tbd|tba)\b|\?$/i;
const SHOW_PROP = 'Show on website';

const strict = process.argv.includes('--strict');
const token = process.env.NOTION_TOKEN?.trim();
const dbId = process.env.NOTION_CALENDAR_DB_ID?.trim().replace(/-/g, '');

function bail(msg) {
  if (strict) {
    console.error(`calendar: ${msg}`);
    process.exit(1);
  }
  console.warn(`calendar: ${msg}. Keeping the committed snapshot.`);
  process.exit(0);
}

if (!token) {
  if (strict) bail('NOTION_TOKEN is not set');
  console.log('calendar: no NOTION_TOKEN, using the committed snapshot (src/data/calendar.json).');
  process.exit(0);
}
if (!dbId) bail('NOTION_CALENDAR_DB_ID is not set');

async function queryAll() {
  const pages = [];
  let cursor;
  do {
    const res = await fetch(`https://api.notion.com/v1/databases/${dbId}/query`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Notion-Version': '2022-06-28',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        page_size: 100,
        start_cursor: cursor,
      }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      // Notion's error message never contains the token.
      throw new Error(`Notion API ${res.status}: ${body.code ?? ''} ${body.message ?? ''}`.trim());
    }
    const data = await res.json();
    pages.push(...data.results);
    cursor = data.has_more ? data.next_cursor : undefined;
  } while (cursor);
  return pages;
}

// "GMT-08:00" -> "-08:00" for the LA offset at a given instant.
function laOffset(date) {
  const name = new Intl.DateTimeFormat('en-US', { timeZone: TZ, timeZoneName: 'longOffset' })
    .formatToParts(date)
    .find((p) => p.type === 'timeZoneName').value;
  return name === 'GMT' ? '+00:00' : name.slice(3);
}

// Any Notion date string -> "YYYY-MM-DD" (all-day) or "YYYY-MM-DDTHH:MM:00-08:00" in LA time.
function toLA(s) {
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  // Notion sends wall time with no offset when the date has its own time zone set; treat it as LA.
  if (!/(Z|[+-]\d{2}:\d{2})$/.test(s)) {
    const guess = new Date(`${s.slice(0, 19)}Z`);
    const off = laOffset(new Date(+guess + 8 * 3600e3));
    return `${s.slice(0, 16)}:00${off}`;
  }
  const d = new Date(s);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(d).map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:00${laOffset(d)}`;
}

function normalize(pages) {
  const items = [];
  for (const p of pages) {
    const props = p.properties ?? {};
    const titleProp = Object.values(props).find((v) => v.type === 'title');
    const title = (titleProp?.title ?? []).map((t) => t.plain_text).join('').replace(/\s+/g, ' ').trim();
    const type = PUBLIC_TYPES[props.Type?.select?.name];
    const date = props.Date?.date;
    if (!title || !type || !date?.start || p.archived || p.in_trash) continue;
    if (props[SHOW_PROP]?.checkbox !== true) continue;
    const start = toLA(date.start);
    let end = toLA(date.end);
    if (end === start) end = null;
    items.push({
      id: p.id.replace(/-/g, ''),
      title,
      type,
      start,
      end,
      allDay: start.length === 10,
      tentative: TENTATIVE.test(title),
    });
  }
  items.sort((a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title));
  return mergeRuns(items);
}

const nextDay = (ymd) => new Date(Date.parse(`${ymd}T00:00:00Z`) + 864e5).toISOString().slice(0, 10);

// "Hackathon (Day 2)" continues "Hackathon".
const baseTitle = (t) => t.replace(/\s*\((day|part)\s*\d+\)$/i, '');

// Same name + type, all-day, and starting the day after the previous one ends -> one range.
function mergeRuns(items) {
  const out = [];
  for (const e of items) {
    const prev = out.findLast((p) => p.allDay && e.allDay && baseTitle(p.title) === baseTitle(e.title) && p.type === e.type);
    if (prev && nextDay(prev.end ?? prev.start) === e.start) {
      prev.end = e.end ?? e.start;
      continue;
    }
    out.push(e);
  }
  return out;
}

try {
  const items = normalize(await queryAll());
  const old = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : { items: [] };
  if (!items.length && old.items.length && process.env.ALLOW_EMPTY !== '1') {
    bail('Notion returned no public items; refusing to empty the calendar (set ALLOW_EMPTY=1 to allow)');
  }
  // No timestamp in the file, so it only changes when the calendar does.
  const next = JSON.stringify({ source: 'notion', timeZone: TZ, items }, null, 2) + '\n';
  if (existsSync(OUT) && readFileSync(OUT, 'utf8') === next) {
    console.log(`calendar: ${items.length} items, no change.`);
  } else {
    writeFileSync(OUT, next);
    console.log(`calendar: wrote ${items.length} items to src/data/calendar.json.`);
  }
} catch (err) {
  bail(err.message);
}
