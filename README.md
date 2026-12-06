# rachelschusterbauer.com

Personal portfolio: a static [Astro](https://astro.build) site on Cloudflare Workers, plus a minimal [Sanity](https://www.sanity.io) Studio used only as a backup of the original images and videos.

It's a one-to-one rebuild of the Squarespace site. Page layouts come straight from Squarespace's grid data, so each page renders at the same size and position.

## Run locally

```sh
npm install
npm run dev        # http://localhost:4321
npm run build      # static site in dist/
npm run preview    # build, then serve with the Worker (tests the contact form)
```

## Where things live

| What | Where |
| --- | --- |
| Page content and layout | `src/data/pages/*.json` (one file per page) |
| Home grid order, titles, thumbnails | `src/data/projects.json` (also sets previous/next order) |
| Images | `src/assets/media/` (Astro makes sized AVIF/WebP copies at build) |
| Animated GIFs (as animated WebP) | `public/media/anim/` |
| Background and inline videos | `public/media/video/` |
| Styles | `src/styles/global.css` |
| Contact form endpoint | `worker/index.js` |

Each block in a page file has a `mobile` and `desktop` grid area (`[rowStart, colStart, rowEnd, colEnd]`), matching Squarespace's Fluid Engine: 8 columns on phones and 24 from 768px up. To change text, edit the block's `html`. To swap an image, replace the file in `src/assets/media/` and keep the same name.

## Contact form

The About page form posts to `/api/contact`. Only `/api/*` runs the Worker; everything else is served as static files. The Worker emails the message with [Resend](https://resend.com).

1. Verify `rachelschusterbauer.com` in Resend, or change `CONTACT_FROM_EMAIL` in `wrangler.jsonc` to an address on a domain you've already verified.
2. Add the API key: `npx wrangler secret put RESEND_API_KEY`. For local testing, put `RESEND_API_KEY=...` in `.dev.vars`.
3. Optional: to add Turnstile, set `TURNSTILE_SECRET_KEY` the same way and add the widget to `src/components/ContactForm.astro`.

## Deploy

Cloudflare Workers Builds deploys every push to `main`. Use `npm run build` as the build command and `npx wrangler deploy` as the deploy command. Run `npm run deploy` to deploy by hand.

## Media backup (Sanity)

The site doesn't read from Sanity. The Studio is just a place to keep the full-resolution originals, grouped by project.

```sh
cp .env.example .env              # fill in the SANITY_* values
cp .env.example studio/.env       # only the SANITY_STUDIO_* lines are used
npm run media:backup -- --dry-run # list what would upload
npm run media:backup              # upload originals from .media-cache/
npm run studio                    # open the Studio locally
npm run studio:deploy             # host it at rachelschusterbauer.sanity.studio
```

## The one-time migration from Squarespace

These scripts are already done and their output is committed. They're kept in case something needs to be pulled again.

1. `scripts/migrate/extract.py` reads saved Squarespace HTML into `scripts/migrate/raw/`.
2. `node scripts/migrate/build-content.mjs` writes `src/data/` and `scripts/migrate/media-manifest.json`.
3. `npm run media:fetch` downloads the images and GIFs. Originals go to `.media-cache/originals/`, which isn't committed.
4. `npm run media:videos` downloads the Squarespace videos. It needs ffmpeg (`brew install ffmpeg`). Squarespace only streams them (HLS), so the script saves each one as an MP4 and makes a poster frame.

The Vimeo videos stay on Vimeo.
