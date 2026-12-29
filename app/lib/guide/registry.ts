import { resolveGuideRoute, type Guide } from './types'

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
    find: (path) => byRoute.get(resolveGuideRoute(path)),
  }
}

// Every file in `app/lib/guides/` default-exports one page guide.
const modules = import.meta.glob<Guide>('../guides/*.ts', { eager: true, import: 'default' })

export const guideRegistry = createGuideRegistry(Object.values(modules))

export function findGuide(path: string): Guide | undefined {
  return guideRegistry.find(path)
}
