# rachelschusterbauer.com

Personal portfolio built with [Astro](https://astro.build) and hosted on Cloudflare.

## Edit content

- **Projects:** one Markdown file per project in `src/content/work/`. The file name is the URL (`/work/<file-name>`).
  - `order` sets the position on the home page grid and the previous/next links.
  - `thumb` is the home page image, `hero` the optional full-width banner.
  - `sections` hold optional `heading` and `text`, then `media`: `image:` entries and `vimeo:` entries (the Vimeo id, plus `?h=...` for unlisted videos), each with an optional `caption`.
  - The paragraph below the `---` is the project's intro.
- **About:** `src/pages/about.astro`.
- **Styles:** `src/styles/global.css`.

New images go in `public/images/`. Reference them with a leading slash, e.g. `image: /images/new-hero.jpg`.

## Run locally

```sh
npm install
npm run dev      # http://localhost:4321
npm run build    # outputs to dist/
```

## Deploy

Cloudflare builds every push to `main`: build command `npm run build`, output directory `dist`.
