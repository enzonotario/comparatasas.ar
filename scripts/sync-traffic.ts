/**
 * Site traffic (visits, users, page views) from the GA4 Data API.
 *
 * Only aggregates are requested: no user-level dimensions. Every request is
 * limited to the production hostnames (`withHostFilter`).
 *
 * Unique users are not additive across days, so:
 * - `analytics_traffic_daily` stores per-day metrics (each day's `active_users`
 *   is unique for that day only).
 * - `analytics_traffic_monthly` stores per-month metrics from a separate
 *   `yearMonth` query, so `active_users` is unique for the whole month.
 * - Rolling windows (7/30/90 days, all time) are queried live by the
 *   generator (see `fetchTrafficWindows`), never derived from daily rows.
 */
import type { BetaAnalyticsDataClient } from '@google-analytics/data'
import type { createClient } from '@libsql/client'

type Db = ReturnType<typeof createClient>
type ReportRequest = Parameters<BetaAnalyticsDataClient['runReport']>[0]

/** Minimal client surface, so tests can pass a mock. */
export interface ReportClient {
  runReport(request: ReportRequest): Promise<unknown>
}

interface ReportRow {
  dimensionValues?: Array<{ value?: string | null }> | null
  metricValues?: Array<{ value?: string | null }> | null
}

export const TRAFFIC_METRICS = [
  'activeUsers',
  'newUsers',
  'sessions',
  'screenPageViews',
  'engagedSessions',
  'averageSessionDuration',
  'engagementRate',
] as const

export interface TrafficMetrics {
  activeUsers: number
  newUsers: number
  sessions: number
  pageViews: number
  engagedSessions: number
  /** Seconds. */
  averageSessionDuration: number
  /** 0–1. */
  engagementRate: number
}

export interface DailyTraffic extends TrafficMetrics {
  /** YYYYMMDD */
  date: string
}

export interface MonthlyTraffic extends TrafficMetrics {
  /** YYYYMM */
  yearMonth: string
}

function num(value: string | null | undefined): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

/** Metric values in `TRAFFIC_METRICS` order → typed metrics. */
export function parseTrafficMetrics(
  values: Array<{ value?: string | null }> | null | undefined,
): TrafficMetrics {
  const v = values ?? []
  return {
    activeUsers: Math.round(num(v[0]?.value)),
    newUsers: Math.round(num(v[1]?.value)),
    sessions: Math.round(num(v[2]?.value)),
    pageViews: Math.round(num(v[3]?.value)),
    engagedSessions: Math.round(num(v[4]?.value)),
    averageSessionDuration: num(v[5]?.value),
    engagementRate: num(v[6]?.value),
  }
}

/**
 * Production hostnames. Every GA query is restricted to them so hits from
 * `nuxt dev`, preview deploys or copies of the site are left out.
 */
export const SITE_HOSTNAMES = ['comparatasas.ar', 'www.comparatasas.ar'] as const

type DimensionFilter = NonNullable<NonNullable<ReportRequest>['dimensionFilter']>

export const HOSTNAME_FILTER: DimensionFilter = {
  filter: {
    fieldName: 'hostName',
    inListFilter: { values: [...SITE_HOSTNAMES] },
  },
}

/** Adds the hostname filter, AND-ed with the request's own `dimensionFilter` if any. */
export function withHostFilter(request: ReportRequest): ReportRequest {
  const existing = request?.dimensionFilter
  return {
    ...request,
    dimensionFilter: existing
      ? { andGroup: { expressions: [HOSTNAME_FILTER, existing] } }
      : HOSTNAME_FILTER,
  }
}

export async function runReportRows(
  client: ReportClient,
  request: ReportRequest,
): Promise<ReportRow[]> {
  const response = (await client.runReport(withHostFilter(request))) as [
    { rows?: ReportRow[] | null },
  ]
  return response?.[0]?.rows ?? []
}

/** `2026-12-12` → `2026-12-01`. */
export function monthStart(isoDate: string): string {
  return `${isoDate.slice(0, 7)}-01`
}

