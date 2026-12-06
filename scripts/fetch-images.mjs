// One-time: download every image the site uses from Squarespace into public/images,
// so the site keeps working after Squarespace is canceled. Run: npm run fetch-images
import fs from 'node:fs/promises';
import path from 'node:path';
import { CDN, localName } from '../src/lib/media.js';

const dir = 'src/content/work';
const refs = new Set();
for (const f of await fs.readdir(dir)) {
  const text = await fs.readFile(path.join(dir, f), 'utf8');
  for (const m of text.matchAll(/^\s*(?:-\s*)?(?:thumb|hero|image):\s*(\S+)\s*$/gm)) refs.add(m[1]);
}
await fs.mkdir('public/images', { recursive: true });
let ok = 0;
for (const ref of refs) {
  const out = path.join('public/images', localName(ref));
  try { await fs.access(out); ok++; continue; } catch {}
  const gif = ref.toLowerCase().endsWith('.gif');
  const res = await fetch(`${CDN}${ref}${gif ? '' : '?format=2500w'}`);
  if (!res.ok) { console.error(`FAILED ${res.status} ${ref}`); continue; }
  await fs.writeFile(out, Buffer.from(await res.arrayBuffer()));
  ok++;
  console.log(`saved ${out}`);
}
console.log(`${ok}/${refs.size} images in public/images`);
