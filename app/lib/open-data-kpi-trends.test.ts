import { describe, expect, it } from 'vitest'
import {
  clickSeries,
  clicksPer100Sessions,
  clicksPerSessionsSeries,
  completeMonths,
  deltaLabel,
  kpiTrend,
  percentChange,
  periodDelta,
  TRAFFIC_METRICS,
  trafficSeries,
  ymdDays,
} from './open-data-kpi-trends'
import type { ClicksByWindow, ClickWindow } from './open-data-periods'
import type { TrafficDailyRow, TrafficMonthlyRow } from './open-data-traffic'

const metrics = (sessions: number, page_views = sessions * 2) => ({
  active_users: sessions,
  new_users: 1,
  sessions,
  page_views,
  engaged_sessions: 0,
  avg_session_duration: 60,
  engagement_rate: 0.5,
})

describe('date helpers', () => {
  it('lists every day of an inclusive range, across months', () => {
    expect(ymdDays({ start_date: '20261130', end_date: '20261202' })).toEqual([
      '20261130',
      '20261201',
      '20261202',
    ])
  })

  it('keeps only complete months', () => {
    expect(completeMonths({ start_date: '20261015', end_date: '20261211' })).toEqual([
      '202610',
      '202611',
    ])
    expect(completeMonths({ start_date: '20261101', end_date: '20261231' })).toEqual([
      '202611',
      '202612',
    ])
    expect(completeMonths({ start_date: '20261215', end_date: '20270131' })).toEqual([
      '202612',
      '202701',
    ])
  })
})

describe('percentChange and periodDelta', () => {
  it('returns the relative change', () => {
    expect(percentChange(112, 100)).toBeCloseTo(0.12)
    expect(percentChange(50, 100)).toBeCloseTo(-0.5)
  })

  it('hides the delta without a usable previous value or for "all"', () => {
    expect(percentChange(10, 0)).toBeNull()
    expect(percentChange(10, null)).toBeNull()
    expect(percentChange(undefined, 10)).toBeNull()
    expect(periodDelta('all', 112, 100)).toBeNull()
    expect(periodDelta('30d', 112, 100)).toBeCloseTo(0.12)
  })

  it('computes clicks per 100 sessions', () => {
    expect(clicksPer100Sessions(14, 1000)).toBeCloseTo(1.4)
    expect(clicksPer100Sessions(14, 0)).toBeNull()
  })
})

describe('trafficSeries', () => {
  const daily: TrafficDailyRow[] = [
    { date: '20261209', ...metrics(10) },
    { date: '20261211', ...metrics(30, 45) },
    { date: '20261212', ...metrics(99) },
  ]
  const monthly: TrafficMonthlyRow[] = [
    { year_month: '202610', ...metrics(100) },
    { year_month: '202611', ...metrics(200) },
    { year_month: '202612', ...metrics(5) },
  ]

  it('uses one zero-filled point per day of the window', () => {
    const series = trafficSeries(
      '7d',
      { start_date: '20261209', end_date: '20261211' },
      daily,
      monthly,
      TRAFFIC_METRICS.sessions,
    )
    expect(series.granularity).toBe('day')
    expect(series.points).toEqual([
      { key: '20261209', value: 10 },
      { key: '20261210', value: 0 },
      { key: '20261211', value: 30 },
    ])
  })

  it('derives ratios per point', () => {
    const series = trafficSeries(
      '7d',
      { start_date: '20261211', end_date: '20261211' },
      daily,
      monthly,
      TRAFFIC_METRICS.pagesPerSession,
    )
    expect(series.points[0]?.value).toBeCloseTo(1.5)
  })

  it('uses complete months for "all"', () => {
    const series = trafficSeries(
      'all',
      { start_date: '20261015', end_date: '20261211' },
      daily,
      monthly,
      TRAFFIC_METRICS.sessions,
    )
    expect(series).toEqual({
      granularity: 'month',
      points: [
        { key: '202610', value: 100 },
        { key: '202611', value: 200 },
      ],
    })
  })
})

describe('clickSeries', () => {
  const window = (key: ClickWindow['key'], start_date: string) =>
    ({ key, start_date, end_date: '20261211' }) as ClickWindow
  const data: ClicksByWindow = {
    windows: { '7d': window('7d', '20261209'), all: window('all', '20261015') },
    daily: [
      { date: '20261209', total: 5, sources: {}, categories: {}, providers: 2 },
      { date: '20261211', total: 7, sources: {}, categories: {}, providers: 3 },
    ],
    monthly: [
      { month: '202610', total: 40, sources: {}, categories: {}, providers: 9 },
      { month: '202611', total: 50, sources: {}, categories: {}, providers: 11 },
      { month: '202612', total: 12, sources: {}, categories: {}, providers: 4 },
    ],
    generated_at: '',
  }

  it('zero-fills days without clicks', () => {
    expect(clickSeries('7d', data, (bucket) => bucket.providers)?.points).toEqual([
      { key: '20261209', value: 2 },
      { key: '20261210', value: 0 },
      { key: '20261211', value: 3 },
    ])
  })

  it('uses complete months for "all"', () => {
    expect(clickSeries('all', data, (bucket) => bucket.total)?.points).toEqual([
      { key: '202610', value: 40 },
      { key: '202611', value: 50 },
    ])
  })

  it('is null when the period or the metric is missing', () => {
    expect(clickSeries('30d', data, (bucket) => bucket.total)).toBeNull()
    const old = { ...data, daily: data.daily.map(({ providers: _, ...bucket }) => bucket) }
    expect(clickSeries('7d', old, (bucket) => bucket.providers)).toBeNull()
  })

  it('divides clicks by sessions per point', () => {
    const clicks = clickSeries('7d', data, (bucket) => bucket.total)
    const sessions = {
      granularity: 'day' as const,
      points: [
        { key: '20261209', value: 500 },
        { key: '20261210', value: 0 },
        { key: '20261211', value: 700 },
      ],
    }
    expect(clicksPerSessionsSeries(clicks, sessions)?.points).toEqual([
      { key: '20261209', value: 1 },
      { key: '20261211', value: 1 },
    ])
  })
})

describe('kpiTrend', () => {
  it('names the granularity and formats point tooltips', () => {
    const trend = kpiTrend(
      {
        granularity: 'day',
        points: [
          { key: '20261210', value: 1 },
          { key: '20261211', value: 2 },
        ],
      },
      'Usuarios',
      String,
    )
    expect(trend?.caption).toBe('Usuarios por día')
    expect(trend?.tooltip({ key: '20261211', value: 2 })).toEqual({
      title: '11/12/2026',
      label: 'Usuarios',
      value: '2',
    })
    expect(kpiTrend({ granularity: 'month', points: [] }, 'Usuarios', String)).toBeNull()
  })

  it('formats tooltip values with the KPI formatter and labels months', () => {
    const percent = new Intl.NumberFormat('es-AR', { style: 'percent', maximumFractionDigits: 1 })
    const trend = kpiTrend(
      {
        granularity: 'month',
        points: [
          { key: '202610', value: 0.5 },
          { key: '202611', value: 0.551 },
        ],
      },
      'Interacción',
      (value) => percent.format(value),
    )
    expect(trend?.caption).toBe('Interacción por mes')
    expect(trend?.tooltip({ key: '202611', value: 0.551 })).toEqual({
      title: 'nov 2026',
      label: 'Interacción',
      value: '55,1%',
    })
  })

  it('labels the previous period', () => {
    expect(deltaLabel('30d')).toBe('vs 30 días anteriores')
    expect(deltaLabel('all')).toBe('')
  })
})
