/**
 * Sparkline series and "vs previous period" deltas for the KPI cards of "Datos Abiertos".
 *
 * Day-based periods (7d / 30d / 90d) use one point per day of the window; "all" uses one
 * point per complete month, so a long history stays readable in a small card.
 */
import { formatYmd } from './open-data-analytics'
import {
  openDataPeriodDays,
  type ClickBucket,
  type ClicksByWindow,
  type OpenDataPeriod,
} from './open-data-periods'
import {
  formatYearMonth,
  type TrafficDailyRow,
  type TrafficMetricsRow,
  type TrafficMonthlyRow,
} from './open-data-traffic'

export interface SparkPoint {
  /** `YYYYMMDD` for days, `YYYYMM` for months. */
  key: string
  value: number
}

export interface KpiSeries {
  granularity: 'day' | 'month'
  points: SparkPoint[]
}

/** Inclusive `YYYYMMDD` range. */
export interface YmdRange {
  start_date: string
  end_date: string
}

function ymdToDate(ymd: string): Date {
  return new Date(
    Date.UTC(Number(ymd.slice(0, 4)), Number(ymd.slice(4, 6)) - 1, Number(ymd.slice(6, 8))),
  )
}

function dateToYmd(date: Date): string {
  return date.toISOString().slice(0, 10).replaceAll('-', '')
}

function addYmdDays(ymd: string, days: number): string {
  const date = ymdToDate(ymd)
  date.setUTCDate(date.getUTCDate() + days)
  return dateToYmd(date)
}

/** Every `YYYYMMDD` of an inclusive range. */
export function ymdDays({ start_date, end_date }: YmdRange): string[] {
  const days: string[] = []
  for (let day = start_date; day <= end_date; day = addYmdDays(day, 1)) days.push(day)
  return days
}

/**
 * Months (`YYYYMM`) of a range that are complete: the month of `end_date` is left out unless
 * `end_date` is its last day, so the series does not end in an artificial drop.
 */
export function completeMonths({ start_date, end_date }: YmdRange): string[] {
  const last =
    addYmdDays(end_date, 1).slice(4, 6) === end_date.slice(4, 6)
      ? addYmdDays(`${end_date.slice(0, 6)}01`, -1).slice(0, 6)
      : end_date.slice(0, 6)
  const months: string[] = []
  let year = Number(start_date.slice(0, 4))
  let month = Number(start_date.slice(4, 6))
  for (;;) {
    const key = `${year}${String(month).padStart(2, '0')}`
    if (key > last) break
    months.push(key)
    month += 1
    if (month > 12) {
      month = 1
      year += 1
    }
  }
  return months
}

/** Relative change (`0.12` = +12%); null when there is nothing to compare against. */
export function percentChange(
  current: number | null | undefined,
  previous: number | null | undefined,
): number | null {
  if (current == null || previous == null) return null
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous <= 0) return null
  return current / previous - 1
}

// ---------------------------------------------------------------------------
// Traffic
// ---------------------------------------------------------------------------

/** Value of a traffic KPI for one day, one month or a whole period. */
export type TrafficMetric = (row: TrafficMetricsRow) => number

export const TRAFFIC_METRICS = {
  activeUsers: (row) => row.active_users,
  newUsers: (row) => row.new_users,
  sessions: (row) => row.sessions,
  pageViews: (row) => row.page_views,
  avgSessionDuration: (row) => row.avg_session_duration,
  engagementRate: (row) => row.engagement_rate,
  pagesPerSession: (row) => (row.sessions > 0 ? row.page_views / row.sessions : 0),
} satisfies Record<string, TrafficMetric>

/**
 * Traffic series for a period: daily rows inside the window, or complete months for "all".
 * Days without a row count as zero.
 */
export function trafficSeries(
  period: OpenDataPeriod,
  range: YmdRange,
  daily: readonly TrafficDailyRow[],
  monthly: readonly TrafficMonthlyRow[],
  metric: TrafficMetric,
): KpiSeries {
  if (period === 'all') {
    const byMonth = new Map(monthly.map((row) => [row.year_month, row]))
    return {
      granularity: 'month',
      points: completeMonths(range).flatMap((key) => {
        const row = byMonth.get(key)
        return row ? [{ key, value: metric(row) }] : []
      }),
    }
  }
  const byDay = new Map(daily.map((row) => [row.date, row]))
  return {
    granularity: 'day',
    points: ymdDays(range).map((key) => {
      const row = byDay.get(key)
      return { key, value: row ? metric(row) : 0 }
    }),
  }
}

// ---------------------------------------------------------------------------
// Clicks
// ---------------------------------------------------------------------------

/** Value of a click KPI for one day or month bucket. */
export type ClickMetric = (bucket: ClickBucket) => number | undefined

