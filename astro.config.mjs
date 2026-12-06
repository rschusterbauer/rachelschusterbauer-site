// @ts-check
import {defineConfig, fontProviders} from 'astro/config'

// Fully static site. Cloudflare serves dist/ as Worker static assets
// (see wrangler.jsonc); there's no server code.
export default defineConfig({
  site: 'https://www.rachelschusterbauer.com',
  // Squarespace URLs had no trailing slash (/work/e-ray). Keep them identical.
  trailingSlash: 'never',
  build: {format: 'file', inlineStylesheets: 'always'},
  image: {
    // Astro turns every image in src/assets into right-sized AVIF/WebP at build.
    responsiveStyles: false,
  },
  // Work Sans, self-hosted at build time (no Google Fonts request), with a
  // size-matched fallback so text doesn't jump when the font arrives.
  fonts: [
    {
      provider: fontProviders.fontsource(),
      name: 'Work Sans',
      cssVariable: '--font-work-sans',
      weights: [300, 500, 600, 800],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['Helvetica Neue', 'Arial', 'sans-serif'],
    },
  ],
})
