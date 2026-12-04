// Project leads, from the `team` lists in src/content/projects (e.g. "Tristan Lee (Software lead)").
// A headshot shows when public/leads/<first-last>.jpg exists; otherwise a placeholder.
import { existsSync } from 'node:fs';
import { join } from 'node:path';

export type Lead = { name: string; role: string; slug: string; photo?: string };

export const slugify = (name: string) =>
  name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export function parseLead(entry: string): Lead {
  const m = entry.match(/^(.*?)\s*\((.*)\)\s*$/);
  const name = (m ? m[1] : entry).trim();
  const role = m ? m[2].trim() : 'Lead';
  const slug = slugify(name);
  const file = join(process.cwd(), 'public', 'leads', `${slug}.jpg`);
  return { name, role, slug, photo: existsSync(file) ? `/leads/${slug}.jpg` : undefined };
}
