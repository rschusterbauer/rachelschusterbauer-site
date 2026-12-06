import {defineField, defineType} from 'sanity'
import {PROJECTS} from './projects'

// One original image, GIF or video. This is a backup archive: the live site
// is built from the web-sized copies in the repo, so nothing here changes the
// site until those files are swapped too.
export const mediaAsset = defineType({
  name: 'mediaAsset',
  title: 'Media',
  type: 'document',
  fields: [
    defineField({name: 'title', type: 'string', validation: (r) => r.required()}),
    defineField({
      name: 'kind',
      type: 'string',
      options: {list: ['image', 'gif', 'video'], layout: 'radio', direction: 'horizontal'},
      validation: (r) => r.required(),
    }),
    defineField({
      name: 'image',
      type: 'image',
      description: 'Full-resolution original (images and GIFs).',
      options: {hotspot: true},
      hidden: ({document}) => document?.kind === 'video',
      fields: [defineField({name: 'alt', title: 'Alt text', type: 'string'})],
    }),
    defineField({
      name: 'video',
      type: 'file',
      description: 'Original MP4.',
      options: {accept: 'video/*'},
      hidden: ({document}) => document?.kind !== 'video',
    }),
    defineField({
      name: 'project',
      type: 'string',
      options: {list: PROJECTS},
    }),
    defineField({
      name: 'sitePath',
      title: 'File on the site',
      type: 'string',
      description: 'Where the web copy lives in the repo, e.g. src/assets/media/eray-2.png.',
      readOnly: true,
    }),
    defineField({
      name: 'sourceUrl',
      title: 'Original Squarespace URL',
      type: 'url',
      readOnly: true,
    }),
    defineField({name: 'notes', type: 'text', rows: 3}),
  ],
  preview: {
    select: {title: 'title', subtitle: 'project', media: 'image', kind: 'kind'},
    prepare: ({title, subtitle, media, kind}) => ({
      title,
      subtitle: [kind, subtitle].filter(Boolean).join(' · '),
      media,
    }),
  },
  orderings: [{title: 'Title', name: 'title', by: [{field: 'title', direction: 'asc'}]}],
})
