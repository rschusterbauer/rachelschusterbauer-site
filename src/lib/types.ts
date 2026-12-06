import type {ImageRef} from './media'

type Area = [number, number, number, number]
type Base = {
  id: string
  mobile: Area | null
  desktop: Area | null
  z: {mobile: number; desktop: number}
  justify: {mobile: string; desktop: string}
}

export type Block = Base &
  (
    | {type: 'text'; html: string}
    | {type: 'button'; text: string; href: string}
    | {type: 'image'; image: ImageRef; fit: 'cover' | 'contain'; position: string; href?: string}
    | {type: 'video'; src: string; poster: string; ratio: number; controls: boolean}
    | {type: 'vimeo'; vimeoId: string; hash: string | null; title: string; ratio: number; thumb: ImageRef | null}
    | {type: 'marquee'; items: string[]; speed: number; background: string}
    | {type: 'form'}
  )

export type Section = {
  id: string
  theme: string
  height: 'small' | 'medium' | 'large' | 'custom'
  customHeight?: number
  customPadding?: number | null
  align: 'top' | 'middle' | 'bottom'
  rows: {m: number; d: number | null}
  gap?: {row: number; column: number}
  background?:
    | {type: 'video'; src: string; poster: string; opacity: number; ratio: number}
    | {type: 'image'; image: ImageRef; overlay: number}
  gallery?: {
    layout: 'grid' | 'masonry' | 'strips'
    columns: number
    gutter: number
    aspect: string
    width: string
    rowHeight: number | null
    images: (ImageRef & {href?: string})[]
  }
  blocks: Block[]
}

export type Page = {
  slug: string
  title: string
  description: string | null
  order?: number
  sections: Section[]
}

export type Project = {slug: string; title: string; thumb: ImageRef}