/**
 * Click series for a period from `clicks-by-window.json`: daily buckets inside the window
 * (zero-filled), or complete months for "all". Empty when a bucket lacks the metric (files
 * generated before it existed).
 */
export function clickSeries(
  period: OpenDataPeriod,
  data: ClicksByWindow | null | undefined,
  metric: ClickMetric,
): KpiSeries | null {
  const window = data?.windows[period]
  if (!data || !window) return null
  if (period === 'all') {
    const byMonth = new Map(data.monthly.map((bucket) => [bucket.month, bucket]))
    const points: SparkPoint[] = []
    for (const key of completeMonths(window)) {
      const bucket = byMonth.get(key)
      if (!bucket) continue
      const value = metric(bucket)
      if (value == null) return null
      points.push({ key, value })
    }
    return { granularity: 'month', points }
  }
  const byDay = new Map(data.daily.map((bucket) => [bucket.date, bucket]))
  const points: SparkPoint[] = []
  for (const key of ymdDays(window)) {
    const bucket = byDay.get(key)
    const value = bucket ? metric(bucket) : 0
    if (value == null) return null
    points.push({ key, value })
  }
  return { granularity: 'day', points }
}

/**
 * Outbound clicks per 100 sessions for each click point with sessions (clicks are tracked
 * since later than traffic, so the series starts with the clicks).
 */
export function clicksPerSessionsSeries(
  clicks: KpiSeries | null,
  sessions: KpiSeries,
): KpiSeries | null {
  if (!clicks || clicks.granularity !== sessions.granularity) return null
  const sessionsByKey = new Map(sessions.points.map((point) => [point.key, point.value]))
  return {
    granularity: clicks.granularity,
    points: clicks.points.flatMap((point) => {
      const total = sessionsByKey.get(point.key)
      return total && total > 0 ? [{ key: point.key, value: (point.value / total) * 100 }] : []
    }),
  }
}

// ---------------------------------------------------------------------------
// Deltas
// ---------------------------------------------------------------------------

/**
 * Change vs the previous period of the same length. Hidden (null) for "all", which has no
 * previous period, and when the generator did not publish it (not enough history).
 */
export function periodDelta(
  period: OpenDataPeriod,
  current: number | null | undefined,
  previous: number | null | undefined,
): number | null {
  return period === 'all' ? null : percentChange(current, previous)
}

/** Clicks per 100 sessions, or null without sessions. */
export function clicksPer100Sessions(
  clicks: number | null | undefined,
  sessions: number | null | undefined,
): number | null {
  return clicks != null && sessions ? (clicks / sessions) * 100 : null
}

// ---------------------------------------------------------------------------
// Card payloads
// ---------------------------------------------------------------------------

/** `20261211` → `11/12/2026`, `202611` → `nov 2026`. */
export function sparkPointLabel(key: string): string {
  if (/^\d{6}$/.test(key)) return formatYearMonth(key)
  return formatYmd(key)
}

/** Hover tooltip content of a sparkline point, laid out like the chart tooltips. */
export interface SparkTooltip {
  /** Date of the point: `11/12/2026` or `nov 2026`. */
  title: string
  /** What the value counts, e.g. "Sesiones". */
  label: string
  /** Value formatted like the KPI. */
  value: string
}

export interface KpiTrend {
  points: SparkPoint[]
  caption: string
  tooltip: (point: SparkPoint) => SparkTooltip
}

/**
 * Sparkline payload of a KPI card. `noun` names what one point counts ("Sesiones" →
 * "Sesiones por día" / "Sesiones por mes").
 */
export function kpiTrend(
  series: KpiSeries | null,
  noun: string,
  format: (value: number) => string,
): KpiTrend | null {
  if (!series || series.points.length < 2) return null
  return {
    points: series.points,
    caption: `${noun} por ${series.granularity === 'day' ? 'día' : 'mes'}`,
    tooltip: (point) => ({
      title: sparkPointLabel(point.key),
      label: noun,
      value: format(point.value),
    }),
  }
}

/** "vs 30 días anteriores"; empty for "all". */
export function deltaLabel(period: OpenDataPeriod): string {
  const days = openDataPeriodDays(period)
  return days ? `vs ${days} días anteriores` : ''
}

/** Sparkline accents; mid-tone so they read on light and dark cards. */
export const KPI_COLORS = {
  users: '#3b82f6',
  sessions: '#d97706',
  pageViews: '#10b981',
  clicks: '#8b5cf6',
  providers: '#0ea5e9',
  ratio: '#ec4899',
  newUsers: '#6366f1',
  duration: '#14b8a6',
  engagement: '#f59e0b',
  pagesPerSession: '#84cc16',
} as const
