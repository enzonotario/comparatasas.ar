import 'dotenv/config'
import { BetaAnalyticsDataClient } from '@google-analytics/data'
import { createClient } from '@libsql/client'
import { normalizeDimension } from './analytics-stored-rows'
import { initializeTrafficTables, syncTraffic, withHostFilter } from './sync-traffic'

function getEnv(key: string): string {
  const value = process.env[key]
  if (!value) throw new Error(`Missing environment variable: ${key}`)
  return value
}

/** One GA4 row as stored in `analytics_events` (v1 key, no page or detail). */
export interface AnalyticsEvent {
  date: string
  eventName: string
  providerName: string
  section: string
  contentType: string
  eventCount: number
}

/** One GA4 row as stored in `analytics_events_v2`. */
export interface AnalyticsEventV2 extends AnalyticsEvent {
  /** Page where the event happened (GA4 `pagePath`). */
  pagePath: string
  /** `content_detail` event parameter; empty when GA does not report the dimension. */
  contentDetail: string
}

export function gaProperty(): string {
  return `properties/${getEnv('GA_PROPERTY_ID')}`
}

export function createAnalyticsClient() {
  const credentials = JSON.parse(getEnv('GOOGLE_APPLICATION_CREDENTIALS_JSON'))
  return new BetaAnalyticsDataClient({ credentials })
}

export function createTursoClient() {
  return createClient({
    url: getEnv('TURSO_URL'),
    authToken: getEnv('TURSO_AUTH_TOKEN'),
  })
}

export const EVENTS_V2_TABLE = 'analytics_events_v2'

