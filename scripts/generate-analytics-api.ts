import 'dotenv/config'
import { createClient } from '@libsql/client'
import { mkdir, writeFile } from 'fs/promises'
import { join } from 'path'
import { resolveCategory } from './analytics-categories'
import { getProviderName } from './analytics-providers'
import { createAnalyticsClient, gaProperty } from './sync-analytics'
import type { DailyTraffic, MonthlyTraffic } from './sync-traffic'
import {
  buildSections,
  buildTopPages,
  compactDate,
  fetchBreakdown,
  fetchPages,
  fetchTrafficWindows,
  toDailyJson,
  toMonthlyJson,
  trafficWindows,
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

async function generateClicksByProvider() {
  const result = await query(`
    SELECT
      provider_name as provider_url,
      SUM(event_count) as total_clicks
    FROM analytics_events
    WHERE provider_name IS NOT NULL AND provider_name != ''
    GROUP BY provider_name
    ORDER BY total_clicks DESC
  `)
  const aggregated: Record<string, number> = {}
  for (const row of result.rows) {
    const name = getProviderName(row.provider_url as string)
    aggregated[name] = (aggregated[name] || 0) + (row.total_clicks as number)
  }
  return Object.entries(aggregated)
    .map(([provider, total_clicks]) => ({ provider, total_clicks }))
    .sort((a, b) => b.total_clicks - a.total_clicks)
}

async function generateClicksByDate() {
  const result = await query(`
    SELECT
      date,
      SUM(event_count) as total_clicks
    FROM analytics_events
    GROUP BY date
    ORDER BY date DESC
    LIMIT 30
  `)
  return result.rows
}

async function generateClicksByEventType() {
  const result = await query(`
    SELECT
      event_name as event_type,
      SUM(event_count) as total_clicks
    FROM analytics_events
    GROUP BY event_name
    ORDER BY total_clicks DESC
  `)
  return result.rows
}

async function generateTopProviders(limit: number = 10) {
  const result = await query(`
    SELECT
      provider_name as provider_url,
      SUM(event_count) as total_clicks,
      COUNT(DISTINCT date) as days_active
    FROM analytics_events
    WHERE provider_name IS NOT NULL AND provider_name != ''
    GROUP BY provider_name
    ORDER BY total_clicks DESC
  `)
  const aggregated: Record<string, { total_clicks: number; days_active: number }> = {}
  for (const row of result.rows) {
    const name = getProviderName(row.provider_url as string)
    if (!aggregated[name]) {
      aggregated[name] = { total_clicks: 0, days_active: 0 }
    }
    aggregated[name].total_clicks += row.total_clicks as number
    aggregated[name].days_active = Math.max(aggregated[name].days_active, row.days_active as number)
  }
  return Object.entries(aggregated)
    .map(([provider, data]) => ({ provider, ...data }))
    .sort((a, b) => b.total_clicks - a.total_clicks)
    .slice(0, limit)
}

async function generateDailyTrend() {
  const result = await query(`
    SELECT
      date,
      event_name as event_type,
      SUM(event_count) as clicks
    FROM analytics_events
    GROUP BY date, event_name
    ORDER BY date DESC
    LIMIT 90
  `)
  return result.rows
}

async function generateProviderTrend() {
  const result = await query(`
    SELECT
      date,
      provider_name as provider_url,
      SUM(event_count) as clicks
    FROM analytics_events
    WHERE provider_name IS NOT NULL AND provider_name != ''
    GROUP BY date, provider_name
    ORDER BY date DESC, clicks DESC
  `)
  return result.rows.map((row) => ({
    date: row.date,
    provider: getProviderName(row.provider_url as string),
    clicks: row.clicks,
  }))
}

async function generateSummary() {
  const totals = await query(`
    SELECT
      COUNT(*) as total_records,
      SUM(event_count) as total_clicks,
      COUNT(DISTINCT provider_name) as unique_providers,
      COUNT(DISTINCT date) as days_tracked,
      MIN(date) as first_date,
      MAX(date) as last_date
    FROM analytics_events
  `)

  const byEventType = await generateClicksByEventType()
  const topProviders = await generateTopProviders(5)

  return {
    ...totals.rows[0],
    by_event_type: byEventType,
    top_providers: topProviders,
    generated_at: new Date().toISOString(),
  }
}

async function generateProviderComparison() {
  const result = await query(`
    SELECT
      provider_name as provider_url,
      event_name as event_type,
      SUM(event_count) as total_clicks,
      ROUND(AVG(event_count), 2) as avg_daily_clicks
    FROM analytics_events
    WHERE provider_name IS NOT NULL AND provider_name != ''
    GROUP BY provider_name, event_name
    ORDER BY total_clicks DESC
  `)
  return result.rows.map((row) => ({
    provider: getProviderName(row.provider_url as string),
    event_type: row.event_type,
    total_clicks: row.total_clicks,
    avg_daily_clicks: row.avg_daily_clicks,
  }))
}

// Generar clicks agrupados por categoría (content_type)
async function generateClicksByCategory() {
  const result = await query(`
    SELECT
      content_type,
      CASE WHEN LOWER(content_type) IN ('button', 'link') THEN section ELSE '' END as section_hint,
      event_name,
      provider_name as provider_url,
      SUM(event_count) as total_clicks
    FROM analytics_events
    WHERE provider_name IS NOT NULL AND provider_name != ''
    GROUP BY content_type, section_hint, event_name, provider_name
    ORDER BY total_clicks DESC
  `)

  const categories: Record<string, { total_clicks: number; providers: Record<string, number> }> = {}

  for (const row of result.rows) {
    const contentType = row.content_type as string
    const eventName = row.event_name as string
    const providerUrl = row.provider_url as string
    const clicks = row.total_clicks as number
    const providerName = getProviderName(providerUrl)

    // Para eventos nuevos (provider_click), usar el content_type directamente
    // Para eventos legacy (click), inferir la categoría del provider
    const category = resolveCategory({
      eventName,
      contentType,
      section: row.section_hint as string,
      providerName,
    })

    if (!categories[category]) {
      categories[category] = { total_clicks: 0, providers: {} }
    }
    categories[category].total_clicks += clicks
    categories[category].providers[providerName] =
      (categories[category].providers[providerName] || 0) + clicks
  }

  // Convertir a array ordenado
  return Object.entries(categories)
    .map(([category, data]) => ({
      category,
      total_clicks: data.total_clicks,
      provider_count: Object.keys(data.providers).length,
      top_providers: Object.entries(data.providers)
        .map(([provider, clicks]) => ({ provider, clicks }))
        .sort((a, b) => b.clicks - a.clicks)
        .slice(0, 5),
    }))
    .sort((a, b) => b.total_clicks - a.total_clicks)
}

// Generar top providers por categoría
async function generateTopProvidersByCategory() {
  const result = await query(`
    SELECT
      content_type,
      CASE WHEN LOWER(content_type) IN ('button', 'link') THEN section ELSE '' END as section_hint,
      event_name,
      provider_name as provider_url,
      SUM(event_count) as total_clicks,
      COUNT(DISTINCT date) as days_active
    FROM analytics_events
    WHERE provider_name IS NOT NULL AND provider_name != ''
    GROUP BY content_type, section_hint, event_name, provider_name
    ORDER BY total_clicks DESC
  `)

  const categories: Record<
    string,
    Array<{ provider: string; total_clicks: number; days_active: number }>
  > = {}

  for (const row of result.rows) {
    const contentType = row.content_type as string
    const eventName = row.event_name as string
    const providerUrl = row.provider_url as string
    const clicks = row.total_clicks as number
    const daysActive = row.days_active as number
    const providerName = getProviderName(providerUrl)

    const category = resolveCategory({
      eventName,
      contentType,
      section: row.section_hint as string,
      providerName,
    })

    if (!categories[category]) {
      categories[category] = []
    }

    // Buscar si ya existe el provider en esta categoría
    const existing = categories[category].find((p) => p.provider === providerName)
    if (existing) {
      existing.total_clicks += clicks
      existing.days_active = Math.max(existing.days_active, daysActive)
    } else {
      categories[category].push({
        provider: providerName,
        total_clicks: clicks,
        days_active: daysActive,
      })
    }
  }

  // Ordenar providers dentro de cada categoría
  for (const category of Object.keys(categories)) {
    categories[category].sort((a, b) => b.total_clicks - a.total_clicks)
  }

  return categories
}

// Generar estadísticas separadas: legacy vs nuevos eventos
async function generateEventTypeStats() {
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

  return {
    legacy: result.rows.filter((r) => r.event_name === 'click'),
    new_events: result.rows.filter(
      (r) => r.event_name === 'provider_click' || r.event_name === 'sponsor_click',
    ),
    summary: {
      total_legacy: result.rows
        .filter((r) => r.event_name === 'click')
        .reduce((sum, r) => sum + (r.total_clicks as number), 0),
      total_new: result.rows
        .filter((r) => r.event_name !== 'click')
        .reduce((sum, r) => sum + (r.total_clicks as number), 0),
      with_category: result.rows
        .filter((r) => r.has_category === 'con_categoria')
        .reduce((sum, r) => sum + (r.total_clicks as number), 0),
      without_category: result.rows
        .filter((r) => r.has_category === 'sin_categoria')
        .reduce((sum, r) => sum + (r.total_clicks as number), 0),
    },
  }
}

// Generar clicks por fecha y categoría
async function generateDailyTrendByCategory() {
  const result = await query(`
    SELECT
      date,
      content_type,
      CASE WHEN LOWER(content_type) IN ('button', 'link') THEN section ELSE '' END as section_hint,
      event_name,
      provider_name as provider_url,
      SUM(event_count) as clicks
    FROM analytics_events
    WHERE provider_name IS NOT NULL AND provider_name != ''
    GROUP BY date, content_type, section_hint, event_name, provider_name
    ORDER BY date DESC
    LIMIT 500
  `)

  const dailyData: Record<string, Record<string, number>> = {}

  for (const row of result.rows) {
    const date = row.date as string
    const contentType = row.content_type as string
    const eventName = row.event_name as string
    const providerUrl = row.provider_url as string
    const clicks = row.clicks as number
    const providerName = getProviderName(providerUrl)

    const category = resolveCategory({
      eventName,
      contentType,
      section: row.section_hint as string,
      providerName,
    })

    if (!dailyData[date]) {
      dailyData[date] = {}
    }
    dailyData[date][category] = (dailyData[date][category] || 0) + clicks
  }

  // Convertir a array
  return Object.entries(dailyData)
    .map(([date, categories]) => ({
      date,
      categories,
      total: Object.values(categories).reduce((sum, c) => sum + c, 0),
    }))
    .sort((a, b) => b.date.localeCompare(a.date))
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
 * Rolling-window uniques, sections, pages, devices and channels, queried live
 * from GA4 (6 requests). Skipped when GA credentials are not available, so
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
  const last30 = windows.find((window) => window.key === '30d')!
  const range = { start_date: compactDate(last30.startDate), end_date: compactDate(last30.endDate) }

  const summary = await fetchTrafficWindows(client, property, windows)
  await writeJson('traffic-summary.json', {
    windows: summary,
    generated_at: new Date().toISOString(),
  })

  const pages = await fetchPages(client, property, last30)
  await writeJson('traffic-sections.json', { ...range, sections: buildSections(pages) })
  await writeJson('traffic-pages.json', { ...range, pages: buildTopPages(pages) })

  const devices = await fetchBreakdown(client, property, 'deviceCategory', last30)
  await writeJson('traffic-devices.json', { ...range, rows: devices })
  const channels = await fetchBreakdown(client, property, 'sessionDefaultChannelGroup', last30)
  await writeJson('traffic-channels.json', { ...range, rows: channels })
}

async function main() {
  await mkdir(OUTPUT_DIR, { recursive: true })

  const endpoints = [
    { name: 'summary.json', fn: generateSummary },
    { name: 'clicks-by-provider.json', fn: generateClicksByProvider },
    { name: 'clicks-by-date.json', fn: generateClicksByDate },
    { name: 'clicks-by-event-type.json', fn: generateClicksByEventType },
    { name: 'top-providers.json', fn: () => generateTopProviders(10) },
    { name: 'daily-trend.json', fn: generateDailyTrend },
    { name: 'provider-trend.json', fn: generateProviderTrend },
    { name: 'provider-comparison.json', fn: generateProviderComparison },
    // Nuevos endpoints por categoría
    { name: 'clicks-by-category.json', fn: generateClicksByCategory },
    { name: 'top-providers-by-category.json', fn: generateTopProvidersByCategory },
    { name: 'event-type-stats.json', fn: generateEventTypeStats },
    { name: 'daily-trend-by-category.json', fn: generateDailyTrendByCategory },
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
