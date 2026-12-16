/**
 * Rows of `analytics_events` / `analytics_events_v2` as read by the generator, and the
 * normalization that keeps GA's two spellings of "no value" from double counting.
 *
 * GA4 reports an unset dimension (custom dimensions such as `customEvent:section` /
 * `customEvent:content_type` on automatic `click` and `sponsor_click` events) as an empty
 * string while the day is still fresh, and as `(not set)` once it is processed. The sync
 * re-reads each day for a week, so a day synced both fresh and processed got two rows with
 * different UNIQUE keys for the same events: ('', '') and ('(not set)', '(not set)'). Upserts
 * never delete the older one, so those events were counted twice (Oct 12 – Dec 4 2026 were
 * ~2x in the v1 table).
 *
 * Fix, in two places:
 * - the sync writes `(not set)` as `''` (`normalizeDimension`), so fresh and processed rows of
 *   a day share one key and the later sync overwrites the earlier one;
 * - the generator collapses rows that only differ by `''` / `(not set)` keeping the larger
 *   count (`collapseNotSetVariants`): both rows are the same events read at different times,
 *   the processed one being complete. This also repairs history GA no longer serves.
 */
import { reportedEventName, type EventRow } from './analytics-clicks'

export const NOT_SET = '(not set)'

/** `(not set)` / null → `''`; any other value unchanged. */
export function normalizeDimension(value: string | null | undefined): string {
  const text = value ?? ''
  return text === NOT_SET ? '' : text
}

/** One stored row (both tables; v1 rows have empty page and detail). */
export interface StoredEventRow {
  date: string
  eventName: string
  /** Link URL (`provider_name` column). */
  providerUrl: string
  section: string
  contentType: string
  pagePath: string
  contentDetail: string
  eventCount: number
}

/**
 * Merges rows whose key only differs by `''` vs `(not set)` into one normalized row with the
 * largest count (never the sum: they are two reads of the same events).
 */
export function collapseNotSetVariants(rows: readonly StoredEventRow[]): StoredEventRow[] {
  const byKey = new Map<string, StoredEventRow>()
  for (const row of rows) {
    const normalized: StoredEventRow = {
      date: row.date,
      eventName: row.eventName,
      providerUrl: normalizeDimension(row.providerUrl),
      section: normalizeDimension(row.section),
      contentType: normalizeDimension(row.contentType),
      pagePath: normalizeDimension(row.pagePath),
      contentDetail: normalizeDimension(row.contentDetail),
      eventCount: Number(row.eventCount) || 0,
    }
    const key = [
      normalized.date,
      normalized.eventName,
      normalized.providerUrl,
      normalized.section,
      normalized.contentType,
      normalized.pagePath,
      normalized.contentDetail,
    ].join('\u0000')
    const existing = byKey.get(key)
    if (!existing || normalized.eventCount > existing.eventCount) byKey.set(key, normalized)
  }
  return [...byKey.values()]
}

function isGeneric(contentType: string): boolean {
  const lower = contentType.toLowerCase()
  return lower === 'button' || lower === 'link'
}

/** Input of `dedupeOutboundClicks`; the section is only kept for generic content types. */
export function toEventRows(rows: readonly StoredEventRow[]): EventRow[] {
  return rows.map((row) => ({
    date: row.date,
    eventName: row.eventName,
    providerUrl: row.providerUrl,
    contentType: row.contentType,
    section: isGeneric(row.contentType) ? row.section : '',
    pagePath: row.pagePath,
    clicks: row.eventCount,
  }))
}

export interface EventTypeStatsRow {
  event_name: string
  has_category: 'con_categoria' | 'sin_categoria'
  total_clicks: number
  unique_providers: number
  days_tracked: number
}

/**
 * Raw totals per event type and category presence (`event-type-stats.json`).
 * `sponsor_click` counts as `provider_click`.
 */
export function buildEventTypeStatsRows(rows: readonly StoredEventRow[]): EventTypeStatsRow[] {
  const groups = new Map<
    string,
    { row: EventTypeStatsRow; providers: Set<string>; dates: Set<string> }
  >()
  for (const row of rows) {
    const hasCategory = row.contentType !== '' ? 'con_categoria' : 'sin_categoria'
    const eventName = reportedEventName(row.eventName)
    const key = `${eventName}\u0000${hasCategory}`
    let group = groups.get(key)
    if (!group) {
      group = {
        row: {
          event_name: eventName,
          has_category: hasCategory,
          total_clicks: 0,
          unique_providers: 0,
          days_tracked: 0,
        },
        providers: new Set(),
        dates: new Set(),
      }
      groups.set(key, group)
    }
    group.row.total_clicks += row.eventCount
    group.providers.add(row.providerUrl)
    group.dates.add(row.date)
  }
  return [...groups.values()]
    .map(({ row, providers, dates }) => ({
      ...row,
      unique_providers: providers.size,
      days_tracked: dates.size,
    }))
    .sort((a, b) => b.total_clicks - a.total_clicks)
}
