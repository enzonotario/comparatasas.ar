import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { guideRouteFromId } from './guide/types'
import { availableOpenDataEndpoints } from './open-data-analytics'
import { OPEN_DATA_GUIDE_ID, visibleOpenDataNav } from './open-data-dashboard'
import {
  GUIDE_MIN_OPENS,
  GUIDE_USAGE_FILE,
  guideRouteLabel,
  guideRouteLink,
  guideRouteRanking,
  isGuideUsageFile,
  visibleGuideUsage,
  type GuideUsage,
  type GuideUsageFile,
} from './open-data-guide'

function usage(opens: number, extra: Partial<GuideUsage> = {}): GuideUsage {
  return {
    start_date: '20261112',
    end_date: '20261211',
    viewers: 1000,
    openers: Math.min(opens, 80),
    open_rate: 0.08,
    opens,
    runs: opens + 10,
    completions: 20,
    completion_rate: 0.2,
    routes: [],
    ...extra,
  }
}

const file: GuideUsageFile = {
  ...usage(GUIDE_MIN_OPENS),
  windows: { '7d': usage(GUIDE_MIN_OPENS - 1), '30d': usage(GUIDE_MIN_OPENS) },
}

describe('visibleGuideUsage', () => {
  it('shows a period from the minimum number of opens', () => {
    expect(GUIDE_MIN_OPENS).toBe(100)
    expect(visibleGuideUsage(file, '30d')).toBe(file.windows!['30d'])
    expect(visibleGuideUsage(file, '7d')).toBeNull()
    expect(visibleGuideUsage(file, '90d')).toBeNull()
  })

  it('hides the section when the file is missing or malformed', () => {
    expect(visibleGuideUsage(null, '30d')).toBeNull()
    expect(visibleGuideUsage(undefined, '30d')).toBeNull()
    expect(isGuideUsageFile('<html>')).toBe(false)
    expect(isGuideUsageFile({})).toBe(false)
    expect(isGuideUsageFile({ ...file, opens: '200' })).toBe(false)
    expect(isGuideUsageFile({ ...file, open_rate: 2 })).toBe(false)
    expect(isGuideUsageFile({ ...file, routes: null })).toBe(false)
    expect(isGuideUsageFile({ ...file, windows: { '7d': { opens: 500 } } })).toBe(false)
    expect(isGuideUsageFile({ ...file, routes: [{ route: '/fondos' }] })).toBe(false)
    expect(visibleGuideUsage({} as GuideUsageFile, '30d')).toBeNull()
  })
})

describe('guide availability', () => {
  const navIds = (shown: string[]) =>
    visibleOpenDataNav(shown).flatMap((group) => group.items.map((item) => item.id))
  const files = (available: string[]) =>
    availableOpenDataEndpoints(available).map((endpoint) => endpoint.file)

  it('adds the sidebar entry after the traffic entries only when shown', () => {
    expect(navIds([])).not.toContain(OPEN_DATA_GUIDE_ID)
    const ids = navIds([OPEN_DATA_GUIDE_ID])
    expect(
      ids.slice(ids.indexOf(OPEN_DATA_GUIDE_ID) - 1, ids.indexOf(OPEN_DATA_GUIDE_ID) + 2),
    ).toEqual(['visitas-paginas', OPEN_DATA_GUIDE_ID, 'clics-por-dia'])
  })

  it('offers the download only when the file exists', () => {
    expect(files([])).not.toContain(GUIDE_USAGE_FILE)
    expect(files([])).toContain('summary.json')
    expect(files([GUIDE_USAGE_FILE])).toContain(GUIDE_USAGE_FILE)
  })
})

describe('guide routes', () => {
  it('labels routes with their section', () => {
    expect(guideRouteLabel('/plazos-fijos')).toBe('Plazos Fijos')
    expect(guideRouteLabel('/fondos/mercado')).toBe('Fondos (FCI): Mercado')
    expect(guideRouteLabel('/entidades/[slug]')).toBe('Entidades: Ficha de una entidad')
  })

  it('links only static routes', () => {
    expect(guideRouteLink('/fondos/mercado')).toBe('/fondos/mercado')
    expect(guideRouteLink('/cuentas-billeteras')).toBe('/')
    expect(guideRouteLink('/comisiones-brokers')).toBe('/comisiones-brokers')
    expect(guideRouteLink('/entidades/[slug]')).toBeUndefined()
  })

  it('ranks routes by opens and drops unknown ones', () => {
    const route = (path: string, opens: number) => ({ route: path, opens, openers: 1 })
    expect(
      guideRouteRanking([
        route('/fondos', 5),
        route('/plazos-fijos', 9),
        route('/nowhere', 50),
        route('//evil.example', 50),
        route('/lecaps', 0),
      ]).map((row) => row.route),
    ).toEqual(['/plazos-fijos', '/fondos'])
  })

  it('keeps and labels every existing guide route', () => {
    const routes = readdirSync(join(process.cwd(), 'app/lib/guides'))
      .filter((name) => name.endsWith('.ts'))
      .map((name) => guideRouteFromId(name.slice(0, -3)))
    const rows = routes.map((route) => ({ route, opens: 1, openers: 1 }))
    expect(guideRouteRanking(rows, routes.length)).toHaveLength(routes.length)
    for (const route of routes) expect(guideRouteLabel(route)).not.toMatch(/[[\]]/)
  })
})
