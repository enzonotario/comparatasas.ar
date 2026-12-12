import 'dotenv/config'
import { createClient } from '@libsql/client'
import { mkdir, writeFile } from 'fs/promises'
import { join } from 'path'
import {
  buildClicksByCategory,
  buildClicksByDate,
  buildClicksByProvider,
  buildClicksBySection,
  buildClickWindows,
  buildDailyTrend,
  buildDailyTrendByCategory,
  buildDailyTrendBySection,
  buildEventTypeTotals,
  buildProviderComparison,
  buildProviderTrend,
  buildTopProviders,
  buildTopProvidersByCategory,
  buildTopProvidersBySection,
  dedupeOutboundClicks,
  totalClicks,
  type ClickWindowRange,
  type EventRow,
  type OutboundClick,
} from './analytics-clicks'
import { createAnalyticsClient, EVENTS_V2_TABLE, gaProperty } from './sync-analytics'
import type { DailyTraffic, MonthlyTraffic } from './sync-traffic'
import {
  ARGENTINA_FILTER,
  buildHours,
  buildLandingPages,
  buildSections,
  buildTopPages,
  compactDate,
  fetchBreakdown,
  fetchPages,
  fetchTrafficWindows,
  previousTrafficWindows,
  toDailyJson,
  toMonthlyJson,
  trafficWindows,
  windowedPayload,
  type DateWindow,
} from './traffic-report'

function getEnv(key: string): string {
  const value = process.env[key]
  if (!value) throw new Error(`Missing environment variable: ${key}`)
  return value
}

const db = createClient({
  url: getEnv('TURSO_URL'),
  authToken: getEnv('TURSO_AUTH_TOKEN'),
})

const OUTPUT_DIR = join(process.cwd(), 'public', 'api', 'analytics')

interface QueryResult {
  rows: Record<string, unknown>[]
}

async function query(sql: string): Promise<QueryResult> {
  const result = await db.execute(sql)
  return {
    rows: result.rows.map((row) => {
      const obj: Record<string, unknown> = {}
      for (const [key, value] of Object.entries(row)) {
        obj[key] = value
      }
      return obj
    }),
  }
}

async function tableHasRows(table: string): Promise<boolean> {
  try {
    const result = await query(`SELECT 1 AS present FROM ${table} LIMIT 1`)
    return result.rows.length > 0
  } catch {
    // Table not created yet (created by sync-analytics.ts).
    return false
  }
}

/**
 * Raw event rows, the single input of every click endpoint (deduplicated in `analytics-clicks`).
 *
 * `analytics_events_v2` (with the page) is used for every date it has; dates it does not have
 * yet (before its first sync, or until a backfill with `initial-sync-analytics.ts`) come from
 * the v1 table, without page. Both tables are written from the same GA report per synced day,
 * so a date is never mixed. Without v2 rows, only v1 is read.
 */
async function loadEventRows(): Promise<EventRow[]> {
  const v1 = `
    SELECT date, event_name, provider_name, content_type, section, '' AS page_path, event_count
    FROM analytics_events`
  const source = (await tableHasRows(EVENTS_V2_TABLE))
    ? `
    SELECT date, event_name, provider_name, content_type, section, page_path, event_count
    FROM ${EVENTS_V2_TABLE}
    UNION ALL
    ${v1}
    WHERE date NOT IN (SELECT DISTINCT date FROM ${EVENTS_V2_TABLE})`
    : v1
  const result = await query(`
    SELECT
      date,
      event_name,
      COALESCE(provider_name, '') as provider_url,
      COALESCE(content_type, '') as content_type,
      CASE WHEN LOWER(content_type) IN ('button', 'link') THEN COALESCE(section, '') ELSE '' END as section_hint,
      COALESCE(page_path, '') as page_path,
      SUM(event_count) as clicks
    FROM (${source})
    GROUP BY date, event_name, provider_url, content_type, section_hint, page_path
  `)
  return result.rows.map((row) => ({
    date: String(row.date),
    eventName: String(row.event_name),
    providerUrl: String(row.provider_url ?? ''),
    contentType: String(row.content_type ?? ''),
    section: String(row.section_hint ?? ''),
    pagePath: String(row.page_path ?? ''),
    clicks: Number(row.clicks) || 0,
  }))
}

