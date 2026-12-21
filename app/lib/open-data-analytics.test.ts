import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  assignSeriesColors,
  buildProviderTrendComparison,
  defaultComparisonProviders,
  PROVIDER_COMPARISON_COLORS,
  buildDailyCategorySeries,
  buildDailyTotalSeries,
  DAILY_TOTAL_SERIES,
  buildProviderTrend,
  buildSectionTotals,
  mergeSectionProviders,
  toDailySectionRows,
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
    const catalog = OPEN_DATA_ENDPOINTS.map((endpoint) => endpoint.file)
    // Every published file is listed…
    for (const file of files) expect(catalog).toContain(file)
    // …and every non-traffic entry exists. Traffic files appear after the
    // first production sync, so they may be missing locally.
    const required = OPEN_DATA_ENDPOINTS.filter(
      (endpoint) => !endpoint.traffic && !endpoint.pendingSync,
    )
    for (const endpoint of required) expect(files).toContain(endpoint.file)
    expect(new Set(catalog).size).toBe(catalog.length)
    expect(openDataEndpointPath('summary.json')).toBe('/api/analytics/summary.json')
  })
})

describe('buildDailyTotalSeries', () => {
  it('sums every click source per day into one sorted series', () => {
    const { points, series } = buildDailyTotalSeries([
      { date: '20261211', event_type: 'sponsor_click', clicks: 2 },
      { date: '20261211', event_type: 'click', clicks: 5 },
      { date: '20261210', event_type: 'provider_click', clicks: 3 },
    ])
    expect(series).toEqual([DAILY_TOTAL_SERIES])
    expect(points).toEqual([
      { date: '2026-12-10', series: DAILY_TOTAL_SERIES, value: 3 },
      { date: '2026-12-11', series: DAILY_TOTAL_SERIES, value: 7 },
    ])
  })

  it('returns no series without rows', () => {
    expect(buildDailyTotalSeries([])).toEqual({ points: [], series: [] })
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

describe('buildProviderTrendComparison', () => {
  const rows = [
    { date: '20261212', provider: 'A', clicks: 2 },
    { date: '20261211', provider: 'B', clicks: 4 },
    { date: '20261211', provider: 'A', clicks: 1 },
    { date: '20261211', provider: 'A', clicks: 1 },
  ]

  it('builds aligned zero-filled series with totals per provider', () => {
    const series = buildProviderTrendComparison(rows, ['A', 'B', 'C'], 3)
    expect(series.map((s) => [s.provider, s.total])).toEqual([
      ['A', 4],
      ['B', 4],
      ['C', 0],
    ])
    for (const item of series) {
      expect(item.points.map((p) => p.date)).toEqual(['2026-12-10', '2026-12-11', '2026-12-12'])
      expect(item.points.every((p) => p.series === item.provider)).toBe(true)
    }
    expect(series[0]!.points.map((p) => p.value)).toEqual([0, 2, 2])
  })

  it('ignores duplicated providers', () => {
    expect(buildProviderTrendComparison(rows, ['A', 'A'], 3)).toHaveLength(1)
  })
})

describe('defaultComparisonProviders', () => {
  it('picks the top providers inside the chart window', () => {
    expect(
      defaultComparisonProviders(
        [
          { date: '20261212', provider: 'A', clicks: 1 },
          { date: '20261211', provider: 'B', clicks: 9 },
          { date: '20261211', provider: 'C', clicks: 5 },
          { date: '20261210', provider: 'C', clicks: 3 },
          { date: '20261210', provider: 'D', clicks: 7 },
          { date: '20260101', provider: 'Old', clicks: 1000 },
        ],
        3,
        3,
      ),
    ).toEqual(['B', 'C', 'D'])
  })

  it('returns no providers without data', () => {
    expect(defaultComparisonProviders([])).toEqual([])
  })
})

describe('assignSeriesColors', () => {
  it('assigns palette colors in order', () => {
    expect(assignSeriesColors(['A', 'B'])).toEqual({
      A: PROVIDER_COMPARISON_COLORS[0],
      B: PROVIDER_COMPARISON_COLORS[1],
    })
  })

  it('keeps colors stable when the selection changes', () => {
    const first = assignSeriesColors(['A', 'B', 'C'])
    const next = assignSeriesColors(['A', 'C', 'D'], first)
    expect(next.A).toBe(first.A)
    expect(next.C).toBe(first.C)
    expect(next.D).toBe(first.B)
  })

  it('never repeats a color within the palette size', () => {
    const colors = Object.values(assignSeriesColors(['A', 'B', 'C', 'D', 'E', 'F']))
    expect(new Set(colors).size).toBe(6)
  })
})

describe('sections', () => {
  const categories = [
    {
      category: 'Cuenta Remunerada',
      total_clicks: 100,
      provider_count: 2,
      top_providers: [
        { provider: 'Ualá', clicks: 60 },
        { provider: 'Naranja X', clicks: 40 },
      ],
    },
    {
      category: 'Billetera',
      total_clicks: 50,
      provider_count: 2,
      top_providers: [
        { provider: 'Ualá', clicks: 30 },
        { provider: 'Mercado Pago', clicks: 20 },
      ],
    },
    {
      category: 'Plazo Fijo',
      total_clicks: 120,
      provider_count: 1,
      top_providers: [{ provider: 'BBVA', clicks: 120 }],
    },
  ]
  const byCategory = {
    'Cuenta Remunerada': [
      { provider: 'Ualá', total_clicks: 60, days_active: 10 },
      { provider: 'Naranja X', total_clicks: 40, days_active: 4 },
    ],
    Billetera: [
      { provider: 'Ualá', total_clicks: 30, days_active: 12 },
      { provider: 'Mercado Pago', total_clicks: 20, days_active: 3 },
    ],
    'Plazo Fijo': [{ provider: 'BBVA', total_clicks: 120, days_active: 9 }],
  }

  it('section totals equal the sum of their categories', () => {
    const sections = buildSectionTotals(categories, byCategory)
    expect(sections.map((s) => [s.label, s.total, s.providerCount])).toEqual([
      ['Cuentas y Billeteras', 150, 3],
      ['Plazos Fijos', 120, 1],
    ])
    for (const section of sections) {
      expect(section.total).toBe(section.categories.reduce((sum, c) => sum + c.total, 0))
    }
    expect(sections.reduce((sum, s) => sum + s.total, 0)).toBe(270)
  })

  it('lists a provider once per section with summed clicks', () => {
    expect(mergeSectionProviders(byCategory, 'cuentas-billeteras')).toEqual([
      { provider: 'Ualá', total_clicks: 90, days_active: 12 },
      { provider: 'Naranja X', total_clicks: 40, days_active: 4 },
      { provider: 'Mercado Pago', total_clicks: 20, days_active: 3 },
    ])
  })

  it('regroups daily category rows by section label', () => {
    expect(
      toDailySectionRows([
        {
          date: '20261201',
          categories: { 'Cuenta Remunerada': 3, Billetera: 2, 'Plazo Fijo': 4 },
          total: 9,
        },
      ]),
    ).toEqual([
      { date: '20261201', categories: { 'Cuentas y Billeteras': 5, 'Plazos Fijos': 4 }, total: 9 },
    ])
  })
})
