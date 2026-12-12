/**
 * Types and transforms for the public site-traffic JSON
 * (`scripts/traffic-report.ts`). Dates are `YYYYMMDD`, months `YYYYMM`.
 *
 * Unique users are only meaningful per period as GA reports them: daily rows
 * are unique per day, monthly rows per month, and `traffic-summary.json`
 * windows per window. Sums of daily users are user-days, not unique users.
 */
import type { ProviderTrendSeries, SeriesPoint } from './open-data-analytics'
import { ymdToIso } from './open-data-analytics'

export interface TrafficMetricsRow {
  active_users: number
  new_users: number
  sessions: number
  page_views: number
  engaged_sessions: number
  avg_session_duration: number
  engagement_rate: number
}

export interface TrafficDailyRow extends TrafficMetricsRow {
  date: string
}

export interface TrafficMonthlyRow extends TrafficMetricsRow {
  year_month: string
}

export type TrafficWindowKey = '7d' | '30d' | '90d' | 'all'

export interface TrafficWindow extends TrafficMetricsRow {
  key: TrafficWindowKey
  label: string
  start_date: string
  end_date: string
  pages_per_session: number
  /** GA totals of the previous period of the same length; null without enough history. */
  previous?: Omit<TrafficWindow, 'previous'> | null
}

export interface TrafficSummary {
  windows: TrafficWindow[]
  generated_at: string
}

export interface TrafficRange {
  start_date: string
  end_date: string
}

export interface TrafficSections extends TrafficRange {
  sections: Array<{
    section: string
    label: string
    page_views: number
    share: number
    pages: number
  }>
}

export interface TrafficPages extends TrafficRange {
  pages: Array<{ path: string; section: string; page_views: number; active_users: number }>
}

export interface TrafficBreakdownRow {
  key: string
  active_users: number
  sessions: number
  page_views: number
}

export interface TrafficBreakdown extends TrafficRange {
  rows: TrafficBreakdownRow[]
}

export interface TrafficGeo extends TrafficRange {
  /** `key` is the ISO 3166-1 alpha-2 country code. */
  countries: TrafficBreakdownRow[]
  /** Argentine provinces, as named by Google Analytics. */
  regions: TrafficBreakdownRow[]
}

export interface TrafficLandingPages extends TrafficRange {
  pages: Array<{
    path: string
    section: string
    sessions: number
    active_users: number
    page_views: number
  }>
}

export interface TrafficHourRow {
  /** 0–23, property time zone (Argentina). */
  hour: number
  active_users: number
  sessions: number
  page_views: number
}

export interface TrafficHours extends TrafficRange {
  rows: TrafficHourRow[]
}

/** Breakdown file: the 30-day payload at the top level plus every period under `windows`. */
export type Windowed<T> = T & { windows?: Partial<Record<TrafficWindowKey, T>> }

export type TrafficSeriesMetric = 'active_users' | 'sessions' | 'page_views'

export const TRAFFIC_SERIES: ReadonlyArray<{
  metric: TrafficSeriesMetric
  label: string
  color: string
}> = [
  { metric: 'active_users', label: 'Usuarios por día', color: '#3b82f6' },
  { metric: 'sessions', label: 'Sesiones', color: '#d97706' },
  { metric: 'page_views', label: 'Páginas vistas', color: '#10b981' },
]

function addIsoDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/**
 * One zero-filled daily series per metric over the last `days` days of data
 * (`null` = all available days). `total` is the plain sum, which for
 * `active_users` is user-days and must not be presented as unique users.
 */
export function buildTrafficSeries(
  rows: readonly TrafficDailyRow[],
  days: number | null,
): ProviderTrendSeries[] {
  if (!rows.length) return []
  const byDate = new Map(rows.map((row) => [ymdToIso(row.date), row]))
  const dates = [...byDate.keys()].sort()
  const end = dates.at(-1)!
  const start = days ? addIsoDays(end, -(days - 1)) : dates[0]!

  const window: string[] = []
  for (let iso = start; iso <= end; iso = addIsoDays(iso, 1)) window.push(iso)

  return TRAFFIC_SERIES.map(({ metric, label }) => {
    const points: SeriesPoint[] = window.map((date) => ({
      date,
      series: label,
      value: byDate.get(date)?.[metric] ?? 0,
    }))
    return {
      provider: label,
      total: points.reduce((sum, point) => sum + point.value, 0),
      points,
    }
  })
}