export async function initializeDatabase(db: ReturnType<typeof createClient>) {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS analytics_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      event_name TEXT NOT NULL,
      provider_name TEXT,
      section TEXT,
      content_type TEXT,
      event_count INTEGER NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(date, event_name, provider_name, section, content_type)
    )
  `)

  await db.execute(`
    CREATE INDEX IF NOT EXISTS idx_events_date ON analytics_events(date)
  `)

  await db.execute(`
    CREATE INDEX IF NOT EXISTS idx_events_provider ON analytics_events(provider_name)
  `)

  // v2: same events with the page and the content detail. SQLite cannot change a UNIQUE
  // constraint in place, and adding the columns to v1 under its old key would make rows that
  // differ only by page overwrite each other, so v2 is a separate, additive table. Text columns
  // are NOT NULL DEFAULT '' because NULLs never conflict in a UNIQUE index (the upsert would
  // insert duplicates). v1 keeps being written (aggregated) as the fallback/rollback source.
  await db.execute(`
    CREATE TABLE IF NOT EXISTS ${EVENTS_V2_TABLE} (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      event_name TEXT NOT NULL,
      provider_name TEXT NOT NULL DEFAULT '',
      section TEXT NOT NULL DEFAULT '',
      content_type TEXT NOT NULL DEFAULT '',
      page_path TEXT NOT NULL DEFAULT '',
      content_detail TEXT NOT NULL DEFAULT '',
      event_count INTEGER NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(date, event_name, provider_name, section, content_type, page_path, content_detail)
    )
  `)

  await db.execute(`
    CREATE INDEX IF NOT EXISTS idx_events_v2_date ON ${EVENTS_V2_TABLE}(date)
  `)
}

const CLICK_EVENTS = ['provider_click', 'sponsor_click', 'click']

const BASE_DIMENSIONS = [
  'date',
  'eventName',
  'linkUrl',
  'customEvent:section',
  'customEvent:content_type',
  'pagePath',
]

const CONTENT_DETAIL_DIMENSION = 'customEvent:content_detail'

/** GA4 rows per page; the API allows up to 250k. */
const PAGE_SIZE = 100000

/**
 * gRPC INVALID_ARGUMENT (code 3): what GA4 returns for a dimension that is not registered,
 * sometimes with an empty message.
 */
export function isInvalidArgument(error: unknown): boolean {
  const { code, message } = (error ?? {}) as { code?: unknown; message?: unknown }
  return code === 3 || (typeof message === 'string' && message.includes('INVALID_ARGUMENT'))
}

async function runEventsReport(
  analyticsClient: Pick<BetaAnalyticsDataClient, 'runReport'>,
  startDate: string,
  endDate: string,
  dimensions: string[],
) {
  const rows: Array<{
    dimensionValues?: Array<{ value?: string | null }> | null
    metricValues?: Array<{ value?: string | null }> | null
  }> = []
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const [response] = await analyticsClient.runReport(
      withHostFilter({
        property: gaProperty(),
        dateRanges: [{ startDate, endDate }],
        dimensions: dimensions.map((name) => ({ name })),
        metrics: [{ name: 'eventCount' }],
        dimensionFilter: {
          orGroup: {
            expressions: CLICK_EVENTS.map((value) => ({
              filter: { fieldName: 'eventName', stringFilter: { value } },
            })),
          },
        },
        limit: PAGE_SIZE,
        offset,
      }),
    )
    const page = response?.rows ?? []
    rows.push(...page)
    const total = Number(response?.rowCount ?? 0)
    if (page.length < PAGE_SIZE || rows.length >= total) break
  }
  return rows
}

/**
 * Click events with their page and content detail. `customEvent:content_detail` only exists
 * once it is registered as a custom dimension in GA4; until then GA rejects the request and it
 * is retried without it (details stay empty).
 */
export async function fetchAnalyticsData(
  analyticsClient: Pick<BetaAnalyticsDataClient, 'runReport'>,
  startDate: string,
  endDate: string,
): Promise<AnalyticsEventV2[]> {
  let withDetail = true
  let rows
  try {
    rows = await runEventsReport(analyticsClient, startDate, endDate, [
      ...BASE_DIMENSIONS,
      CONTENT_DETAIL_DIMENSION,
    ])
  } catch (error) {
    if (!isInvalidArgument(error)) throw error
    console.warn(
      `GA rejected ${CONTENT_DETAIL_DIMENSION} (not registered?); syncing without it:`,
      error instanceof Error ? error.message : error,
    )
    withDetail = false
    rows = await runEventsReport(analyticsClient, startDate, endDate, BASE_DIMENSIONS)
  }

  return rows.map((row) => {
    const dimensions = row.dimensionValues || []
    const metrics = row.metricValues || []
    // `(not set)` → '': GA spells "no value" both ways (fresh vs processed days), which would
    // store the same events under two UNIQUE keys (see analytics-stored-rows.ts).
    const value = (index: number) =>
      index < 2 ? dimensions[index]?.value || '' : normalizeDimension(dimensions[index]?.value)
    return {
      date: value(0),
      eventName: value(1),
      providerName: value(2),
      section: value(3),
      contentType: value(4),
      pagePath: value(5),
      contentDetail: withDetail ? value(6) : '',
      eventCount: parseInt(metrics[0]?.value || '0', 10),
    }
  })
}

/** Sums v2 rows over page and detail: the rows of the v1 table (its UNIQUE key). */
export function aggregateToV1(events: readonly AnalyticsEvent[]): AnalyticsEvent[] {
  const byKey = new Map<string, AnalyticsEvent>()
  for (const event of events) {
    const key = [
      event.date,
      event.eventName,
      event.providerName,
      event.section,
      event.contentType,
    ].join('\u0000')
    const existing = byKey.get(key)
    if (existing) existing.eventCount += event.eventCount
    else {
      byKey.set(key, {
        date: event.date,
        eventName: event.eventName,
        providerName: event.providerName,
        section: event.section,
        contentType: event.contentType,
        eventCount: event.eventCount,
      })
    }
  }
  return [...byKey.values()]
}

export async function saveEvents(db: ReturnType<typeof createClient>, events: AnalyticsEvent[]) {
  for (const event of events) {
    await db.execute({
      sql: `
        INSERT INTO analytics_events (date, event_name, provider_name, section, content_type, event_count)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(date, event_name, provider_name, section, content_type)
        DO UPDATE SET event_count = excluded.event_count, created_at = CURRENT_TIMESTAMP
      `,
      args: [
        event.date,
        event.eventName,
        event.providerName,
        event.section,
        event.contentType,
        event.eventCount,
      ],
    })
  }
}

const V2_BATCH_SIZE = 200

export async function saveEventsV2(
  db: ReturnType<typeof createClient>,
  events: AnalyticsEventV2[],
) {
  for (let i = 0; i < events.length; i += V2_BATCH_SIZE) {
    await db.batch(
      events.slice(i, i + V2_BATCH_SIZE).map((event) => ({
        sql: `
          INSERT INTO ${EVENTS_V2_TABLE}
            (date, event_name, provider_name, section, content_type, page_path, content_detail, event_count)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(date, event_name, provider_name, section, content_type, page_path, content_detail)
          DO UPDATE SET event_count = excluded.event_count, created_at = CURRENT_TIMESTAMP
        `,
        args: [
          event.date,
          event.eventName,
          event.providerName,
          event.section,
          event.contentType,
          event.pagePath,
          event.contentDetail,
          event.eventCount,
        ],
      })),
      'write',
    )
  }
}

/** Writes both tables: v2 as reported, v1 aggregated to its key. */
export async function saveAllEvents(
  db: ReturnType<typeof createClient>,
  events: AnalyticsEventV2[],
) {
  await saveEventsV2(db, events)
  await saveEvents(db, aggregateToV1(events))
}

export function getDateRange(daysBack: number = 7): { startDate: string; endDate: string } {
  const endDate = new Date()
  const startDate = new Date()
  startDate.setDate(startDate.getDate() - daysBack)

  return {
    startDate: startDate.toISOString().split('T')[0],
    endDate: endDate.toISOString().split('T')[0],
  }
}

export async function syncAnalytics(daysBack: number = 7) {
  const analyticsClient = createAnalyticsClient()
  const db = createTursoClient()

  await initializeDatabase(db)

  const { startDate, endDate } = getDateRange(daysBack)
  console.log(`Fetching analytics from ${startDate} to ${endDate}`)

  const events = await fetchAnalyticsData(analyticsClient, startDate, endDate)
  console.log(`Found ${events.length} events`)

  await saveAllEvents(db, events)
  console.log('Events saved to database')

  await initializeTrafficTables(db)
  const traffic = await syncTraffic(analyticsClient, db, gaProperty(), startDate, endDate)
  console.log(`Traffic saved: ${traffic.days} days, ${traffic.months} months`)

  db.close()
}

if (import.meta.url === `file://${process.argv[1]}`) {
  syncAnalytics()
    .then(() => {
      console.log('Sync completed successfully')
      process.exit(0)
    })
    .catch((error) => {
      console.error('Sync failed:', error)
      process.exit(1)
    })
}
