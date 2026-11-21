// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://tritonneurotech.com',
  devToolbar: { enabled: false },
  // old addresses from the previous site
  redirects: {
    '/officers': '/people/',
    '/news': '/calendar/',
    '/events': '/calendar/',
  },
});
