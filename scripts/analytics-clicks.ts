/**
 * Outbound-click deduplication shared by every public analytics endpoint.
 *
 * Turso stores three GA4 events per (date, link URL, section, content type):
 * - `click`: GA4 Enhanced Measurement's automatic outbound-link click. It fires for every
 *   link to another domain, including provider and sponsor links that also send their own
 *   event, and it was the only source before `provider_click` existed.
 * - `provider_click`: sent by the site for provider links, with a `content_type` category.
 * - `sponsor_click`: sent by the site for sponsor banners (plain `target="_blank"` anchors,
 *   so they also trigger the automatic `click`). Sponsors are providers too, so every public
 *   aggregation reports `sponsor_click` as `provider_click` (`reportedEventName`); the
 *   distinction only survives in GA.
 *
 * Summing all events double counts every provider/sponsor click. Per (date, resolved provider,
 * page when known) the outbound clicks are:
 *
 *   max(click, provider_click + sponsor_click)
 *
 * The explicit events keep their own category; the automatic clicks in excess of them (clicks
 * from clients that only sent `click`, e.g. an old cached PWA, or links without an explicit
 * event) are classified from the page where they happened when known, else with the legacy
 * provider → category inference (`inferCategory`).
 */
import {
  ANALYTICS_CATEGORY,
  analyticsSectionLabel,
  sectionForCategory,
} from '../app/lib/analytics-categories'
import { resolveCategory } from './analytics-categories'
import { getProviderName } from './analytics-providers'

export interface EventRow {
  date: string
  eventName: string
  /** Link URL (`provider_name` column); empty when GA did not report one. */
  providerUrl: string
  contentType: string
  /** Section, only meaningful for generic `button` / `link` content types. */
  section: string
  /**
   * Page where the event happened (`analytics_events_v2`); empty for days only in the v1
   * table. Optional so v1-shaped rows keep working.
   */
  pagePath?: string
  clicks: number
}

export type ClickSource = 'provider_click' | 'click'

/**
 * Event name shown in the public data: `sponsor_click` counts as `provider_click` (a click to
 * a sponsor is a click to a provider). Other names are unchanged.
 */
export function reportedEventName(eventName: string): string {
  return eventName === 'sponsor_click' ? 'provider_click' : eventName
}

/** A slice of deduplicated outbound clicks. `source: 'click'` = automatic clicks not covered by an explicit event. */
export interface OutboundClick {
  date: string
  /** Resolved provider name, or null when the event had no link URL. */
  provider: string | null
  category: string
  source: ClickSource
  clicks: number
}

const EXPLICIT_EVENTS = new Set<string>(['provider_click', 'sponsor_click'])

interface Group {
  date: string
  provider: string | null
  pagePath: string
  explicit: Map<string, OutboundClick>
  explicitTotal: number
  automatic: number
}

/**
 * Deduplicates raw event rows into outbound clicks, per (date, resolved provider, page).
 * The page is empty for v1-only days, so those keep the per-(date, provider) grouping; with
 * the page, the explicit event and the automatic `click` it triggers share the same group.
 *
 * Tradeoff: `max` assumes the automatic `click` covers every explicit event. That holds for
 * anchors (all provider/sponsor links), so on a day mixing old-PWA clients (only `click`) and
 * new clients (both events) `click` already equals new + old clicks. If explicit events ever
 * fire without an automatic `click` (blocked enhanced measurement, non-anchor navigation) on a
 * day that also has old-only clicks, `max` undercounts by the smaller of the two; it never
 * double counts.
 *
 * Event names other than the explicit ones are treated as automatic clicks.
 */
