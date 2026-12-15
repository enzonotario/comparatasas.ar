/**
 * Traffic reports for the public JSON (`scripts/generate-analytics-api.ts`).
 *
 * Period-unique users for rolling windows are queried live from GA4 with one
 * date range per window (GA computes `activeUsers` per range), because they
 * depend on the query date and are not additive across days or months.
 */
import {
  sectionForPath,
  trafficSectionLabel,
  type TrafficSectionKey,
} from '../app/lib/traffic-sections'
import {
  parseTrafficMetrics,
  runReportRows,
  TRAFFIC_METRICS,
  type DailyTraffic,
  type MonthlyTraffic,
  type ReportClient,
  type TrafficMetrics,
} from './sync-traffic'

/** GA4 rejects earlier start dates; GA clamps to the property's first data. */
export const GA4_EARLIEST_DATE = '2015-08-14'

export type TrafficWindowKey = '7d' | '30d' | '90d' | 'all'

export const TRAFFIC_WINDOWS: ReadonlyArray<{
  key: TrafficWindowKey
  days?: number
  label: string
}> = [
  { key: '7d', days: 7, label: 'Últimos 7 días' },
  { key: '30d', days: 30, label: 'Últimos 30 días' },
  { key: '90d', days: 90, label: 'Últimos 90 días' },
  { key: 'all', label: 'Desde el inicio' },
]

export interface TrafficMetricsJson {
  active_users: number
  new_users: number
  sessions: number
  page_views: number
  engaged_sessions: number
  avg_session_duration: number
  engagement_rate: number
}

export function toMetricsJson(metrics: TrafficMetrics): TrafficMetricsJson {
  return {
    active_users: metrics.activeUsers,
    new_users: metrics.newUsers,
    sessions: metrics.sessions,
    page_views: metrics.pageViews,
    engaged_sessions: metrics.engagedSessions,
    avg_session_duration: Math.round(metrics.averageSessionDuration * 10) / 10,
    engagement_rate: Math.round(metrics.engagementRate * 1000) / 1000,
  }
}

export function toDailyJson(rows: DailyTraffic[]) {
  return rows.map((row) => ({ date: row.date, ...toMetricsJson(row) }))
}

export function toMonthlyJson(rows: MonthlyTraffic[]) {
  return rows.map((row) => ({ year_month: row.yearMonth, ...toMetricsJson(row) }))
}

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setUTCDate(next.getUTCDate() + days)
  return next
}

export function compactDate(iso: string): string {
  return iso.replaceAll('-', '')
}

export interface DateWindow {
  key: TrafficWindowKey
  label: string
  startDate: string
  endDate: string
}

/**
 * Windows end yesterday so the last day is complete. `earliest` (ISO) is the
 * first day with data, used for the all-time window.
 */
export function trafficWindows(today: Date, earliest?: string): DateWindow[] {
  const end = addDays(today, -1)
  return TRAFFIC_WINDOWS.map((window) => ({
    key: window.key,
    label: window.label,
    startDate: window.days
      ? isoDate(addDays(end, -(window.days - 1)))
      : (earliest ?? GA4_EARLIEST_DATE),
    endDate: isoDate(end),
  }))
}

/**
 * The period right before each day-based window, with the same length, for the "vs previous
 * period" deltas. Windows whose previous period starts before `earliest` (ISO, first day with
 * data) are left out, so a delta is never computed against missing history.
 */
export function previousTrafficWindows(windows: DateWindow[], earliest?: string): DateWindow[] {
  return windows.flatMap((window) => {
    const days = TRAFFIC_WINDOWS.find((item) => item.key === window.key)?.days
    if (!days) return []
    const end = addDays(new Date(`${window.startDate}T00:00:00Z`), -1)
    const startDate = isoDate(addDays(end, -(days - 1)))
    if (!earliest || startDate < earliest) return []
    return [{ ...window, startDate, endDate: isoDate(end) }]
  })
}

const metricsRequest = TRAFFIC_METRICS.map((name) => ({ name }))