async function generateSummary(rows: EventRow[], clicks: OutboundClick[]) {
  const records = await query(`SELECT COUNT(*) as total_records FROM analytics_events`)
  const dates = [...new Set(rows.map((row) => row.date))].sort()
  const byEventType = buildEventTypeTotals(rows)

  return {
    total_records: Number(records.rows[0]?.total_records ?? 0),
    // Outbound clicks deduplicated per day and provider (see scripts/analytics-clicks.ts).
    total_clicks: totalClicks(clicks),
    // Raw sum of all events; `click` overlaps provider_click / sponsor_click.
    total_events: byEventType.reduce((sum, row) => sum + row.total_clicks, 0),
    unique_providers: new Set(clicks.map((click) => click.provider).filter(Boolean)).size,
    days_tracked: dates.length,
    first_date: dates[0] ?? null,
    last_date: dates.at(-1) ?? null,
    by_event_type: byEventType,
    top_providers: buildTopProviders(clicks, 5),
    generated_at: new Date().toISOString(),
  }
}

// Raw counts per event type (they overlap) plus the deduplicated click total.
async function generateEventTypeStats(clicks: OutboundClick[]) {
  const result = await query(`
    SELECT
      event_name,
      CASE
        WHEN content_type IS NOT NULL AND content_type != '' AND content_type != '(not set)'
        THEN 'con_categoria'
        ELSE 'sin_categoria'
      END as has_category,
      SUM(event_count) as total_clicks,
      COUNT(DISTINCT provider_name) as unique_providers,
      COUNT(DISTINCT date) as days_tracked
    FROM analytics_events
    GROUP BY event_name, has_category
    ORDER BY total_clicks DESC
  `)
  const sum = (filter: (row: Record<string, unknown>) => boolean) =>
    result.rows.filter(filter).reduce((acc, row) => acc + Number(row.total_clicks || 0), 0)

  return {
    // `legacy` keeps its name for compatibility: it is GA's automatic outbound `click`.
    legacy: result.rows.filter((r) => r.event_name === 'click'),
    new_events: result.rows.filter(
      (r) => r.event_name === 'provider_click' || r.event_name === 'sponsor_click',
    ),
    summary: {
      total_legacy: sum((r) => r.event_name === 'click'),
      total_new: sum((r) => r.event_name !== 'click'),
      total_events: sum(() => true),
      deduplicated_total: totalClicks(clicks),
      with_category: sum((r) => r.has_category === 'con_categoria'),
      without_category: sum((r) => r.has_category === 'sin_categoria'),
    },
  }
}

async function writeJson(filename: string, data: unknown) {
  const filepath = join(OUTPUT_DIR, filename)
  await writeFile(filepath, JSON.stringify(data, null, 2))
  console.log(`Generated: ${filepath}`)
}

function trafficMetricsFromRow(row: Record<string, unknown>) {
  return {
    activeUsers: Number(row.active_users) || 0,
    newUsers: Number(row.new_users) || 0,
    sessions: Number(row.sessions) || 0,
    pageViews: Number(row.page_views) || 0,
    engagedSessions: Number(row.engaged_sessions) || 0,
    averageSessionDuration: Number(row.avg_session_duration) || 0,
    engagementRate: Number(row.engagement_rate) || 0,
  }
}