export function dedupeOutboundClicks(
  rows: readonly EventRow[],
  resolveProvider: (url: string) => string = getProviderName,
): OutboundClick[] {
  const groups = new Map<string, Group>()
  const providerCache = new Map<string, string | null>()

  for (const row of rows) {
    const clicks = Number(row.clicks) || 0
    if (clicks <= 0) continue

    const url = (row.providerUrl ?? '').trim()
    let provider = providerCache.get(url)
    if (provider === undefined) {
      provider = url ? resolveProvider(url) : null
      providerCache.set(url, provider)
    }

    const pagePath = (row.pagePath ?? '').trim()
    const key = `${row.date}\u0000${provider ?? ''}\u0000${pagePath}`
    let group = groups.get(key)
    if (!group) {
      group = {
        date: row.date,
        provider,
        pagePath,
        explicit: new Map(),
        explicitTotal: 0,
        automatic: 0,
      }
      groups.set(key, group)
    }

    if (!EXPLICIT_EVENTS.has(row.eventName)) {
      group.automatic += clicks
      continue
    }

    const category = resolveCategory({
      eventName: row.eventName,
      contentType: row.contentType,
      section: row.section,
      providerName: provider ?? '',
      pagePath,
    })
    const source = reportedEventName(row.eventName) as ClickSource
    const sliceKey = `${source}\u0000${category}`
    const slice = group.explicit.get(sliceKey)
    if (slice) slice.clicks += clicks
    else {
      group.explicit.set(sliceKey, {
        date: row.date,
        provider,
        category,
        source,
        clicks,
      })
    }
    group.explicitTotal += clicks
  }

  const result: OutboundClick[] = []
  for (const group of groups.values()) {
    result.push(...group.explicit.values())
    const remainder = group.automatic - group.explicitTotal
    if (remainder > 0) {
      result.push({
        date: group.date,
        provider: group.provider,
        category: resolveCategory({
          eventName: 'click',
          providerName: group.provider ?? '',
          pagePath: group.pagePath,
        }),
        source: 'click',
        clicks: remainder,
      })
    }
  }
  return result
}

// ---------------------------------------------------------------------------
// Endpoint builders. All click totals come from `dedupeOutboundClicks`.
// ---------------------------------------------------------------------------

function addTo<K>(map: Map<K, number>, key: K, value: number) {
  map.set(key, (map.get(key) ?? 0) + value)
}

function withProvider(clicks: readonly OutboundClick[]) {
  return clicks.filter((click): click is OutboundClick & { provider: string } => !!click.provider)
}

/** Most recent `count` dates present in the data, newest first. */
function recentDates(clicks: readonly OutboundClick[], count: number): Set<string> {
  return new Set([...new Set(clicks.map((click) => click.date))].sort().reverse().slice(0, count))
}

export function totalClicks(clicks: readonly OutboundClick[]): number {
  return clicks.reduce((sum, click) => sum + click.clicks, 0)
}

export function buildClicksByDate(clicks: readonly OutboundClick[], days = 30) {
  const dates = recentDates(clicks, days)
  const totals = new Map<string, number>()
  for (const click of clicks) if (dates.has(click.date)) addTo(totals, click.date, click.clicks)
  return [...totals.entries()]
    .map(([date, total_clicks]) => ({ date, total_clicks }))
    .sort((a, b) => b.date.localeCompare(a.date))
}

/** Deduplicated clicks per day split by source; sources add up to the daily total. */
export function buildDailyTrend(clicks: readonly OutboundClick[], days = 30) {
  const dates = recentDates(clicks, days)
  const totals = new Map<string, number>()
  for (const click of clicks) {
    if (dates.has(click.date)) addTo(totals, `${click.date}|${click.source}`, click.clicks)
  }
  return [...totals.entries()]
    .map(([key, value]) => {
      const [date, event_type] = key.split('|') as [string, string]
      return { date, event_type, clicks: value }
    })
    .sort((a, b) => b.date.localeCompare(a.date) || a.event_type.localeCompare(b.event_type))
}

export function buildDailyTrendByCategory(clicks: readonly OutboundClick[], days = 30) {
  const providerClicks = withProvider(clicks)
  const dates = recentDates(providerClicks, days)
  const byDate = new Map<string, Record<string, number>>()
  for (const click of providerClicks) {
    if (!dates.has(click.date)) continue
    const categories = byDate.get(click.date) ?? {}
    categories[click.category] = (categories[click.category] ?? 0) + click.clicks
    byDate.set(click.date, categories)
  }
  return [...byDate.entries()]
    .map(([date, categories]) => ({
      date,
      categories,
      total: Object.values(categories).reduce((sum, value) => sum + value, 0),
    }))
    .sort((a, b) => b.date.localeCompare(a.date))
}

interface ProviderStats {
  provider: string
  total_clicks: number
  days_active: number
}

