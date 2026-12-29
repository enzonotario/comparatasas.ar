/**
 * Page guide usage report for the public JSON (`guide.json`). Queried live from GA4 once
 * per window, because unique users are not additive across days or routes.
 */
import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { guideRouteFromId } from '../app/lib/guide/types'
import type { GuideRouteUsage, GuideUsageTotals } from '../app/lib/open-data-guide'
import { runReportRows, type ReportClient } from './sync-traffic'
import type { DateWindow } from './traffic-report'

export const GUIDE_REPORT_EVENTS = [
  'guide_view',
  'guide_open',
  'guide_replay',
  'guide_complete',
] as const

export const GUIDE_ROUTE_DIMENSION = 'customEvent:guide_route'

const GUIDES_DIR = fileURLToPath(new URL('../app/lib/guides/', import.meta.url))

/** Routes of the guides in `app/lib/guides/`, whose files are named after their `guideId`. */
export function knownGuideRoutes(dir = GUIDES_DIR): Set<string> {
  return new Set(
    readdirSync(dir)
      .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
      .map((file) => guideRouteFromId(file.slice(0, -'.ts'.length))),
  )
}

export interface GuideEventRow {
  event: string
  route?: string
  count: number
  users: number
}

/** `part / total` between 0 and 1; 0 without a denominator. */
export function guideRate(part: number, total: number): number {
  if (total <= 0) return 0
  return Math.round(Math.min(1, Math.max(0, part / total)) * 1000) / 1000
}

export function buildGuideTotals(rows: readonly GuideEventRow[]): Omit<GuideUsageTotals, 'routes'> {
  const byEvent = new Map(rows.map((row) => [row.event, row]))
  const count = (event: string) => byEvent.get(event)?.count ?? 0
  const users = (event: string) => byEvent.get(event)?.users ?? 0

  const viewers = users('guide_view')
  const openers = users('guide_open')
  const opens = count('guide_open')
  const runs = opens + count('guide_replay')
  const completions = count('guide_complete')

  return {
    viewers,
    openers,
    open_rate: guideRate(openers, viewers),
    opens,
    runs,
    completions,
    completion_rate: guideRate(completions, runs),
  }
}

/** Opens per known guide route, most opened first. `(not set)` and unknown routes are dropped. */
export function buildGuideRoutes(
  rows: readonly GuideEventRow[],
  knownRoutes: ReadonlySet<string>,
): GuideRouteUsage[] {
  return rows
    .flatMap((row) =>
      row.event === 'guide_open' && row.route && knownRoutes.has(row.route) && row.count > 0
        ? [{ route: row.route, opens: row.count, openers: row.users }]
        : [],
    )
    .sort((a, b) => b.opens - a.opens || a.route.localeCompare(b.route))
}

async function fetchGuideRows(
  client: ReportClient,
  property: string,
  window: DateWindow,
  events: readonly string[],
  byRoute: boolean,
): Promise<GuideEventRow[]> {
  const rows = await runReportRows(client, {
    property,
    dateRanges: [{ startDate: window.startDate, endDate: window.endDate }],
    dimensions: [{ name: 'eventName' }, ...(byRoute ? [{ name: GUIDE_ROUTE_DIMENSION }] : [])],
    metrics: [{ name: 'eventCount' }, { name: 'activeUsers' }],
    dimensionFilter: {
      filter: { fieldName: 'eventName', inListFilter: { values: [...events] } },
    },
    limit: 1000,
  })
  return rows.map((row) => ({
    event: row.dimensionValues?.[0]?.value ?? '',
    ...(byRoute ? { route: row.dimensionValues?.[1]?.value ?? '' } : {}),
    count: Math.round(Number(row.metricValues?.[0]?.value) || 0),
    users: Math.round(Number(row.metricValues?.[1]?.value) || 0),
  }))
}

/**
 * Totals and route ranking of one window. The ranking depends on a custom dimension that GA
 * may reject or leave empty, so its failure only empties `routes`.
 */
export async function fetchGuideUsage(
  client: ReportClient,
  property: string,
  window: DateWindow,
  knownRoutes: ReadonlySet<string> = knownGuideRoutes(),
): Promise<GuideUsageTotals> {
  const totals = buildGuideTotals(
    await fetchGuideRows(client, property, window, GUIDE_REPORT_EVENTS, false),
  )
  let routes: GuideRouteUsage[] = []
  try {
    routes = buildGuideRoutes(
      await fetchGuideRows(client, property, window, ['guide_open'], true),
      knownRoutes,
    )
  } catch (error) {
    console.warn(
      `Skipping guide routes for ${window.key}:`,
      error instanceof Error ? error.message : error,
    )
  }
  return { ...totals, routes }
}
