// The second t of "Triton", redrawn as a trident (TritonWord.astro). ?trident=<id> on the home page.
// Measured from the font (Old Standard TT): crossbar y 283–308, stem x 102–174, baseline y 737.5,
// in thousandths of an em over the t's 0.35em × 0.95em box. Below y ≈ 310 the real glyph shows.
export const TRIDENTS = [
  { id: 'none', name: 'Plain t', blurb: 'The t as the typeface draws it, for comparison.' },
  { id: 'spear', name: 'Spear', blurb: 'The stem rises into a spear point at the t’s own height; the hairline crossbar bends up into two slim tines, mirrored about the stem.' },
  { id: 'flared', name: 'Flared', blurb: 'The same, with the outer tines leaning outward like a classical trident head.' },
  { id: 'short', name: 'Short', blurb: 'A lower, quieter head: the t keeps its height and only hints at the trident.' },
] as const;
export type TridentId = (typeof TRIDENTS)[number]['id'];
export const DEFAULT_TRIDENT: TridentId = 'none';