function providerStats(clicks: readonly (OutboundClick & { provider: string })[]): ProviderStats[] {
  const totals = new Map<string, number>()
  const days = new Map<string, Set<string>>()
  for (const click of clicks) {
    addTo(totals, click.provider, click.clicks)
    const set = days.get(click.provider) ?? new Set<string>()
    set.add(click.date)
    days.set(click.provider, set)
  }
  return [...totals.entries()]
    .map(([provider, total_clicks]) => ({
      provider,
      total_clicks,
      days_active: days.get(provider)?.size ?? 0,
    }))
    .sort((a, b) => b.total_clicks - a.total_clicks || a.provider.localeCompare(b.provider))
}

export function buildClicksByProvider(clicks: readonly OutboundClick[]) {
  return providerStats(withProvider(clicks)).map(({ provider, total_clicks }) => ({
    provider,
    total_clicks,
  }))
}

/**
 * Overall provider ranking. Friendly pages (sister sites such as comparadolar.ar) are not
 * providers, so they only show up in their own section/category rankings.
 */
export function buildTopProviders(clicks: readonly OutboundClick[], limit = 10) {
  return providerStats(productClicks(clicks)).slice(0, limit)
}

/** Provider clicks without friendly pages, which are sister sites rather than providers. */
function productClicks(clicks: readonly OutboundClick[]) {
  return withProvider(clicks).filter((click) => click.category !== ANALYTICS_CATEGORY.paginaAmiga)
}

