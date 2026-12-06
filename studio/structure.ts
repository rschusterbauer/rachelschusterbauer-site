import type {StructureResolver} from 'sanity/structure'
import {PROJECTS} from './schemaTypes/projects'

// Media grouped by the portfolio project it belongs to, plus "All media".
export const structure: StructureResolver = (S) =>
  S.list()
    .title('Media archive')
    .items([
      S.documentTypeListItem('mediaAsset').title('All media'),
      S.divider(),
      ...PROJECTS.map(({title, value}) =>
        S.listItem()
          .title(title)
          .child(
            S.documentList()
              .title(title)
              .schemaType('mediaAsset')
              .filter('_type == "mediaAsset" && project == $project')
              .params({project: value}),
          ),
      ),
    ])
