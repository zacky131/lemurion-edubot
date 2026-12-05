// @ts-check
import { defineConfig } from 'astro/config';

// Static site. Lesson Markdown lives in ../course and is rendered by src/lib/markdown.ts.
export default defineConfig({
  // Replace with the final URL once hosting is chosen (used for canonical/hreflang links).
  site: 'https://lemurion-edubot.pages.dev',
  trailingSlash: 'always',
  build: { format: 'directory' },
  vite: {
    server: { fs: { allow: ['..'] } },
  },
});