export async function initializeTrafficTables(db: Db) {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS analytics_traffic_daily (
      date TEXT PRIMARY KEY,
      active_users INTEGER NOT NULL,
      new_users INTEGER NOT NULL,
      sessions INTEGER NOT NULL,
      page_views INTEGER NOT NULL,
      engaged_sessions INTEGER NOT NULL,
      avg_session_duration REAL NOT NULL,
      engagement_rate REAL NOT NULL,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `)
  await db.execute(`
    CREATE TABLE IF NOT EXISTS analytics_traffic_monthly (
      year_month TEXT PRIMARY KEY,
      active_users INTEGER NOT NULL,
      new_users INTEGER NOT NULL,
      sessions INTEGER NOT NULL,
      page_views INTEGER NOT NULL,
      engaged_sessions INTEGER NOT NULL,
      avg_session_duration REAL NOT NULL,
      engagement_rate REAL NOT NULL,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `)
}

const metricsRequest = TRAFFIC_METRICS.map((name) => ({ name }))

export async function fetchDailyTraffic(
  client: ReportClient,
  property: string,
  startDate: string,
  endDate: string,
): Promise<DailyTraffic[]> {
  const rows = await runReportRows(client, {
    property,
    dateRanges: [{ startDate, endDate }],
    dimensions: [{ name: 'date' }],
    metrics: metricsRequest,
    limit: 10000,
  })
  return rows
    .map((row) => ({
      date: row.dimensionValues?.[0]?.value ?? '',
      ...parseTrafficMetrics(row.metricValues),
    }))
    .filter((row) => /^\d{8}$/.test(row.date))
    .sort((a, b) => a.date.localeCompare(b.date))
}

/**
 * Per-month metrics. The range starts on the first day of `startDate`'s month
 * so every returned month is complete (or month-to-date for the current one):
 * a range that starts mid-month would under-count that month's unique users.
 */
export async function fetchMonthlyTraffic(
  client: ReportClient,
  property: string,
  startDate: string,
  endDate: string,
): Promise<MonthlyTraffic[]> {
  const rows = await runReportRows(client, {
    property,
    dateRanges: [{ startDate: monthStart(startDate), endDate }],
    dimensions: [{ name: 'yearMonth' }],
    metrics: metricsRequest,
    limit: 1000,
  })
  return rows
    .map((row) => ({
      yearMonth: row.dimensionValues?.[0]?.value ?? '',
      ...parseTrafficMetrics(row.metricValues),
    }))
    .filter((row) => /^\d{6}$/.test(row.yearMonth))
    .sort((a, b) => a.yearMonth.localeCompare(b.yearMonth))
}

function metricArgs(row: TrafficMetrics) {
  return [
    row.activeUsers,
    row.newUsers,
    row.sessions,
    row.pageViews,
    row.engagedSessions,
    row.averageSessionDuration,
    row.engagementRate,
  ]
}

const UPSERT_COLUMNS = `
  active_users = excluded.active_users,
  new_users = excluded.new_users,
  sessions = excluded.sessions,
  page_views = excluded.page_views,
  engaged_sessions = excluded.engaged_sessions,
  avg_session_duration = excluded.avg_session_duration,
  engagement_rate = excluded.engagement_rate,
  updated_at = CURRENT_TIMESTAMP
`

export async function saveDailyTraffic(db: Db, rows: DailyTraffic[]) {
  for (const row of rows) {
    await db.execute({
      sql: `
        INSERT INTO analytics_traffic_daily
          (date, active_users, new_users, sessions, page_views, engaged_sessions, avg_session_duration, engagement_rate)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(date) DO UPDATE SET ${UPSERT_COLUMNS}
      `,
      args: [row.date, ...metricArgs(row)],
    })
  }
}

export async function saveMonthlyTraffic(db: Db, rows: MonthlyTraffic[]) {
  for (const row of rows) {
    await db.execute({
      sql: `
        INSERT INTO analytics_traffic_monthly
          (year_month, active_users, new_users, sessions, page_views, engaged_sessions, avg_session_duration, engagement_rate)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(year_month) DO UPDATE SET ${UPSERT_COLUMNS}
      `,
      args: [row.yearMonth, ...metricArgs(row)],
    })
  }
}

/** Daily rows for the range plus every month it touches (2 API requests). */
export async function syncTraffic(
  client: ReportClient,
  db: Db,
  property: string,
  startDate: string,
  endDate: string,
) {
  const daily = await fetchDailyTraffic(client, property, startDate, endDate)
  await saveDailyTraffic(db, daily)
  const monthly = await fetchMonthlyTraffic(client, property, startDate, endDate)
  await saveMonthlyTraffic(db, monthly)
  return { days: daily.length, months: monthly.length }
}
