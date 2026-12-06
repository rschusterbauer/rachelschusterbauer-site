// One-time migration, step 3a: images and GIFs.
//
// Downloads every image in scripts/migrate/media-manifest.json:
//   - the untouched original goes to .media-cache/originals/ (not committed;
//     `npm run media:backup` sends these to Sanity)
//   - a web-sized copy goes where the site expects it:
//       images → src/assets/media/ (max 2560px wide, PNGs as WebP; Astro makes
//                sized AVIF/WebP variants at build)
//       GIFs   → public/media/anim/*.webp (animated WebP, far smaller than GIF)
//                plus a still first frame in src/assets/media/ for reduced motion
//
//   npm run media:fetch
//
// Skips anything already downloaded, so it's safe to run again.

import fs from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const ROOT = path.resolve(import.meta.dirname, '../..')
const CACHE = path.join(ROOT, '.media-cache/originals')
const manifest = JSON.parse(await fs.readFile(path.join(ROOT, 'scripts/migrate/media-manifest.json'), 'utf8'))

const exists = (p) => fs.access(p).then(() => true, () => false)
const MAX_WIDTH = 2560
const ANIM_WIDTH = 1300

async function download(url, dest) {
  if (await exists(dest)) return fs.readFile(dest)
  const res = await fetch(url, {headers: {'User-Agent': 'Mozilla/5.0'}})
  if (!res.ok) throw new Error(`${res.status} ${url}`)
  const buf = Buffer.from(await res.arrayBuffer())
  await fs.mkdir(path.dirname(dest), {recursive: true})
  await fs.writeFile(dest, buf)
  return buf
}

let done = 0
const items = manifest.filter((m) => m.kind !== 'video')
await Promise.all(
  Array.from({length: 6}, async () => {
    while (items.length) {
      const m = items.shift()
      const originalPath = path.join(CACHE, path.basename(m.local).replace(/\.[a-z]+$/, '') + path.extname(m.original || m.url).toLowerCase())
      const out = path.join(ROOT, m.local)
      try {
        const buf = await download(m.url, originalPath)
        await fs.mkdir(path.dirname(out), {recursive: true})
        if (m.kind === 'gif') {
          if (!(await exists(out))) {
            await sharp(buf, {animated: true, limitInputPixels: false})
              .resize({width: ANIM_WIDTH, withoutEnlargement: true})
              .webp({quality: 75, effort: 6, smartSubsample: true})
              .toFile(out)
          }
          const poster = path.join(ROOT, m.poster)
          if (!(await exists(poster))) {
            await fs.mkdir(path.dirname(poster), {recursive: true})
            await sharp(buf, {pages: 1}).resize({width: ANIM_WIDTH, withoutEnlargement: true}).jpeg({quality: 85, mozjpeg: true}).toFile(poster)
          }
        } else if (!(await exists(out))) {
          const img = sharp(buf, {limitInputPixels: false}).rotate().resize({width: MAX_WIDTH, withoutEnlargement: true})
          // PNGs become WebP (keeps transparency, a fraction of the size).
          if (out.endsWith('.webp')) await img.webp({quality: 90, effort: 6, smartSubsample: true}).toFile(out)
          else await img.jpeg({quality: 88, mozjpeg: true}).toFile(out)
        }
        done++
        process.stdout.write(`\r${done} files`)
      } catch (err) {
        console.error(`\n! ${m.url}: ${err.message}`)
        process.exitCode = 1
      }
    }
  }),
)
console.log('\nDone.')
