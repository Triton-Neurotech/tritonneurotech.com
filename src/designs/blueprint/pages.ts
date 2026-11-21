// Blueprint, multi-page: every chapter of the old one-page plate is now its own page.
import { site } from '../../site.config';

export const BASE = '';
export const href = (slug: string) => (slug ? `${BASE}/${slug}/` : '/');

export interface PageDef {
  slug: string;
  num: string;
  title: string;
  blurb: string;
  fig: string;
  cell: string;
  where: string;
  seed: number;
}

// Each page is a new figure on the plate: a different cell from a different part of the
// nervous system, drawn small beside the page title. It fires when the trace reaches it.
export const pages: PageDef[] = [
  { slug: 'about', num: '01', title: 'About', blurb: 'Who we are, where we work, and what we have done since 2018.', fig: 'Fig. 2', cell: 'Pyramidal cell', where: 'cortex', seed: 11 },
  { slug: 'programs', num: '02', title: 'Programs', blurb: 'Project teams, fall bootcamps, the conference and events all quarter.', fig: 'Fig. 3', cell: 'Bipolar cell', where: 'retina', seed: 4 },
  { slug: 'projects', num: '03', title: 'Projects', blurb: 'This year’s five project teams, and who leads them.', fig: 'Fig. 4', cell: 'Purkinje cell', where: 'cerebellum', seed: 23 },
  { slug: 'calendar', num: '04', title: 'Calendar', blurb: 'What’s coming up, weekly workdays, and news from the club.', fig: 'Fig. 5', cell: 'Motor neuron', where: 'spinal cord', seed: 8 },
  { slug: 'people', num: '05', title: 'People', blurb: 'The officers who run the workdays, bootcamps and events.', fig: 'Fig. 6', cell: 'Interneuron', where: 'hippocampus', seed: 31 },
  { slug: 'join', num: '06', title: 'Join', blurb: 'No experience needed. Start with a bootcamp.', fig: 'Fig. 7', cell: 'Growth cone', where: 'in culture', seed: 17 },
];
export const page = (slug: string) => pages.find((p) => p.slug === slug)!;
export const nextOf = (slug: string) => pages[(pages.findIndex((p) => p.slug === slug) + 1) % pages.length];

export const programs = [
  { n: '2.1', title: 'Projects', em: 'year-long teams', body: 'Small teams build brain–computer interfaces and run EEG and EMG research from fall to spring, then present at the conference.', href: href('projects'), link: 'See projects' },
  { n: '2.2', title: 'Bootcamps', em: 'no experience needed', body: 'Fall bootcamp sessions on EEG, EMG, deep learning and hardware. No experience needed, and they lead straight into project teams.', href: href('calendar'), link: 'See dates' },
  { n: '2.3', title: 'Conference', em: 'co-hosted', body: 'We co-host the annual California Neurotechnology Conference with UC Berkeley, UCLA, UC Davis, UC Santa Barbara, USC, Stanford and others.', href: site.links.conference, link: 'Conference site' },
  { n: '2.4', title: 'Events', em: 'all quarter', body: 'Speakers, lab panels, symposiums, showcases, journal club and socials. Open to every major.', href: href('calendar'), link: 'See calendar' },
];

export const fmtDate = (d: Date) =>
  d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
