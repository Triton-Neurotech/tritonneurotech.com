// Colour + style treatments for TntMark. Colours/weights live in logo.css (.lm-look-<id>);
// this list adds the structural bits a look needs (badge shape, filled silhouette, etc).
export interface Look {
  id: string;
  name: string;
  note: string;
  badge?: 'circle' | 'square';
  fill?: boolean; // filled brain silhouette
  knock?: boolean; // stem knocked out in the paper colour inside the silhouette
  engrave?: boolean; // every line drawn twice: a hollow, double-ruled look
}
export const LOOKS: Look[] = [
  { id: 'official', name: 'Official two-tone', note: 'The club file “TNT Logo Square – Blue and Grey”: UCSD blue brain and circuits, grey letters.' },
  { id: 'navy', name: 'Solid navy', note: 'One colour, the site’s navy. Prints and embroiders anywhere.' },
  { id: 'hairline', name: 'Hairline', note: 'Monoline, very thin: the same contrast as the Old Standard serif.' },
  { id: 'bold', name: 'Heavy', note: 'Fat, confident strokes; holds up on stickers and at 16 px.' },
  { id: 'knockout', name: 'Silhouette', note: 'A solid navy brain with the circuits cut out of it in white.', fill: true, knock: true },
  { id: 'dots', name: 'Solid nodes', note: 'Line brain, every node filled in like a solder pad.' },
  { id: 'nodes', name: 'Nodes forward', note: 'Bigger rings in navy over pale, thin traces.' },
  { id: 'pink', name: 'Navy + pink', note: 'Navy brain, the letters (or trident) in the site pink.' },
  { id: 'triton', name: 'Triton blue + gold', note: 'UC San Diego blue with Triton gold letters.' },
  { id: 'engraved', name: 'Engraved', note: 'Every line double-ruled and hollow, like an etched plate.', engrave: true },
  { id: 'pinkbadge', name: 'Pink on navy tile', note: 'All pink on a rounded navy square: a sticker or avatar.', badge: 'square' },
  { id: 'circle', name: 'Circle seal', note: 'White mark inside a navy disc, pink stem node.', badge: 'circle' },
  { id: 'app', name: 'App icon', note: 'UCSD-blue rounded square, white brain, gold letters.', badge: 'square' },
  { id: 'tile', name: 'White on navy tile', note: 'The whole mark in white on a rounded navy square.', badge: 'square' },
];
export const look = (id: string) => LOOKS.find((l) => l.id === id) ?? LOOKS[0];
