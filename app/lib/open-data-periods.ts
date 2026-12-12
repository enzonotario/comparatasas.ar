/**
 * Period selector of the "Datos Abiertos" sections (7d / 30d / 90d / all) and the
 * per-window views built from the generated `*-by-window` / `windows` data.
 */
import type {
  AnalyticsEventType,
  CategoryTotal,
  DailyCategoryRow,
  DailyTrendRow,
  EventTypeTotal,
  ProviderComparisonRow,
  TopProvider,
  TopProvidersByCategory,
} from './open-data-analytics'

export const OPEN_DATA_PERIODS = [
  { value: '7d', label: '7 días', days: 7 },
  { value: '30d', label: '30 días', days: 30 },
  { value: '90d', label: '90 días', days: 90 },
  { value: 'all', label: 'Todo', days: null },
] as const

export type OpenDataPeriod = (typeof OPEN_DATA_PERIODS)[number]['value']

export const DEFAULT_OPEN_DATA_PERIOD: OpenDataPeriod = '30d'

/** Query value (`?visitas=90d`) → period; anything unknown falls back to the default. */
export function parseOpenDataPeriod(value: unknown): OpenDataPeriod {
  const raw = Array.isArray(value) ? value[0] : value
  return OPEN_DATA_PERIODS.some((period) => period.value === raw)
    ? (raw as OpenDataPeriod)
    : DEFAULT_OPEN_DATA_PERIOD
}

/** Days of a period, or null for "all". */
export function openDataPeriodDays(period: OpenDataPeriod): number | null {
  return OPEN_DATA_PERIODS.find((item) => item.value === period)?.days ?? null
}

/** Number of days in an inclusive YYYYMMDD range. */
export function ymdRangeDays(start: string, end: string): number {
  const toUtc = (ymd: string) =>
    Date.UTC(Number(ymd.slice(0, 4)), Number(ymd.slice(4, 6)) - 1, Number(ymd.slice(6, 8)))
  return Math.max(1, Math.round((toUtc(end) - toUtc(start)) / 86_400_000) + 1)
}

/**
 * Breakdown for a period from a windowed traffic file (`windows.<period>`). Files
 * generated before the windows existed only carry the 30-day payload at the top level.
 */
export function pickWindow<T extends object>(
  file: (T & { windows?: Partial<Record<OpenDataPeriod, T>> }) | null | undefined,
  period: OpenDataPeriod,
): T | null {
  if (!file) return null
  const windowed = file.windows?.[period]
  if (windowed) return windowed
  return period === DEFAULT_OPEN_DATA_PERIOD && !file.windows ? file : null
}

// ---------------------------------------------------------------------------
// Clicks (`clicks-by-window.json`)
// ---------------------------------------------------------------------------

export interface ClickWindow {
  key: OpenDataPeriod
  label: string
  start_date: string
  end_date: string
  /** Deduplicated outbound clicks. */
  total_clicks: number
  /** Raw sum of events (overlapping). */
  total_events: number
  unique_providers: number
  days_tracked: number
  /** Totals of the previous period of the same length; null without enough history. */
  previous?: {
    start_date: string
    end_date: string
    total_clicks: number
    unique_providers: number
  } | null
  by_event_type: EventTypeTotal[]
  clicks_by_category: CategoryTotal[]
  top_providers: TopProvider[]
  top_providers_by_category: TopProvidersByCategory
  provider_comparison: ProviderComparisonRow[]
}

export interface ClickBucket {
  total: number
  /** Distinct providers clicked in the bucket (files generated since the KPI sparklines). */
  providers?: number
  sources: Record<string, number>
  categories: Record<string, number>
}

export interface ClicksByWindow {
  windows: Partial<Record<OpenDataPeriod, ClickWindow>>
  /** Daily buckets for the longest day-based window (90 days). */
  daily: Array<ClickBucket & { date: string }>
  /** Monthly buckets (`YYYYMM`) for the all-time window. */
  monthly: Array<ClickBucket & { month: string }>
  generated_at: string
}

export interface ClickWindowView {
  window: ClickWindow
  granularity: 'day' | 'month'
  dailyTrend: DailyTrendRow[]
  dailyTrendByCategory: DailyCategoryRow[]
}

/**
 * Everything the clicks section needs for one period. "all" uses monthly buckets
 * (dates as the first day of the month) so the chart stays readable.
 */
export function clickWindowView(
  data: ClicksByWindow | null | undefined,
  period: OpenDataPeriod,
): ClickWindowView | null {
  const window = data?.windows[period]
  if (!data || !window) return null

  const buckets =
    period === 'all'
      ? data.monthly.map((bucket) => ({ ...bucket, date: `${bucket.month}01` }))
      : data.daily.filter(
          (bucket) => bucket.date >= window.start_date && bucket.date <= window.end_date,
        )

  return {
    window,
    granularity: period === 'all' ? 'month' : 'day',
    dailyTrend: buckets.flatMap((bucket) =>
      Object.entries(bucket.sources).map(([source, clicks]) => ({
        date: bucket.date,
        event_type: source as AnalyticsEventType,
        clicks,
      })),
    ),
    dailyTrendByCategory: buckets.map((bucket) => ({
      date: bucket.date,
      categories: bucket.categories,
      total: bucket.total,
    })),
  }
}
