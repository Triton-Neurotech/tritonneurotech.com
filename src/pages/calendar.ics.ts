// /calendar.ics: the same Notion snapshot as /calendar, as a subscribable feed.
import type { APIRoute } from 'astro';
import { items, firstDay, lastDay } from '../lib/calendar';

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[,;]/g, (c) => '\\' + c);
const ymd = (s: string) => s.replaceAll('-', '');
const utc = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
const nextDay = (s: string) => {
  const d = new Date(`${s}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};
// RFC 5545: lines over 75 octets are folded.
const fold = (line: string) => {
  const out: string[] = [];
  let cur = '';
  for (const ch of line) {
    if (Buffer.byteLength(cur + ch) > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = '';
    }
    cur += ch;
  }
  return [...out, cur].join('\r\n ');
};

export const GET: APIRoute = () => {
  const stamp = utc(new Date().toISOString());
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Triton NeuroTech//Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Triton NeuroTech',
    'X-WR-TIMEZONE:America/Los_Angeles',
    'REFRESH-INTERVAL;VALUE=DURATION:PT6H',
  ];
  for (const e of items) {
    const title = (e.type === 'deadline' ? 'Deadline: ' : '') + e.title + (e.tentative ? ' (tentative)' : '');
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.id}@tritonneurotech.com`,
      `DTSTAMP:${stamp}`,
      ...(e.allDay
        ? [`DTSTART;VALUE=DATE:${ymd(firstDay(e))}`, `DTEND;VALUE=DATE:${ymd(nextDay(lastDay(e)))}`]
        : [`DTSTART:${utc(e.start)}`, `DTEND:${utc(e.end ?? new Date(+new Date(e.start) + 3600e3).toISOString())}`]),
      `SUMMARY:${esc(title)}`,
      `CATEGORIES:${e.type === 'deadline' ? 'Deadline' : 'Event'}`,
      'TRANSP:TRANSPARENT',
      'URL:https://tritonneurotech.com/calendar/',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return new Response(lines.map(fold).join('\r\n') + '\r\n', {
    headers: { 'Content-Type': 'text/calendar; charset=utf-8' },
  });
};
