// One-time migration, step 2 of 3.
//
// Reads the page structure pulled from Squarespace (scripts/migrate/raw/*.json,
// made by extract.py) and writes clean page data to src/data/pages/*.json,
// pointing every image and video at a local file. It also writes
// scripts/migrate/media-manifest.json, the list that fetch-media.mjs and
// fetch-videos.mjs download.
//
//   node scripts/migrate/build-content.mjs
//
// Safe to run again: it overwrites its own output.

import fs from 'node:fs/promises'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
const RAW = path.join(ROOT, 'scripts/migrate/raw')
const OUT = path.join(ROOT, 'src/data/pages')

const media = new Map() // url -> manifest entry

function slugFile(url) {
  const parts = new URL(url).pathname.split('/')
  const file = decodeURIComponent(parts.at(-1).replace(/\+/g, ' '))
  const folder = parts.at(-2).replace(/^\d+-/, '').slice(0, 8).toLowerCase()
  const ext = path.extname(file).toLowerCase()
  const base = path
    .basename(file, path.extname(file))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)
  return {base: `${folder}-${base}`, ext, original: file}
}

/** Registers an image URL and returns how the page data refers to it. */
function image(url, project, {alt = '', dims, focal} = {}) {
  if (!url) return null
  url = url.split('?')[0].replace(/^http:/, 'https:')
  const {base, ext, original} = slugFile(url)
  let entry = media.get(url)
  if (!entry) {
    entry =
      ext === '.gif'
        ? {kind: 'gif', url, original, project, local: `public/media/anim/${base}.webp`, poster: `src/assets/media/${base}.jpg`}
        : {kind: 'image', url, original, project, local: `src/assets/media/${base}${ext === '.png' ? '.webp' : '.jpg'}`}
    media.set(url, entry)
  }
  const [w, h] = (dims || '').split('x').map(Number)
  const ref = entry.kind === 'gif'
    ? {anim: '/' + entry.local.replace(/^public\//, ''), poster: entry.poster.replace('src/assets/', '')}
    : {src: entry.local.replace('src/assets/', '')}
  return {...ref, alt, ...(w && h ? {width: w, height: h} : {}), ...(focal ? {focal: focal.split(',').map(Number)} : {})}
}

/** Registers a Squarespace-hosted video and returns its public paths. */
function video(id, filename, project, settings = {}) {
  const base = (filename || id)
    .replace(/\.[a-z0-9]+$/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  const key = `sqsvideo:${id}`
  if (!media.has(key)) {
    media.set(key, {
      kind: 'video',
      id,
      url: `https://video.squarespace-cdn.com/content/v1/667af06da1c9800569662e9b/${id}/playlist.m3u8`,
      original: filename || `${id}.mp4`,
      project,
      local: `public/media/video/${base}.mp4`,
      poster: `public/media/video/${base}.jpg`,
      // Background loops play muted, so the web copy drops the audio track.
      keepAudio: settings.muted === false,
    })
  }
  const e = media.get(key)
  return {src: '/' + e.local.replace(/^public\//, ''), poster: '/' + e.poster.replace(/^public\//, '')}
}

async function vimeoInfo(id, h) {
  const url = `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(`https://vimeo.com/${id}${h ? '/' + h : ''}`)}&width=1920`
  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error(res.status)
    return await res.json()
  } catch (err) {
    console.warn(`  ! Vimeo ${id}: no oEmbed (${err.message})`)
    return null
  }
}

// Squarespace stores text with inline `white-space:pre-wrap`; the CSS sets that
// once instead. Alignment styles stay.
function cleanHtml(html) {
  return html
    .replace(/ style="white-space:pre-wrap;"/g, '')
    .replace(/style="([^"]*?)white-space:pre-wrap;([^"]*)"/g, (_, a, b) => `style="${a}${b}"`)
    .replace(/ class=""/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/​/g, '')
    .trim()
}

function splitArea(a) {
  return a ? a.split('/').map((n) => Number(n.trim())) : null
}

async function block(b, project) {
  const base = {
    id: b.id,
    mobile: splitArea(b.m),
    desktop: splitArea(b.d),
    z: {mobile: b.mz ?? 0, desktop: b.dz ?? 0},
    justify: {mobile: b.mj || 'flex-start', desktop: b.dj || 'flex-start'},
  }
  switch (b.type) {
    case 'text':
      return {...base, type: 'text', html: cleanHtml(b.html)}
    case 'button':
      return {...base, type: 'button', text: b.text, href: b.href.replace(/\?$/, '')}
    case 'image':
      return {
        ...base,
        type: 'image',
        image: image(b.img.src, project, {alt: b.img.alt, dims: b.img.dims, focal: b.img.focal}),
        fit: b.fit,
        position: b.position,
        ...(b.href ? {href: b.href} : {}),
      }
    case 'video':
      if (b.native) {
        return {
          ...base,
          type: 'video',
          ...video(b.native.id, null, project, b.settings || {}),
          // Squarespace sizes the player by the block's CSS aspect ratio (16:9).
          ratio: b.arCss ? b.arCss.split('/').map(Number).reduce((w, h) => w / h) : 16 / 9,
          controls: b.settings?.controls !== 'none',
        }
      }
      if (b.vimeo) {
        const info = await vimeoInfo(b.vimeo.id, b.vimeo.h)
        const thumb = info?.thumbnail_url ? image(info.thumbnail_url.replace(/_\d+x\d+/, '_1920'), project, {alt: ''}) : null
        if (thumb) {
          const entry = media.get(info.thumbnail_url.replace(/_\d+x\d+/, '_1920').split('?')[0])
          entry.local = `src/assets/media/vimeo-${b.vimeo.id}.jpg`
          entry.kind = 'image'
          thumb.src = `media/vimeo-${b.vimeo.id}.jpg`
        }
        return {
          ...base,
          type: 'vimeo',
          vimeoId: b.vimeo.id,
          hash: b.vimeo.h || null,
          title: info?.title || 'Video',
          ratio: info?.width && info?.height ? info.width / info.height : 16 / 9,
          thumb,
        }
      }
      throw new Error(`Unknown video block ${b.id}`)
    case 'scrolling': {
      const raw = b.raw.replace(/&quot;/g, '"')
      const items = [...raw.matchAll(/"text":"([^"]*)"/g)].map((m) => m[1].replace(/&amp;/g, '&'))
      const speed = Number(raw.match(/data-animation-speed="([\d.]+)"/)?.[1] || 0.5)
      return {...base, type: 'marquee', items, speed, background: 'hsl(79.29 88% 50%)'}
    }
    case 'form':
      return {...base, type: 'form'}
    default:
      throw new Error(`Unhandled block type ${b.type} (${b.id})`)
  }
}

function sectionPadding(s) {
  // custom heights carry inline padding: calc(Nvmax / 10)
  const m = s.padding.match(/padding-top: calc\(([\d.]+)vmax \/ 10\)/)
  return m ? Number(m[1]) / 10 : null
}

async function page(file, slug) {
  const raw = JSON.parse(await fs.readFile(path.join(RAW, file), 'utf8'))
  const project = slug.replace(/^work\//, '') || 'home'
  const sections = []
  for (const s of raw.sections) {
    if (!s.theme && !s.blocks.length && !s.gallery && !s.bgVideo?.id) continue // the home portfolio grid placeholder
    const sec = {
      id: s.id,
      theme: s.theme || 'light',
      height: s.height || 'medium',
      ...(s.height === 'custom' ? {customHeight: s.customHeight, customPadding: sectionPadding(s)} : {}),
      align: s.vAlign || 'middle',
      rows: s.rows,
      ...(s.gap && (s.gap[0] !== 11 || s.gap[1] !== 11) ? {gap: {row: s.gap[0], column: s.gap[1]}} : {}),
    }
    if (s.bgVideo?.id) {
      sec.background = {
        type: 'video',
        ...video(s.bgVideo.id, s.bgVideo.filename, project, {muted: true}),
        // Squarespace filter 6 = opacity, laid over the section's color.
        opacity: s.bgVideo.filter === 6 ? s.bgVideo.filterStrength / 100 : 1,
        ratio: s.bgVideo.ar,
      }
    } else if (s.bgImage?.src) {
      sec.background = {
        type: 'image',
        image: image(s.bgImage.src, project, {dims: s.bgImage.size, focal: s.bgImage.focal}),
        overlay: s.overlay ?? 0.15,
      }
    }
    if (s.gallery) {
      const p = s.gallery.props || {}
      sec.gallery = {
        layout: s.gallery.kind,
        columns: p.numColumns || 2,
        gutter: p.gutter ?? 30,
        aspect: p.aspectRatio || 'square',
        width: p.width || 'inset',
        rowHeight: p.rowHeight || null,
        images: s.gallery.images.map((g) => ({
          ...image(g.src, project, {alt: '', dims: g.dims, focal: g.focal}),
          ...(g.href ? {href: g.href} : {}),
        })),
      }
    }
    sec.blocks = []
    for (const b of s.blocks) sec.blocks.push(await block(b, project))
    sections.push(sec)
  }
  return {
    slug,
    title: raw.title.replace(/\s+—\s+Rachel Schusterbauer$/, ''),
    description: raw.description || null,
    sections,
  }
}

const files = (await fs.readdir(RAW)).filter((f) => f.endsWith('.json') && f !== 'home_grid.json')
await fs.mkdir(OUT, {recursive: true})

const grid = JSON.parse(await fs.readFile(path.join(RAW, 'home_grid.json'), 'utf8'))
const projects = grid.map((g) => ({
  slug: g.href.replace('/work/', ''),
  title: g.title.replace(/​/g, ''),
  thumb: image(g.img, 'home', {dims: g.dims, focal: g.focal}),
}))

for (const f of files) {
  const slug = f === 'home.json' ? '' : f.replace('.json', '').replace(/^work_/, 'work/')
  console.log('•', slug || '(home)')
  const data = await page(f, slug)
  if (slug.startsWith('work/')) {
    const i = projects.findIndex((p) => p.slug === slug.slice(5))
    data.order = i
  }
  const name = (slug || 'home').replace('work/', '')
  await fs.writeFile(path.join(OUT, `${name}.json`), JSON.stringify(data, null, 2) + '\n')
}

await fs.writeFile(path.join(ROOT, 'src/data/projects.json'), JSON.stringify(projects, null, 2) + '\n')

// The animated "RS" logo, the favicons and the share image.
const SITE = {
  logo: image('https://images.squarespace-cdn.com/content/v1/667af06da1c9800569662e9b/63871ae6-39d7-4c54-9138-4fee0bbb8219/RS-Gif-2-tsp.gif', 'home', {dims: '450x450'}),
}
await fs.writeFile(path.join(ROOT, 'src/data/site.json'), JSON.stringify(SITE, null, 2) + '\n')

const manifest = [...media.values()].sort((a, b) => a.local.localeCompare(b.local))
await fs.writeFile(path.join(ROOT, 'scripts/migrate/media-manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
console.log(`\n${manifest.length} media files in the manifest:`, Object.entries(Object.groupBy(manifest, (m) => m.kind)).map(([k, v]) => `${v.length} ${k}`).join(', '))