/** Daily and monthly traffic stored by the sync scripts. */
async function generateStoredTraffic(): Promise<string | undefined> {
  try {
    const daily = await query(`SELECT * FROM analytics_traffic_daily ORDER BY date`)
    const monthly = await query(`SELECT * FROM analytics_traffic_monthly ORDER BY year_month`)
    const dailyRows: DailyTraffic[] = daily.rows.map((row) => ({
      date: String(row.date),
      ...trafficMetricsFromRow(row),
    }))
    const monthlyRows: MonthlyTraffic[] = monthly.rows.map((row) => ({
      yearMonth: String(row.year_month),
      ...trafficMetricsFromRow(row),
    }))
    await writeJson('traffic-daily.json', toDailyJson(dailyRows))
    await writeJson('traffic-monthly.json', toMonthlyJson(monthlyRows))
    const first = dailyRows[0]?.date
    return first ? `${first.slice(0, 4)}-${first.slice(4, 6)}-${first.slice(6, 8)}` : undefined
  } catch (error) {
    // Tables are created by sync-analytics.ts; skip until the first traffic sync.
    console.warn('Skipping stored traffic:', error instanceof Error ? error.message : error)
    return undefined
  }
}

/**
 * Rolling-window uniques, sections, pages, devices, channels and the extra breakdowns
 * (`generateTrafficBreakdowns`), queried live from GA4. Skipped when GA credentials are not available, so
 * the previous files are kept.
 */
async function generateLiveTraffic(earliest: string | undefined) {
  if (!process.env.GA_PROPERTY_ID || !process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON) {
    console.warn('Skipping live traffic: GA credentials not set')
    return
  }
  const client = createAnalyticsClient()
  const property = gaProperty()
  const windows = trafficWindows(new Date(), earliest)

  const summary = await fetchTrafficWindows(client, property, windows)
  // One more request: the previous period of each day window, for the "vs" deltas.
  const previousWindows = previousTrafficWindows(windows, earliest)
  const previous = previousWindows.length
    ? await fetchTrafficWindows(client, property, previousWindows)
    : []
  await writeJson('traffic-summary.json', {
    windows: summary.map((window) => ({
      ...window,
      previous: previous.find((item) => item.key === window.key) ?? null,
    })),
    generated_at: new Date().toISOString(),
  })

  // One request per breakdown and window (3 × 4).
  const sections = []
  const pages = []
  const devices = []
  const channels = []
  for (const window of windows) {
    const pageRows = await fetchPages(client, property, window)
    sections.push({ window, payload: { sections: buildSections(pageRows) } })
    pages.push({ window, payload: { pages: buildTopPages(pageRows) } })
    devices.push({
      window,
      payload: { rows: await fetchBreakdown(client, property, 'deviceCategory', window) },
    })
    channels.push({
      window,
      payload: {
        rows: await fetchBreakdown(client, property, 'sessionDefaultChannelGroup', window),
      },
    })
  }
  await writeJson('traffic-sections.json', windowedPayload(sections))
  await writeJson('traffic-pages.json', windowedPayload(pages))
  await writeJson('traffic-devices.json', windowedPayload(devices))
  await writeJson('traffic-channels.json', windowedPayload(channels))

  await generateTrafficBreakdowns(client, property, windows)
}

type AnalyticsClient = ReturnType<typeof createAnalyticsClient>

/**
 * Geography, new vs returning, landing pages, hour of day and operating system per window
 * (6 requests × 4 windows). Each file is generated on its own: a rejected request skips only
 * that file and keeps its previous version (the dashboard treats missing files as optional).
 */
async function generateTrafficBreakdowns(
  client: AnalyticsClient,
  property: string,
  windows: DateWindow[],
) {
  const files: Array<{
    name: string
    payload: (window: DateWindow) => Promise<Record<string, unknown>>
  }> = [
    {
      name: 'traffic-geo.json',
      payload: async (window) => ({
        countries: await fetchBreakdown(client, property, 'countryId', window, { limit: 30 }),
        regions: await fetchBreakdown(client, property, 'region', window, {
          dimensionFilter: ARGENTINA_FILTER,
          limit: 30,
        }),
      }),
    },
    {
      name: 'traffic-new-returning.json',
      payload: async (window) => ({
        rows: await fetchBreakdown(client, property, 'newVsReturning', window),
      }),
    },
    {
      name: 'traffic-landing-pages.json',
      payload: async (window) => ({
        pages: buildLandingPages(
          await fetchBreakdown(client, property, 'landingPage', window, { limit: 1000 }),
        ),
      }),
    },
    {
      name: 'traffic-hours.json',
      payload: async (window) => ({
        rows: buildHours(await fetchBreakdown(client, property, 'hour', window)),
      }),
    },
    {
      name: 'traffic-os.json',
      payload: async (window) => ({
        rows: await fetchBreakdown(client, property, 'operatingSystem', window, { limit: 20 }),
      }),
    },
  ]

  for (const file of files) {
    try {
      const entries = []
      for (const window of windows) entries.push({ window, payload: await file.payload(window) })
      await writeJson(file.name, windowedPayload(entries))
    } catch (error) {
      console.error(`Skipping ${file.name}:`, error instanceof Error ? error.message : error)
    }
  }
}

