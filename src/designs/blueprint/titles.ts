// Hero title treatments for the club's name, selected on the home page with ?title=<id>.
export const TITLES = [
  { id: 'classic', name: 'Classic', blurb: 'The plain serif name, all navy, no effects. The baseline to compare against.' },
  { id: 'wordmark', name: 'Wordmark', blurb: 'Like the official logo: TRITON in small spaced capitals over a big italic NeuroTech.' },
  { id: 'twotone', name: 'Two-tone', blurb: '“Tech” printed in pink.' },
  { id: 'highlight', name: 'Highlighter', blurb: 'A soft pink marker stroke behind “NeuroTech”.' },
  { id: 'signal', name: 'Signal letters', blurb: 'The letters of “NeuroTech” sit on a faint EEG baseline, a little up and down, like a recording.' },
  { id: 'outline', name: 'Outline', blurb: '“Triton” as an outlined, engraved word; “NeuroTech” solid beneath it.' },
] as const;
export const DEFAULT_TITLE = 'highlight';
