/**
 * Types and transforms for the public page guide usage JSON (`scripts/guide-report.ts`).
 * Users are unique per window as GA reports them, so they are never summed across routes.
 */
import { GUIDE_ROUTE_ALIASES, isGuidePattern } from './guide/types'
import { pickWindow, type OpenDataPeriod } from './open-data-periods'
import type { TrafficRange, Windowed } from './open-data-traffic'
import { sectionForPath, trafficSectionLabel } from './traffic-sections'

export const GUIDE_USAGE_FILE = 'guide.json'

/** `guide_open` events a period needs before the dashboard shows the guide section. */
export const GUIDE_MIN_OPENS = 100

export interface GuideRouteUsage {
  /** Guide route pattern, e.g. `/entidades/[slug]`. */
  route: string
  opens: number
  openers: number
}

export interface GuideUsageTotals {
  /** Users who saw the guide (`guide_view`). */
  viewers: number
  /** Users who opened the guide (`guide_open`). */
  openers: number
  /** `openers / viewers`, between 0 and 1. */
  open_rate: number
  /** `guide_open` events. */
  opens: number
  /** `guide_open` + `guide_replay` events. */
  runs: number
  /** `guide_complete` events. */
  completions: number
  /** `completions / runs`, between 0 and 1. */
  completion_rate: number
  routes: GuideRouteUsage[]
}

export type GuideUsage = TrafficRange & GuideUsageTotals
export type GuideUsageFile = Windowed<GuideUsage>

const COUNT_FIELDS = ['viewers', 'openers', 'opens', 'runs', 'completions'] as const
const RATE_FIELDS = ['open_rate', 'completion_rate'] as const

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0

const isRate = (value: unknown): value is number => isCount(value) && value <= 1

function isRouteUsage(value: unknown): value is GuideRouteUsage {
  return (
    isRecord(value) &&
    typeof value.route === 'string' &&
    value.route.startsWith('/') &&
    isCount(value.opens) &&
    isCount(value.openers)
  )
}

export function isGuideUsage(value: unknown): value is GuideUsage {
  return (
    isRecord(value) &&
    COUNT_FIELDS.every((field) => isCount(value[field])) &&
    RATE_FIELDS.every((field) => isRate(value[field])) &&
    Array.isArray(value.routes) &&
    value.routes.every(isRouteUsage)
  )
}

export function isGuideUsageFile(value: unknown): value is GuideUsageFile {
  if (!isGuideUsage(value)) return false
  const { windows } = value as GuideUsageFile
  if (windows === undefined) return true
  return isRecord(windows) && Object.values(windows).every(isGuideUsage)
}

/** Usage of the period, or null when it is missing, malformed or below `GUIDE_MIN_OPENS`. */
export function visibleGuideUsage(
  file: GuideUsageFile | null | undefined,
  period: OpenDataPeriod,
): GuideUsage | null {
  if (!isGuideUsageFile(file)) return null
  const usage = pickWindow<GuideUsage>(file, period)
  return usage && usage.opens >= GUIDE_MIN_OPENS ? usage : null
}

const SUBPAGE_LABELS: Record<string, string> = {
  '/cuentas-billeteras/graficos': 'Gráficos',
  '/plazos-fijos/uva-precancelable': 'UVA precancelable',
  '/plazos-fijos/uva-pago-periodico': 'UVA pago periódico',
  '/fondos/mercado': 'Mercado',
  '/fondos/comparar': 'Comparar fondos',
  '/fondos/[nombre]': 'Detalle de un fondo',
  '/fondos/[nombre]/historico': 'Histórico de un fondo',
  '/creditos-hipotecarios-uva/simulador': 'Simulador',
  '/creditos-hipotecarios-uva/uva-dolar': 'UVA vs dólar',
  '/prestamos-personales/bcra': 'Techos BCRA',
  '/usd/plazos-fijos': 'Plazos fijos en USD',
  '/entidades/[slug]': 'Ficha de una entidad',
}

/** `/fondos/mercado` → `Fondos (FCI): Mercado`; a section root keeps the section label. */
export function guideRouteLabel(route: string): string {
  const section = trafficSectionLabel(sectionForPath(route))
  const rest = route.split('/').filter(Boolean).slice(1)
  if (!rest.length) return section
  const subpage = SUBPAGE_LABELS[route] ?? rest.join(' / ').replaceAll('-', ' ')
  return `${section}: ${subpage}`
}

/** Link target of a static guide route; patterns have no single page to link to. */
export function guideRouteLink(route: string): string | undefined {
  if (isGuidePattern(route)) return undefined
  const alias = Object.entries(GUIDE_ROUTE_ALIASES).find(
    ([from, to]) => to === route && !isGuidePattern(from),
  )
  return alias?.[0] ?? route
}

const GUIDE_ROUTE_SHAPE = /^(\/([\w-]+|\[[\w-]+\]))+$/

/**
 * Routes with opens, most opened first. The generator already keeps only known guides; this
 * also drops anything outside the site sections without loading the guide registry.
 */
export function guideRouteRanking(
  routes: readonly GuideRouteUsage[],
  limit = 10,
): GuideRouteUsage[] {
  return routes
    .filter(
      (row) =>
        row.opens > 0 && GUIDE_ROUTE_SHAPE.test(row.route) && sectionForPath(row.route) !== 'otras',
    )
    .sort((a, b) => b.opens - a.opens || a.route.localeCompare(b.route))
    .slice(0, limit)
}
