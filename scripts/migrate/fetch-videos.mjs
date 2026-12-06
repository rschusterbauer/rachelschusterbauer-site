// One-time migration, step 3b: Squarespace-hosted videos.
//
// Squarespace streams its videos as HLS (MPEG-TS segments behind signed URLs),
// with no plain MP4 to download. This script takes the best-quality stream of
// each video in scripts/migrate/media-manifest.json and makes:
//   - .media-cache/originals/<name>.mp4   untouched remux, kept for the Sanity backup
//   - public/media/video/<name>.mp4       web copy: H.264, max 1920px, faststart,
//                                         no audio track for muted loops
//   - public/media/video/<name>.jpg       poster (first frame)
//
// Needs ffmpeg:  brew install ffmpeg
//
//   npm run media:videos
//
// Skips anything already made, so it's safe to run again. Cloudflare static
// assets have a 25 MiB per-file limit; the script warns if a web copy is over.

import {execFile} from 'node:child_process'
import fs from 'node:fs/promises'
import path from 'node:path'
import {promisify} from 'node:util'

const run = promisify(execFile)
const ROOT = path.resolve(import.meta.dirname, '../..')
const CACHE = path.join(ROOT, '.media-cache/originals')
const LIMIT = 25 * 1024 * 1024
const exists = (p) => fs.access(p).then(() => true, () => false)

try {
  await run('ffmpeg', ['-version'])
} catch {
  console.error('ffmpeg is not installed. Run `brew install ffmpeg`, then try again.')
  process.exit(1)
}

const manifest = JSON.parse(await fs.readFile(path.join(ROOT, 'scripts/migrate/media-manifest.json'), 'utf8'))
const videos = manifest.filter((m) => m.kind === 'video')
await fs.mkdir(CACHE, {recursive: true})
await fs.mkdir(path.join(ROOT, 'public/media/video'), {recursive: true})

/** Picks the highest-bandwidth variant from an HLS master playlist. */
async function bestStream(masterUrl) {
  const res = await fetch(masterUrl)
  if (!res.ok) throw new Error(`${res.status} ${masterUrl}`)
  const lines = (await res.text()).split('\n').map((l) => l.trim())
  let best = null
  lines.forEach((line, i) => {
    const bw = Number(line.match(/^#EXT-X-STREAM-INF:.*BANDWIDTH=(\d+)/)?.[1])
    if (bw && (!best || bw > best.bw)) best = {bw, url: new URL(lines[i + 1], masterUrl).href}
  })
  return best?.url ?? masterUrl
}

for (const v of videos) {
  const name = path.basename(v.local, '.mp4')
  const original = path.join(CACHE, `${name}.mp4`)
  const web = path.join(ROOT, v.local)
  const poster = path.join(ROOT, v.poster)
  console.log(`• ${name} (${v.project})`)
  try {
    if (!(await exists(original))) {
      const stream = await bestStream(v.url)
      // Squarespace's segment URLs have no file extension, which ffmpeg refuses by default.
      await run('ffmpeg', ['-loglevel', 'error', '-y', '-extension_picky', '0', '-i', stream, '-c', 'copy', '-bsf:a', 'aac_adtstoasc', '-movflags', '+faststart', original])
    }
    if (!(await exists(web))) {
      await run('ffmpeg', [
        '-loglevel', 'error', '-y', '-i', original,
        '-vf', "scale='min(1920,iw)':-2",
        '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p',
        ...(v.keepAudio ? ['-c:a', 'aac', '-b:a', '128k'] : ['-an']),
        '-movflags', '+faststart', web,
      ])
    }
    if (!(await exists(poster))) {
      await run('ffmpeg', ['-loglevel', 'error', '-y', '-i', web, '-frames:v', '1', '-q:v', '3', poster])
    }
    const {size} = await fs.stat(web)
    console.log(`  ${(size / 1024 / 1024).toFixed(1)} MB${size > LIMIT ? '  ! over the 25 MiB Cloudflare limit: raise -crf or host on R2' : ''}`)
  } catch (err) {
    console.error(`  ! ${err.message}`)
    process.exitCode = 1
  }
}
