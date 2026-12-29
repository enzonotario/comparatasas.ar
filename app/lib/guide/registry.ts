import type { GuideTimeline } from './timeline'
import { guideId, guideRouteFromId, matchGuideRoute, resolveGuideRoute, type Guide } from './types'

export interface GuideRegistry {
  all: Guide[]
  find: (path: string) => Guide | undefined
}

export function createGuideRegistry(guides: Guide[]): GuideRegistry {
  const byRoute = new Map<string, Guide>()
  for (const guide of guides) {
    const route = resolveGuideRoute(guide.route)
    if (byRoute.has(route)) throw new Error(`Duplicate guide for ${route}`)
    byRoute.set(route, guide)
  }
  return {
    all: [...byRoute.values()],
    find: (path) => {
      const route = matchGuideRoute(byRoute.keys(), path)
      return route ? byRoute.get(route) : undefined
    },
  }
}

const idOf = (file: string) => file.slice(file.lastIndexOf('/') + 1).replace(/\.\w+$/, '')

// Every file in `app/lib/guides/` is named after its `guideId` and
// default-exports one page guide. Each one is its own lazy chunk.
const guideLoaders = new Map(
  Object.entries(import.meta.glob<Guide>('../guides/*.ts', { import: 'default' })).map(
    ([file, load]) => [guideRouteFromId(idOf(file)), load],
  ),
)

const timelineLoaders = new Map(
  Object.entries(import.meta.glob<GuideTimeline>('./voice/*.json', { import: 'default' })).map(
    ([file, load]) => [idOf(file), load],
  ),
)

export const guideRoutes = [...guideLoaders.keys()]

export function findGuideRoute(path: string): string | undefined {
  return matchGuideRoute(guideRoutes, path)
}

export async function loadGuide(route: string): Promise<Guide | undefined> {
  const load = guideLoaders.get(route)
  return load ? await load() : undefined
}

export async function loadGuideTimeline(route: string): Promise<GuideTimeline | undefined> {
  const load = timelineLoaders.get(guideId(route))
  return load ? await load() : undefined
}

export async function loadAllGuides(): Promise<Guide[]> {
  return Promise.all([...guideLoaders.values()].map((load) => load()))
}
