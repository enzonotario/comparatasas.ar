import { normalizeGuideRoute, type Guide } from './types'

/** Routes that render another route's page. */
export const GUIDE_ROUTE_ALIASES: Readonly<Record<string, string>> = {
  '/': '/cuentas-billeteras',
}

export function resolveGuideRoute(path: string): string {
  const route = normalizeGuideRoute(path)
  return Object.hasOwn(GUIDE_ROUTE_ALIASES, route) ? GUIDE_ROUTE_ALIASES[route]! : route
}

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
