import { describe, expect, it } from 'vitest'
import {
  clickWindowView,
  openDataPeriodDays,
  parseOpenDataPeriod,
  pickWindow,
  ymdRangeDays,
  type ClickWindow,
  type ClicksByWindow,
} from './open-data-periods'

describe('parseOpenDataPeriod', () => {
  it('accepts known periods and defaults to 30 days', () => {
    expect(parseOpenDataPeriod('7d')).toBe('7d')
    expect(parseOpenDataPeriod(['all'])).toBe('all')
    expect(parseOpenDataPeriod('365d')).toBe('30d')
    expect(parseOpenDataPeriod(undefined)).toBe('30d')
  })

  it('maps periods to days', () => {
    expect(openDataPeriodDays('90d')).toBe(90)
    expect(openDataPeriodDays('all')).toBeNull()
    expect(ymdRangeDays('20261205', '20261211')).toBe(7)
    expect(ymdRangeDays('20260101', '20261231')).toBe(365)
  })
})

describe('pickWindow', () => {
  it('reads the selected window', () => {
    const file = {
      start_date: '20261112',
      end_date: '20261211',
      rows: ['30d'],
      windows: { '7d': { start_date: '20261205', end_date: '20261211', rows: ['7d'] } },
    }
    expect(pickWindow(file, '7d')?.rows).toEqual(['7d'])
    expect(pickWindow(file, '90d')).toBeNull()
  })

  it('falls back to the top-level 30-day payload of files without windows', () => {
    const legacy = { start_date: '20261112', end_date: '20261211', rows: ['30d'] }
    expect(pickWindow(legacy, '30d')).toBe(legacy)
    expect(pickWindow(legacy, '7d')).toBeNull()
    expect(pickWindow(null, '30d')).toBeNull()
  })
})

describe('clickWindowView', () => {
  const window = (key: ClickWindow['key'], start: string): ClickWindow => ({
    key,
    label: key,
    start_date: start,
    end_date: '20261211',
    total_clicks: 0,
    total_events: 0,
    unique_providers: 0,
    days_tracked: 0,
    by_event_type: [],
    clicks_by_category: [],
    top_providers: [],
    top_providers_by_category: {},
    provider_comparison: [],
  })
  const data: ClicksByWindow = {
    windows: { '7d': window('7d', '20261205'), all: window('all', '20261001') },
    daily: [
      { date: '20261120', total: 4, sources: { provider_click: 4 }, categories: { A: 4 } },
      {
        date: '20261210',
        total: 10,
        sources: { provider_click: 6, click: 4 },
        categories: { A: 6, B: 4 },
      },
    ],
    monthly: [{ month: '202612', total: 10, sources: { click: 10 }, categories: { B: 10 } }],
    generated_at: '',
  }

  it('keeps only the days of the window', () => {
    const view = clickWindowView(data, '7d')!
    expect(view.granularity).toBe('day')
    expect(view.dailyTrend).toEqual([
      { date: '20261210', event_type: 'provider_click', clicks: 6 },
      { date: '20261210', event_type: 'click', clicks: 4 },
    ])
    expect(view.dailyTrendByCategory).toEqual([
      { date: '20261210', categories: { A: 6, B: 4 }, total: 10 },
    ])
  })

  it('uses monthly buckets for all time', () => {
    const view = clickWindowView(data, 'all')!
    expect(view.granularity).toBe('month')
    expect(view.dailyTrendByCategory).toEqual([
      { date: '20261201', categories: { B: 10 }, total: 10 },
    ])
  })

  it('returns null for missing data or windows', () => {
    expect(clickWindowView(null, '7d')).toBeNull()
    expect(clickWindowView(data, '90d')).toBeNull()
  })
})
