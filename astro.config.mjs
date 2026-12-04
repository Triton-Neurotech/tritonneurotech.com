// @ts-check
import { defineConfig } from 'astro/config';
import { nobreakIntegration } from './src/lib/nobreak.mjs';

export default defineConfig({
  site: 'https://tritonneurotech.com',
  devToolbar: { enabled: false },
  // keep times, dates and ranges on one line (see src/lib/nobreak.mjs)
  integrations: [nobreakIntegration()],
  // old addresses from the previous site
  redirects: {
    '/officers': '/people/',
    '/news': '/calendar/',
    '/events': '/calendar/',
  },
});