/** Monthly unique users as bar points (`YYYYMM` → first day of the month). */
export function buildMonthlyUsers(rows: readonly TrafficMonthlyRow[]): SeriesPoint[] {
  return [...rows]
    .filter((row) => /^\d{6}$/.test(row.year_month))
    .sort((a, b) => a.year_month.localeCompare(b.year_month))
    .map((row) => ({
      date: `${row.year_month.slice(0, 4)}-${row.year_month.slice(4, 6)}-01`,
      series: 'Usuarios únicos del mes',
      value: row.active_users,
    }))
}

const DEVICE_LABELS: Record<string, string> = {
  mobile: 'Móvil',
  desktop: 'Escritorio',
  tablet: 'Tablet',
  'smart tv': 'Smart TV',
}

const CHANNEL_LABELS: Record<string, string> = {
  'Organic Search': 'Búsqueda orgánica',
  Direct: 'Directo',
  Referral: 'Sitios que enlazan',
  'Organic Social': 'Redes sociales',
  'Paid Social': 'Redes sociales (pago)',
  'Paid Search': 'Búsqueda paga',
  'Organic Video': 'Video',
  Email: 'Email',
  Display: 'Display',
  Affiliates: 'Afiliados',
  'Cross-network': 'Multired',
  'Organic Shopping': 'Shopping',
  Unassigned: 'Sin asignar',
  '(not set)': 'Sin asignar',
}

export function deviceLabel(key: string): string {
  return DEVICE_LABELS[key.toLowerCase()] ?? key
}

export function channelLabel(key: string): string {
  return CHANNEL_LABELS[key] ?? key
}

/** `202612` → `dic 2026`. */
export function formatYearMonth(yearMonth: string): string {
  const match = /^(\d{4})(\d{2})$/.exec(yearMonth)
  if (!match) return yearMonth
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1))
  return new Intl.DateTimeFormat('es-AR', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

export function findWindow(
  summary: TrafficSummary | null | undefined,
  key: TrafficWindowKey,
): TrafficWindow | undefined {
  return summary?.windows.find((window) => window.key === key)
}

const NOT_SET = new Set(['(not set)', '(other)', ''])

let countryNames: Intl.DisplayNames | undefined

/** `AR` → `Argentina`, in Spanish; unknown or missing codes → `Sin dato`. */
export function countryLabel(code: string): string {
  if (NOT_SET.has(code)) return 'Sin dato'
  try {
    countryNames ??= new Intl.DisplayNames(['es-AR', 'es'], { type: 'region' })
    return countryNames.of(code.toUpperCase()) ?? code
  } catch {
    return code
  }
}

const NEW_VS_RETURNING_LABELS: Record<string, string> = {
  new: 'Nuevos',
  returning: 'Recurrentes',
}

export function newVsReturningLabel(key: string): string {
  return NEW_VS_RETURNING_LABELS[key] ?? 'Sin dato'
}

/** GA dimension values without data (`(not set)`) read as `Sin dato`. */
export function breakdownLabel(key: string): string {
  return NOT_SET.has(key) ? 'Sin dato' : key
}

/** Share of each row in the total sessions, for compact ranked lists. */
export function sessionShares<T extends { sessions: number }>(rows: readonly T[]) {
  const total = rows.reduce((sum, row) => sum + row.sessions, 0)
  return rows.map((row) => ({ ...row, share: total > 0 ? row.sessions / total : 0 }))
}

/** Hour with the most sessions, or undefined when there are none. */
export function peakHour(rows: readonly TrafficHourRow[]): TrafficHourRow | undefined {
  return rows.reduce<TrafficHourRow | undefined>(
    (best, row) => (row.sessions > (best?.sessions ?? 0) ? row : best),
    undefined,
  )
}
