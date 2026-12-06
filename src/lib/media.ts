import type {ImageMetadata} from 'astro'

// Every web image lives in src/assets/media. Page data refers to them by path
// ("media/eray-2.webp"); this turns that into the imported image so Astro can
// make right-sized AVIF/WebP versions at build time.
const files = import.meta.glob<{default: ImageMetadata}>('../assets/media/*.{jpg,jpeg,png,webp}', {eager: true})

export function asset(path: string): ImageMetadata {
  const mod = files[`../assets/${path}`]
  if (!mod) throw new Error(`Missing image: src/assets/${path}. Run npm run media:fetch.`)
  return mod.default
}

export type ImageRef = {
  src?: string
  anim?: string
  poster?: string
  alt?: string
  width?: number
  height?: number
  focal?: [number, number]
}

export const objectPosition = (focal?: [number, number]) =>
  focal ? `${Math.round(focal[0] * 100)}% ${Math.round(focal[1] * 100)}%` : undefined
