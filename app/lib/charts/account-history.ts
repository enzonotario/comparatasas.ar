import { scaleLinear } from 'd3-scale'
import type { AccountHistoryItem } from '../../composables/useAccountHistory'
import { parseHistoryDate } from '../../composables/useAccountHistoryChartZoomSync'

/** One product of the chart: its records and the name shown to the user. */
export interface AccountHistorySeries {
  slug: string
  name: string
  history: AccountHistoryItem[]
}

/**
 * Categorical colors in fixed order. Both sets pass the contrast (3:1) and
 * color-blind separation checks on the light and dark card surfaces.
 */
const SERIES_COLORS = {
  light: ['#257de0', '#e0601c', '#009a7c', '#b87d00'],
  dark: ['#338ced', '#e76624', '#00a888', '#d28e05'],
} as const

export function accountSeriesColor(index: number, dark: boolean): string {
  const colors = SERIES_COLORS[dark ? 'dark' : 'light']
  return colors[index % colors.length]!
}

/** Calendar day of a record (`YYYY-MM-DD`). */
function dayOf(item: AccountHistoryItem): string {
  return item.fecha.slice(0, 10)
}

/**
 * Sorted history with a single record per day (the last one received). The API
 * only stores changes, so the last value is carried to `today` to draw its
 * current level up to now.
 */
export function prepareAccountHistory(
  history: readonly AccountHistoryItem[],
  today: string,
): AccountHistoryItem[] {
  const byDay = new Map<string, AccountHistoryItem>()
  for (const item of history) byDay.set(dayOf(item), item)

  const items = [...byDay.entries()]
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([, item]) => item)
  const last = items.at(-1)
  if (last && dayOf(last) < today) items.push({ ...last, fecha: today })
  return items
}

/** Record in force at a date: the last one that is not later. `history` must be sorted. */
export function accountHistoryAt(
  history: readonly AccountHistoryItem[],
  date: Date,
): AccountHistoryItem | undefined {
  const day = date.toISOString().slice(0, 10)
  let low = 0
  let high = history.length
  while (low < high) {
    const middle = (low + high) >>> 1
    if (dayOf(history[middle]!) <= day) low = middle + 1
    else high = middle
  }
  return history[low - 1]
}

export function tnaPercent(item: AccountHistoryItem): number {
  return item.tna * 100
}

/** Limit to draw. `null` (no limit) and 0 (not informed) have no level in the chart. */
export function drawableLimit(item: AccountHistoryItem): number | null {
  return item.tope != null && item.tope > 0 ? item.tope : null
}

export interface StepPoint {
  date: Date
  value: number | null
}

/**
 * Points of a step-after line. Before a gap, the previous level is extended to
 * the date where the gap starts.
 */
export function toStepPoints(
  history: readonly AccountHistoryItem[],
  valueOf: (item: AccountHistoryItem) => number | null,
): StepPoint[] {
  const points: StepPoint[] = []
  for (const item of history) {
    const date = parseHistoryDate(item.fecha)
    const value = valueOf(item)
    const previous = points.at(-1)?.value ?? null
    if (value === null && previous !== null) points.push({ date, value: previous })
    points.push({ date, value })
  }
  return points
}

/** Every calendar day of the range, so the tooltip can stop at any date. */
export function daysBetween(start: Date, end: Date): Date[] {
  const days: Date[] = []
  const cursor = new Date(start)
  while (cursor <= end) {
    days.push(new Date(cursor))
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }
  return days
}

/**
 * For each series, how many earlier ones share its limit on some day. Lines on
 * the same level hide each other, so those with rank > 0 are drawn dashed.
 */
export function limitOverlapRanks(series: readonly AccountHistorySeries[]): number[] {
  return series.map((current, index) =>
    series.slice(0, index).reduce((rank, earlier) => {
      const shares = [...current.history, ...earlier.history].some((record) => {
        const date = parseHistoryDate(record.fecha)
        const left = accountHistoryAt(current.history, date)
        const right = accountHistoryAt(earlier.history, date)
        if (!left || !right) return false
        const limit = drawableLimit(left)
        return limit !== null && limit === drawableLimit(right)
      })
      return shares ? rank + 1 : rank
    }, 0),
  )
}

/** A metric drawn in a horizontal band of the shared 0–1 y scale. */
export interface ChartPanel {
  /** Bottom and top of the band. */
  band: readonly [number, number]
  /** Position of the panel title, just above the band. */
  titleY: number
  ticks: { position: number; value: number }[]
  toPosition: (value: number) => number
}

function createPanel(
  domain: readonly [number, number],
  band: readonly [number, number],
  titleY: number,
  tickCount: number,
): ChartPanel {
  const scale = scaleLinear().domain(domain).range(band)
  return {
    band,
    titleY,
    ticks: scale.ticks(tickCount).map((value) => ({ position: scale(value), value })),
    toPosition: (value) => scale(value),
  }
}

export function paddedDomain(values: readonly number[]): [number, number] {
  if (!values.length) return [0, 1]
  const min = values.reduce((left, right) => Math.min(left, right))
  const max = values.reduce((left, right) => Math.max(left, right))
  const pad = min === max ? Math.abs(min) * 0.1 || 1 : (max - min) * 0.1
  return [min >= 0 ? Math.max(0, min - pad) : min - pad, max + pad]
}

/**
 * Stacked panels: TNA on top, limits below. The limit panel is omitted when no
 * product has a positive limit.
 */
export function buildAccountHistoryPanels(series: readonly AccountHistorySeries[]): {
  tna: ChartPanel
  limit: ChartPanel | null
} {
  const items = series.flatMap((item) => item.history)
  const limits = items.map(drawableLimit).filter((value): value is number => value !== null)
  const tnaDomain = paddedDomain(items.map(tnaPercent))

  if (!limits.length) return { tna: createPanel(tnaDomain, [0, 0.93], 0.95, 6), limit: null }

  const maxLimit = limits.reduce((left, right) => Math.max(left, right))
  return {
    tna: createPanel(tnaDomain, [0.34, 0.93], 0.95, 5),
    limit: createPanel([0, maxLimit * 1.1], [0, 0.22], 0.24, 2),
  }
}
