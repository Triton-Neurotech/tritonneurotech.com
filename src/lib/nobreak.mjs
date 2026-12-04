// Keeps short units of text on one line, so phones never break "5–7 PM" after the
// dash, "January" away from "14", or "5-minute" at the hyphen. Applied when the site
// is built, so the Markdown files stay plain text for whoever edits them on GitHub.
const NB = ' '; // no-break space
const WJ = '⁠'; // word joiner: no break, no width
const NBH = '‑'; // non-breaking hyphen
const MONTHS = 'January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec';

export function nobreak(text) {
  if (!text) return text;
  return text
    .replace(new RegExp(`\\b(${MONTHS}) (\\d{1,2})\\b`, 'g'), `$1${NB}$2`)
    .replace(/(\d) (AM|PM|am|pm|ms|Hz|kHz|mm)\b/g, `$1${NB}$2`)
    .replace(/(\d|AM|PM)–(\d)/g, `$1${WJ}–${WJ}$2`)
    .replace(/\b(\d+)-(minute|hour|day|week|channel|layer|bit|axis|stage)\b/g, `$1${NBH}$2`)
    .replace(/\btwo-stage\b/g, `two${NBH}stage`)
    // hyphenated words never break at the hyphen ("Workload-Adaptive", "Bio-plausible")
    .replace(/(^|[\s(“"])([A-Za-z]{2,})-(?=[A-Za-z]{2,})/g, (m, a, w) => `${a}${w}${NBH}`)
    // "+ LDA" never starts a line
    .replace(/ \+ /g, `${NB}+ `);
}

// Applies nobreak() to the text of built HTML (never inside tags, scripts or styles).
export function nobreakHtml(html) {
  let skip = false;
  return html
    .split(/(<[^>]+>)/)
    .map((part) => {
      if (part.startsWith('<')) {
        if (/^<(script|style|code|pre|title|textarea)\b/i.test(part)) skip = true;
        else if (/^<\/(script|style|code|pre|title|textarea)>/i.test(part)) skip = false;
        return part;
      }
      return skip ? part : nobreak(part);
    })
    .join('');
}

// Astro integration: runs over every page once the build is done.
export function nobreakIntegration() {
  return {
    name: 'nobreak',
    hooks: {
      'astro:build:done': async ({ dir }) => {
        const { readdir, readFile, writeFile } = await import('node:fs/promises');
        const { fileURLToPath } = await import('node:url');
        const { join } = await import('node:path');
        const root = fileURLToPath(dir);
        const files = (await readdir(root, { recursive: true })).filter((f) => f.endsWith('.html'));
        for (const f of files) {
          const p = join(root, f);
          await writeFile(p, nobreakHtml(await readFile(p, 'utf8')));
        }
      },
    },
  };
}