/** Click windows end on the last complete day, like the traffic windows. */
function clickWindowRanges(rows: EventRow[]): ClickWindowRange[] {
  const first = rows.reduce((min, row) => (!min || row.date < min ? row.date : min), '')
  const earliest = first
    ? `${first.slice(0, 4)}-${first.slice(4, 6)}-${first.slice(6, 8)}`
    : undefined
  const windows = trafficWindows(new Date(), earliest)
  const previous = previousTrafficWindows(windows, earliest)
  return windows.map((window) => {
    const before = previous.find((item) => item.key === window.key)
    return {
      key: window.key,
      label: window.label,
      startDate: compactDate(window.startDate),
      endDate: compactDate(window.endDate),
      previous: before
        ? { startDate: compactDate(before.startDate), endDate: compactDate(before.endDate) }
        : undefined,
    }
  })
}

async function main() {
  await mkdir(OUTPUT_DIR, { recursive: true })

  const rows = await loadEventRows()
  const clicks = dedupeOutboundClicks(rows)

  const endpoints: Array<{ name: string; fn: () => unknown }> = [
    { name: 'summary.json', fn: () => generateSummary(rows, clicks) },
    { name: 'clicks-by-provider.json', fn: () => buildClicksByProvider(clicks) },
    { name: 'clicks-by-date.json', fn: () => buildClicksByDate(clicks) },
    { name: 'clicks-by-event-type.json', fn: () => buildEventTypeTotals(rows) },
    { name: 'top-providers.json', fn: () => buildTopProviders(clicks, 10) },
    { name: 'daily-trend.json', fn: () => buildDailyTrend(clicks) },
    { name: 'provider-trend.json', fn: () => buildProviderTrend(clicks) },
    { name: 'provider-comparison.json', fn: () => buildProviderComparison(clicks) },
    { name: 'clicks-by-category.json', fn: () => buildClicksByCategory(clicks) },
    { name: 'top-providers-by-category.json', fn: () => buildTopProvidersByCategory(clicks) },
    { name: 'event-type-stats.json', fn: () => generateEventTypeStats(clicks) },
    { name: 'daily-trend-by-category.json', fn: () => buildDailyTrendByCategory(clicks) },
    { name: 'clicks-by-section.json', fn: () => buildClicksBySection(clicks) },
    { name: 'daily-trend-by-section.json', fn: () => buildDailyTrendBySection(clicks) },
    { name: 'top-providers-by-section.json', fn: () => buildTopProvidersBySection(clicks) },
    {
      name: 'clicks-by-window.json',
      fn: () => ({
        ...buildClickWindows(rows, clicks, clickWindowRanges(rows)),
        generated_at: new Date().toISOString(),
      }),
    },
  ]

  for (const endpoint of endpoints) {
    const data = await endpoint.fn()
    await writeJson(endpoint.name, data)
  }

  const earliestTrafficDate = await generateStoredTraffic()
  try {
    await generateLiveTraffic(earliestTrafficDate)
  } catch (error) {
    // Keep the click endpoints even if GA is unavailable.
    console.error('Live traffic generation failed:', error)
  }

  db.close()
  console.log('All analytics endpoints generated')
}

main().catch((error) => {
  console.error('Failed to generate analytics:', error)
  process.exit(1)
})