/** One request with a named date range per window (GA4 allows up to 4). */
export async function fetchTrafficWindows(
  client: ReportClient,
  property: string,
  windows: DateWindow[],
) {
  const rows = await runReportRows(client, {
    property,
    dateRanges: windows.map((window) => ({
      name: window.key,
      startDate: window.startDate,
      endDate: window.endDate,
    })),
    metrics: metricsRequest,
  })
  const byKey = new Map(
    rows.map((row) => [
      row.dimensionValues?.[0]?.value ?? '',
      parseTrafficMetrics(row.metricValues),
    ]),
  )
  return windows.map((window) => {
    const metrics = byKey.get(window.key) ?? parseTrafficMetrics([])
    return {
      key: window.key,
      label: window.label,
      start_date: compactDate(window.startDate),
      end_date: compactDate(window.endDate),
      ...toMetricsJson(metrics),
      pages_per_session:
        metrics.sessions > 0 ? Math.round((metrics.pageViews / metrics.sessions) * 100) / 100 : 0,
    }
  })
}

export interface PageRow {
  path: string
  pageViews: number
  activeUsers: number
}

export async function fetchPages(
  client: ReportClient,
  property: string,
  window: DateWindow,
): Promise<PageRow[]> {
  const rows = await runReportRows(client, {
    property,
    dateRanges: [{ startDate: window.startDate, endDate: window.endDate }],
    dimensions: [{ name: 'pagePath' }],
    metrics: [{ name: 'screenPageViews' }, { name: 'activeUsers' }],
    orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }],
    limit: 10000,
  })
  return rows.map((row) => ({
    path: row.dimensionValues?.[0]?.value ?? '',
    pageViews: Math.round(Number(row.metricValues?.[0]?.value) || 0),
    activeUsers: Math.round(Number(row.metricValues?.[1]?.value) || 0),
  }))
}

/**
 * Page views per site section. Only views are aggregated: users of different
 * pages overlap, so summing them would not give unique users.
 */
export function buildSections(pages: PageRow[]) {
  const totals = new Map<TrafficSectionKey, { views: number; pages: number }>()
  let all = 0
  for (const page of pages) {
    const key = sectionForPath(page.path)
    const entry = totals.get(key) ?? { views: 0, pages: 0 }
    entry.views += page.pageViews
    entry.pages += 1
    totals.set(key, entry)
    all += page.pageViews
  }
  return [...totals.entries()]
    .map(([section, entry]) => ({
      section,
      label: trafficSectionLabel(section),
      page_views: entry.views,
      share: all > 0 ? Math.round((entry.views / all) * 10000) / 10000 : 0,
      pages: entry.pages,
    }))
    .sort((a, b) => b.page_views - a.page_views)
}

/**
 * Top individual pages. Paths outside known sections are left out (they can
 * be mistyped or spam URLs); they still count in the `otras` section total.
 */
export function buildTopPages(pages: PageRow[], limit = 50) {
  return pages
    .map((page) => ({ ...page, section: sectionForPath(page.path) }))
    .filter((page) => page.section !== 'otras' && page.path.startsWith('/'))
    .sort((a, b) => b.pageViews - a.pageViews)
    .slice(0, limit)
    .map((page) => ({
      path: page.path,
      section: page.section,
      page_views: page.pageViews,
      active_users: page.activeUsers,
    }))
}

export type BreakdownDimension =
  | 'deviceCategory'
  | 'sessionDefaultChannelGroup'
  | 'countryId'
  | 'region'
  | 'newVsReturning'
  | 'landingPage'
  | 'hour'
  | 'operatingSystem'

export interface BreakdownRow {
  key: string
  active_users: number
  sessions: number
  page_views: number
}

type DimensionFilter = NonNullable<Parameters<ReportClient['runReport']>[0]>['dimensionFilter']

export interface BreakdownOptions {
  /** Extra filter, AND-ed with the hostname filter (`runReportRows`). */
  dimensionFilter?: DimensionFilter
  /** Max rows (GA default 50 here). */
  limit?: number
}

/**
 * Rows with the same key summed, top by sessions. GA reports an unset dimension as `''` on
 * fresh days and `(not set)` on processed ones; both map to `(not set)` and must be one row.
 * Users are summed as an approximation (a user may appear in both raw rows).
 */
export function mergeBreakdownRows(rows: readonly BreakdownRow[]): BreakdownRow[] {
  const merged = new Map<string, BreakdownRow>()
  for (const row of rows) {
    const current = merged.get(row.key)
    if (!current) {
      merged.set(row.key, { ...row })
      continue
    }
    current.active_users += row.active_users
    current.sessions += row.sessions
    current.page_views += row.page_views
  }
  return [...merged.values()].sort((a, b) => b.sessions - a.sessions)
}