/** Daily clicks per provider for the comparison chart; friendly pages are left out. */
export function buildProviderTrend(clicks: readonly OutboundClick[]) {
  const totals = new Map<string, number>()
  for (const click of productClicks(clicks)) {
    addTo(totals, `${click.date}\u0000${click.provider}`, click.clicks)
  }
  return [...totals.entries()]
    .map(([key, value]) => {
      const [date, provider] = key.split('\u0000') as [string, string]
      return { date, provider, clicks: value }
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.clicks - a.clicks)
}

/**
 * Deduplicated clicks per provider and source: `provider_click` (including `sponsor_click`) is
 * the explicit event, `click` only the automatic clicks in excess of them. Sources add up to the
 * provider total. `avg_daily_clicks` is per day with clicks from that source.
 */
export function buildProviderComparison(clicks: readonly OutboundClick[]) {
  const totals = new Map<string, number>()
  const days = new Map<string, Set<string>>()
  for (const click of withProvider(clicks)) {
    const key = `${click.provider}\u0000${click.source}`
    addTo(totals, key, click.clicks)
    const set = days.get(key) ?? new Set<string>()
    set.add(click.date)
    days.set(key, set)
  }
  return [...totals.entries()]
    .map(([key, total_clicks]) => {
      const [provider, event_type] = key.split('\u0000') as [string, ClickSource]
      const activeDays = days.get(key)?.size ?? 1
      return {
        provider,
        event_type,
        total_clicks,
        avg_daily_clicks: Math.round((total_clicks / activeDays) * 100) / 100,
      }
    })
    .sort((a, b) => b.total_clicks - a.total_clicks)
}

export function buildClicksByCategory(clicks: readonly OutboundClick[]) {
  const categories = new Map<string, Map<string, number>>()
  for (const click of withProvider(clicks)) {
    const providers = categories.get(click.category) ?? new Map<string, number>()
    addTo(providers, click.provider, click.clicks)
    categories.set(click.category, providers)
  }
  return [...categories.entries()]
    .map(([category, providers]) => ({
      category,
      section: sectionForCategory(category),
      total_clicks: [...providers.values()].reduce((sum, value) => sum + value, 0),
      provider_count: providers.size,
      top_providers: [...providers.entries()]
        .map(([provider, value]) => ({ provider, clicks: value }))
        .sort((a, b) => b.clicks - a.clicks)
        .slice(0, 5),
    }))
    .sort((a, b) => b.total_clicks - a.total_clicks)
}

export function buildTopProvidersByCategory(clicks: readonly OutboundClick[]) {
  const byCategory = new Map<string, (OutboundClick & { provider: string })[]>()
  for (const click of withProvider(clicks)) {
    const list = byCategory.get(click.category) ?? []
    list.push(click)
    byCategory.set(click.category, list)
  }
  return Object.fromEntries(
    [...byCategory.entries()].map(([category, list]) => [category, providerStats(list)]),
  )
}

/** Raw event counts per event type (overlapping; not a click total). `sponsor_click` counts as `provider_click`. */
export function buildEventTypeTotals(rows: readonly EventRow[]) {
  const totals = new Map<string, number>()
  for (const row of rows) addTo(totals, reportedEventName(row.eventName), Number(row.clicks) || 0)
  return [...totals.entries()]
    .map(([event_type, total_clicks]) => ({ event_type, total_clicks }))
    .sort((a, b) => b.total_clicks - a.total_clicks)
}

// ---------------------------------------------------------------------------
// Site sections (`CATEGORY_SECTION` in app/lib/analytics-categories.ts).
// ---------------------------------------------------------------------------

/** Clicks per section with their category breakdown; providers deduplicated across categories. */
export function buildClicksBySection(clicks: readonly OutboundClick[]) {
  const sections = new Map<
    string,
    { categories: Map<string, number>; providers: Map<string, number> }
  >()
  for (const click of withProvider(clicks)) {
    const section = sectionForCategory(click.category)
    const entry = sections.get(section) ?? { categories: new Map(), providers: new Map() }
    addTo(entry.categories, click.category, click.clicks)
    addTo(entry.providers, click.provider, click.clicks)
    sections.set(section, entry)
  }
  return [...sections.entries()]
    .map(([section, entry]) => ({
      section,
      label: analyticsSectionLabel(section),
      total_clicks: [...entry.categories.values()].reduce((sum, value) => sum + value, 0),
      provider_count: entry.providers.size,
      categories: [...entry.categories.entries()]
        .map(([category, value]) => ({ category, total_clicks: value }))
        .sort((a, b) => b.total_clicks - a.total_clicks),
      top_providers: [...entry.providers.entries()]
        .map(([provider, value]) => ({ provider, clicks: value }))
        .sort((a, b) => b.clicks - a.clicks)
        .slice(0, 5),
    }))
    .sort((a, b) => b.total_clicks - a.total_clicks)
}

export function buildDailyTrendBySection(clicks: readonly OutboundClick[], days = 30) {
  return buildDailyTrendByCategory(clicks, days).map(({ date, categories, total }) => {
    const sections: Record<string, number> = {}
    for (const [category, value] of Object.entries(categories)) {
      const section = sectionForCategory(category)
      sections[section] = (sections[section] ?? 0) + value
    }
    return { date, sections, total }
  })
}

/** Full provider ranking per section; a provider in several categories of a section appears once. */
export function buildTopProvidersBySection(clicks: readonly OutboundClick[]) {
  const bySection = new Map<string, (OutboundClick & { provider: string })[]>()
  for (const click of withProvider(clicks)) {
    const section = sectionForCategory(click.category)
    const list = bySection.get(section) ?? []
    list.push(click)
    bySection.set(section, list)
  }
  return Object.fromEntries(
    [...bySection.entries()].map(([section, list]) => [section, providerStats(list)]),
  )
}

// ---------------------------------------------------------------------------
// Period windows (7d / 30d / 90d / all) for the dashboard's period selector.
// Each window filters the already deduplicated clicks by date, so the dedupe per
// (day, provider) is the same as in every other endpoint.
// ---------------------------------------------------------------------------

export interface ClickWindowRange {
  key: string
  label: string
  /** YYYYMMDD, inclusive. */
  startDate: string
  /** YYYYMMDD, inclusive (last complete day). */
  endDate: string
  /** The previous period of the same length, set only when the data covers it entirely. */
  previous?: { startDate: string; endDate: string }
}

export interface ClickWindowOptions {
  /** Providers kept in `provider_comparison` (by total clicks). */
  comparisonProviders?: number
  /** Providers kept per category in `top_providers_by_category`. */
  providersPerCategory?: number
}

function inRange(date: string, range: ClickWindowRange) {
  return date >= range.startDate && date <= range.endDate
}

interface Bucket {
  total: number
  sources: Record<string, number>
  categories: Record<string, number>
  providers: Set<string>
}

/**
 * Deduplicated clicks per bucket (day or month) split by source and by category, plus the
 * number of distinct providers clicked in the bucket.
 */
function bucketClicks(clicks: readonly OutboundClick[], bucketOf: (date: string) => string) {
  const buckets = new Map<string, Bucket>()
  for (const click of clicks) {
    const key = bucketOf(click.date)
    const bucket = buckets.get(key) ?? {
      total: 0,
      sources: {},
      categories: {},
      providers: new Set<string>(),
    }
    bucket.total += click.clicks
    bucket.sources[click.source] = (bucket.sources[click.source] ?? 0) + click.clicks
    if (click.provider) {
      bucket.categories[click.category] = (bucket.categories[click.category] ?? 0) + click.clicks
      bucket.providers.add(click.provider)
    }
    buckets.set(key, bucket)
  }
  return [...buckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(
      ([key, { providers, ...bucket }]) => [key, { ...bucket, providers: providers.size }] as const,
    )
}

function uniqueProviders(clicks: readonly OutboundClick[]) {
  return new Set(clicks.map((click) => click.provider).filter(Boolean)).size
}

function previousTotals(
  clicks: readonly OutboundClick[],
  { startDate, endDate }: { startDate: string; endDate: string },
) {
  const previousClicks = clicks.filter((click) => click.date >= startDate && click.date <= endDate)
  return {
    start_date: startDate,
    end_date: endDate,
    total_clicks: totalClicks(previousClicks),
    unique_providers: uniqueProviders(previousClicks),
  }
}

export function buildClickWindow(
  rows: readonly EventRow[],
  clicks: readonly OutboundClick[],
  range: ClickWindowRange,
  { comparisonProviders = 50, providersPerCategory = 25 }: ClickWindowOptions = {},
) {
  const windowRows = rows.filter((row) => inRange(row.date, range))
  const windowClicks = clicks.filter((click) => inRange(click.date, range))
  const byEventType = buildEventTypeTotals(windowRows)
  const topComparison = new Set(
    buildTopProviders(windowClicks, comparisonProviders).map((row) => row.provider),
  )
  const byCategory = buildTopProvidersByCategory(windowClicks)

  return {
    key: range.key,
    label: range.label,
    start_date: range.startDate,
    end_date: range.endDate,
    total_clicks: totalClicks(windowClicks),
    total_events: byEventType.reduce((sum, row) => sum + row.total_clicks, 0),
    unique_providers: uniqueProviders(windowClicks),
    days_tracked: new Set(windowRows.map((row) => row.date)).size,
    /** Totals of the previous period of the same length, for the "vs" deltas. */
    previous: range.previous ? previousTotals(clicks, range.previous) : null,
    by_event_type: byEventType,
    clicks_by_category: buildClicksByCategory(windowClicks),
    top_providers: buildTopProviders(windowClicks, 10),
    top_providers_by_category: Object.fromEntries(
      Object.entries(byCategory).map(([category, list]) => [
        category,
        list.slice(0, providersPerCategory),
      ]),
    ),
    provider_comparison: buildProviderComparison(windowClicks).filter((row) =>
      topComparison.has(row.provider),
    ),
  }
}

/**
 * Aggregates per window plus the series for the daily chart: `daily` covers the
 * longest day-based window (90 days) and `monthly` the all-time window.
 */
export function buildClickWindows(
  rows: readonly EventRow[],
  clicks: readonly OutboundClick[],
  ranges: readonly ClickWindowRange[],
  options?: ClickWindowOptions,
) {
  const dayRanges = ranges.filter((range) => range.key !== 'all')
  const longest = dayRanges.reduce<ClickWindowRange | undefined>(
    (acc, range) => (!acc || range.startDate < acc.startDate ? range : acc),
    undefined,
  )
  const all = ranges.find((range) => range.key === 'all')

  return {
    windows: Object.fromEntries(
      ranges.map((range) => [range.key, buildClickWindow(rows, clicks, range, options)]),
    ),
    daily: longest
      ? bucketClicks(
          clicks.filter((click) => inRange(click.date, longest)),
          (date) => date,
        ).map(([date, bucket]) => ({ date, ...bucket }))
      : [],
    monthly: all
      ? bucketClicks(
          clicks.filter((click) => inRange(click.date, all)),
          (date) => date.slice(0, 6),
        ).map(([month, bucket]) => ({ month, ...bucket }))
      : [],
  }
}
