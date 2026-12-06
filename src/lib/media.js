// Images are referenced as "<squarespace-id>/<filename>" in each project's Markdown.
// After `npm run fetch-images`, they live in public/images and are served from this site.
// Until then, they fall back to the original Squarespace CDN.
import fs from 'node:fs';
import path from 'node:path';

export const CDN = 'https://images.squarespace-cdn.com/content/v1/667af06da1c9800569662e9b/';

export function localName(ref) {
  const [id, ...rest] = ref.split('/');
  const file = decodeURIComponent(rest.join('/').replace(/\+/g, ' '));
  return `${id.slice(0, 8)}-${file.replace(/\s+/g, '-')}`;
}

export function img(ref) {
  if (ref.startsWith('/')) return ref; // your own file in public/, e.g. /images/new-hero.jpg
  const name = localName(ref);
  if (fs.existsSync(path.join(process.cwd(), 'public', 'images', name))) return `/images/${name}`;
  return `${CDN}${ref}?format=1500w`;
}

export function vimeo(ref) {
  const [id, query = ''] = String(ref).split('?');
  const params = new URLSearchParams(query);
  params.set('dnt', '1');
  return `https://player.vimeo.com/video/${id}?${params}`;
}