export async function fetchBreakdown(
  client: ReportClient,
  property: string,
  dimension: BreakdownDimension,
  window: DateWindow,
  options: BreakdownOptions = {},
): Promise<BreakdownRow[]> {
  const rows = await runReportRows(client, {
    property,
    dateRanges: [{ startDate: window.startDate, endDate: window.endDate }],
    dimensions: [{ name: dimension }],
    metrics: [{ name: 'activeUsers' }, { name: 'sessions' }, { name: 'screenPageViews' }],
    orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
    limit: options.limit ?? 50,
    ...(options.dimensionFilter ? { dimensionFilter: options.dimensionFilter } : {}),
  })
  return mergeBreakdownRows(
    rows.map((row) => ({
      key: row.dimensionValues?.[0]?.value || '(not set)',
      active_users: Math.round(Number(row.metricValues?.[0]?.value) || 0),
      sessions: Math.round(Number(row.metricValues?.[1]?.value) || 0),
      page_views: Math.round(Number(row.metricValues?.[2]?.value) || 0),
    })),
  )
}

/** Argentina's ISO code: provinces are GA `region` rows filtered by `countryId`. */
export const ARGENTINA_COUNTRY_ID = 'AR'

export const ARGENTINA_FILTER: DimensionFilter = {
  filter: { fieldName: 'countryId', stringFilter: { value: ARGENTINA_COUNTRY_ID } },
}

/**
 * `/Plazos-Fijos/?utm_source=x` → `/plazos-fijos`. GA's `landingPage` is already a path, but
 * case, trailing slashes or a stray query string would split one page into several rows.
 */
export function normalizeLandingPath(path: string): string {
  const clean = (path || '').split(/[?#]/)[0]!.trim().toLowerCase()
  if (!clean.startsWith('/')) return clean
  return clean.length > 1 ? clean.replace(/\/+$/, '') || '/' : clean
}

/**
 * Sessions per landing page, merged by normalized path. Paths outside known sections are
 * left out like in `buildTopPages` (mistyped or spam URLs).
 */
export function buildLandingPages(rows: readonly BreakdownRow[], limit = 20) {
  const byPath = new Map<string, BreakdownRow>()
  for (const row of rows) {
    const path = normalizeLandingPath(row.key)
    if (!path.startsWith('/') || sectionForPath(path) === 'otras') continue
    const entry = byPath.get(path) ?? { key: path, active_users: 0, sessions: 0, page_views: 0 }
    // Users of the same page with different query strings can overlap: summed as an upper bound.
    entry.active_users += row.active_users
    entry.sessions += row.sessions
    entry.page_views += row.page_views
    byPath.set(path, entry)
  }
  return [...byPath.values()]
    .sort((a, b) => b.sessions - a.sessions)
    .slice(0, limit)
    .map((row) => ({
      path: row.key,
      section: sectionForPath(row.key),
      sessions: row.sessions,
      active_users: row.active_users,
      page_views: row.page_views,
    }))
}

/** One row per hour of the day (0–23, property time zone), zero-filled. */
export function buildHours(rows: readonly BreakdownRow[]) {
  const byHour = new Map<number, BreakdownRow>()
  for (const row of rows) {
    const hour = Number.parseInt(row.key, 10)
    if (Number.isInteger(hour) && hour >= 0 && hour <= 23) byHour.set(hour, row)
  }
  return Array.from({ length: 24 }, (_, hour) => {
    const row = byHour.get(hour)
    return {
      hour,
      active_users: row?.active_users ?? 0,
      sessions: row?.sessions ?? 0,
      page_views: row?.page_views ?? 0,
    }
  })
}

/**
 * Per-window payloads for a breakdown endpoint. The 30-day payload stays at the top level
 * (backward compatible with the original 30d-only files); `windows` holds every period.
 */
export function windowedPayload<T extends object>(
  entries: ReadonlyArray<{ window: DateWindow; payload: T }>,
  defaultKey: TrafficWindowKey = '30d',
) {
  const windows = Object.fromEntries(
    entries.map(({ window, payload }) => [
      window.key,
      {
        key: window.key,
        label: window.label,
        start_date: compactDate(window.startDate),
        end_date: compactDate(window.endDate),
        ...payload,
      },
    ]),
  )
  const fallback = entries.find((entry) => entry.window.key === defaultKey) ?? entries[0]
  if (!fallback) return { windows }
  return {
    start_date: compactDate(fallback.window.startDate),
    end_date: compactDate(fallback.window.endDate),
    ...fallback.payload,
    windows,
  }
}
