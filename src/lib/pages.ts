import type {Page, Project} from './types'
import projectList from '../data/projects.json'

const files = import.meta.glob<Page>('../data/pages/*.json', {eager: true, import: 'default'})

export function getPage(name: string): Page {
  const page = files[`../data/pages/${name}.json`]
  if (!page) throw new Error(`No page data for ${name}`)
  return page
}

export const projects = projectList as Project[]

const DARK = new Set(['dark', 'dark-bold', 'black', 'black-bold', 'bright-inverse'])
/** Nav text color follows the first section's theme, as on Squarespace. */
export const headerTone = (page: Page) => (DARK.has(page.sections[0]?.theme) ? 'light' : 'dark')
