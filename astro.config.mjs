import { defineConfig } from 'astro/config';
import tailwind from '@astrojs/tailwind';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://homeoffice-ai.com',
  output: 'static',
  // CF Pages serves /x.html at /x and 308s the trailing-slash form onto it.
  build: { format: 'file' },
  trailingSlash: 'never',
  integrations: [
    tailwind({ applyBaseStyles: false }),
    sitemap(),
  ],
});