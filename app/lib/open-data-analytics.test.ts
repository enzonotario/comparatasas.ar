import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  aggregateProviderComparison,
  buildDailyCategorySeries,
  buildDailyEventSeries,
  buildProviderTrend,
  eventTypeLabel,
  formatIsoDayMonth,
  formatYmd,
  OPEN_DATA_ENDPOINTS,
  openDataEndpointPath,
  OTHER_CATEGORIES_LABEL,
  ymdToIso,
} from './open-data-analytics'

describe('date helpers', () => {
  it('converts YYYYMMDD to ISO and display formats', () => {
    expect(ymdToIso('20261212')).toBe('2026-12-12')
    expect(ymdToIso('bad')).toBe('bad')
    expect(formatYmd('20260129')).toBe('29/01/2026')
    expect(formatYmd(undefined)).toBe('—')
    expect(formatIsoDayMonth('2026-01-29')).toBe('29/01')
  })
})

describe('endpoint catalog', () => {
  it('lists every JSON file published in public/api/analytics', () => {
    const dir = join(process.cwd(), 'public', 'api', 'analytics')
    const files = readdirSync(dir)
      .filter((file) => file.endsWith('.json'))
      .sort()
    expect(OPEN_DATA_ENDPOINTS.map((endpoint) => endpoint.file).sort()).toEqual(files)
    expect(openDataEndpointPath('summary.json')).toBe('/api/analytics/summary.json')
  })
})

describe('buildDailyEventSeries', () => {
  it('sorts by date and keeps a fixed event-type order', () => {
    const { points, series } = buildDailyEventSeries([
      { date: '20261211', event_type: 'sponsor_click', clicks: 2 },
      { date: '20261211', event_type: 'click', clicks: 5 },
      { date: '20261210', event_type: 'provider_click', clicks: 3 },
    ])
    expect(series).toEqual(['Clic saliente (histórico)', 'Clic a proveedor', 'Clic a sponsor'])
    expect(points.map((p) => [p.date, p.series, p.value])).toEqual([
      ['2026-12-10', 'Clic a proveedor', 3],
      ['2026-12-11', 'Clic saliente (histórico)', 5],
      ['2026-12-11', 'Clic a sponsor', 2],
    ])
  })

  it('falls back to the raw name for unknown event types', () => {
    expect(eventTypeLabel('custom_event')).toBe('custom_event')
  })
})

describe('buildDailyCategorySeries', () => {
  it('keeps top categories and folds the rest', () => {
    const { points, series } = buildDailyCategorySeries(
      [
        { date: '20261211', categories: { A: 10, B: 5, C: 1 }, total: 16 },
        { date: '20261210', categories: { A: 4, D: 2 }, total: 6 },
      ],
      2,
    )
    expect(series).toEqual(['A', 'B', OTHER_CATEGORIES_LABEL])
    expect(points).toEqual([
      { date: '2026-12-10', series: 'A', value: 4 },
      { date: '2026-12-10', series: OTHER_CATEGORIES_LABEL, value: 2 },
      { date: '2026-12-11', series: 'A', value: 10 },
      { date: '2026-12-11', series: 'B', value: 5 },
      { date: '2026-12-11', series: OTHER_CATEGORIES_LABEL, value: 1 },
    ])
  })
})

describe('aggregateProviderComparison', () => {
  it('merges duplicate provider rows and ranks by total', () => {
    const result = aggregateProviderComparison(
      [
        { provider: 'X', event_type: 'click', total_clicks: 3, avg_daily_clicks: 1 },
        { provider: 'Y', event_type: 'click', total_clicks: 5, avg_daily_clicks: 1 },
        { provider: 'X', event_type: 'click', total_clicks: 2, avg_daily_clicks: 1 },
        { provider: 'X', event_type: 'provider_click', total_clicks: 4, avg_daily_clicks: 1 },
      ],
      1,
    )
    expect(result).toEqual([
      { provider: 'X', total: 9, byEventType: { click: 5, provider_click: 4 } },
    ])
  })
})

describe('buildProviderTrend', () => {
  it('merges duplicates and zero-fills the window ending at the dataset last date', () => {
    const points = buildProviderTrend(
      [
        { date: '20261212', provider: 'Other', clicks: 1 },
        { date: '20261210', provider: 'X', clicks: 2 },
        { date: '20261210', provider: 'X', clicks: 3 },
      ],
      'X',
      4,
    )
    expect(points.map((p) => [p.date, p.value])).toEqual([
      ['2026-12-09', 0],
      ['2026-12-10', 5],
      ['2026-12-11', 0],
      ['2026-12-12', 0],
    ])
  })

  it('returns no points without data', () => {
    expect(buildProviderTrend([], 'X')).toEqual([])
  })
})
