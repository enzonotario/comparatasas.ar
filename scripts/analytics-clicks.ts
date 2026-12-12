/**
 * Outbound-click deduplication shared by every public analytics endpoint.
 *
 * Turso stores three GA4 events per (date, link URL, section, content type):
 * - `click`: GA4 Enhanced Measurement's automatic outbound-link click. It fires for every
 *   link to another domain, including provider and sponsor links that also send their own
 *   event, and it was the only source before `provider_click` existed.
 * - `provider_click`: sent by the site for provider links, with a `content_type` category.
 * - `sponsor_click`: sent by the site for sponsor banners (plain `target="_blank"` anchors,
 *   so they also trigger the automatic `click`).
 *
 * Summing all events double counts every provider/sponsor click. Per (date, resolved provider)
 * the outbound clicks are:
 *
 *   max(click, provider_click + sponsor_click)
 *
 * The explicit events keep their own category; the automatic clicks in excess of them (clicks
 * from clients that only sent `click`, e.g. an old cached PWA, or links without an explicit
 * event) are classified with the legacy provider → category inference.
 */
import { analyticsSectionLabel, sectionForCategory } from '../app/lib/analytics-categories'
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
  clicks: number
}

export type ClickSource = 'provider_click' | 'sponsor_click' | 'click'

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
  explicit: Map<string, OutboundClick>
  explicitTotal: number
  automatic: number
}

/**
 * Deduplicates raw event rows into outbound clicks, per (date, resolved provider).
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

    const key = `${row.date}\u0000${provider ?? ''}`
    let group = groups.get(key)
    if (!group) {
      group = { date: row.date, provider, explicit: new Map(), explicitTotal: 0, automatic: 0 }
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
    })
    const sliceKey = `${row.eventName}\u0000${category}`
    const slice = group.explicit.get(sliceKey)
    if (slice) slice.clicks += clicks
    else {
      group.explicit.set(sliceKey, {
        date: row.date,
        provider,
        category,
        source: row.eventName as ClickSource,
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
        category: resolveCategory({ eventName: 'click', providerName: group.provider ?? '' }),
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

export function buildTopProviders(clicks: readonly OutboundClick[], limit = 10) {
  return providerStats(withProvider(clicks)).slice(0, limit)
}

export function buildProviderTrend(clicks: readonly OutboundClick[]) {
  const totals = new Map<string, number>()
  for (const click of withProvider(clicks)) {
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
 * Deduplicated clicks per provider and source: `provider_click` / `sponsor_click` are the
 * explicit events, `click` only the automatic clicks in excess of them. Sources add up to the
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

/** Raw event counts per event type (overlapping; not a click total). */
export function buildEventTypeTotals(rows: readonly EventRow[]) {
  const totals = new Map<string, number>()
  for (const row of rows) addTo(totals, row.eventName, Number(row.clicks) || 0)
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
