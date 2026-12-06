// Backs up every original image, GIF and video to Sanity as "Media" documents.
//
// Reads scripts/migrate/media-manifest.json and the originals in
// .media-cache/originals/ (made by `npm run media:fetch` and `media:videos`).
// Each file becomes one mediaAsset document with a fixed id, so running this
// again updates the same documents and Sanity skips files it already has.
//
// Needs SANITY_PROJECT_ID, SANITY_DATASET and SANITY_WRITE_TOKEN in .env.
//
//   npm run media:backup
//   npm run media:backup -- --dry-run     list what would upload

import fs from 'node:fs/promises'
import path from 'node:path'
import {createClient} from '@sanity/client'

const ROOT = path.resolve(import.meta.dirname, '..')
const CACHE = path.join(ROOT, '.media-cache/originals')
const dryRun = process.argv.includes('--dry-run')

const {SANITY_PROJECT_ID, SANITY_DATASET = 'production', SANITY_WRITE_TOKEN} = process.env
if (!dryRun && (!SANITY_PROJECT_ID || !SANITY_WRITE_TOKEN)) {
  console.error('Set SANITY_PROJECT_ID and SANITY_WRITE_TOKEN in .env (see .env.example).')
  process.exit(1)
}

const client = dryRun
  ? null
  : createClient({projectId: SANITY_PROJECT_ID, dataset: SANITY_DATASET, token: SANITY_WRITE_TOKEN, apiVersion: '2026-12-01', useCdn: false})

const manifest = JSON.parse(await fs.readFile(path.join(ROOT, 'scripts/migrate/media-manifest.json'), 'utf8'))
const cached = await fs.readdir(CACHE).catch(() => [])

/** The original's file in .media-cache, named like the web copy but with its own extension. */
function originalFile(m) {
  const base = path.basename(m.local).replace(/\.[a-z0-9]+$/i, '')
  return cached.find((f) => f.replace(/\.[a-z0-9]+$/i, '') === base)
}

const titleFrom = (m) =>
  (m.original || path.basename(m.local))
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/[-_+]+/g, ' ')
    .trim()

let uploaded = 0
let missing = 0
for (const m of manifest) {
  const file = originalFile(m)
  if (!file) {
    console.warn(`  ! not downloaded yet: ${m.local}`)
    missing++
    continue
  }
  const id = `media-${path.basename(m.local).replace(/\.[a-z0-9]+$/i, '').replace(/[^a-zA-Z0-9_-]/g, '-')}`
  if (dryRun) {
    console.log(`would upload ${file} → ${id}`)
    continue
  }
  const isVideo = m.kind === 'video'
  const filePath = path.join(CACHE, file)
  const asset = await client.assets.upload(isVideo ? 'file' : 'image', await fs.readFile(filePath), {filename: m.original || file})
  await client.createOrReplace({
    _id: id,
    _type: 'mediaAsset',
    title: titleFrom(m),
    kind: m.kind,
    project: m.project,
    sitePath: m.local,
    sourceUrl: m.url,
    ...(isVideo
      ? {video: {_type: 'file', asset: {_type: 'reference', _ref: asset._id}}}
      : {image: {_type: 'image', asset: {_type: 'reference', _ref: asset._id}}}),
  })
  uploaded++
  console.log(`✓ ${file}`)
}
console.log(`\n${dryRun ? 'Dry run.' : `${uploaded} uploaded.`}${missing ? ` ${missing} not downloaded yet.` : ''}`)
