import { describe, expect, it, vi } from 'vitest'
import {
  ARGENTINA_FILTER,
  buildHours,
  buildLandingPages,
  buildSections,
  buildTopPages,
  fetchBreakdown,
  fetchTrafficWindows,
  GA4_EARLIEST_DATE,
  normalizeLandingPath,
  toDailyJson,
  previousTrafficWindows,
  trafficWindows,
  windowedPayload,
  mergeBreakdownRows,
} from './traffic-report'

const PROPERTY = 'properties/123'

function values(list: Array<string | number>) {
  return list.map((value) => ({ value: String(value) }))
}

describe('trafficWindows', () => {
  it('ends yesterday and spans exactly N days', () => {
    const windows = trafficWindows(new Date('2026-12-12T15:00:00Z'), '2026-01-29')
    expect(windows.map((w) => [w.key, w.startDate, w.endDate])).toEqual([
      ['7d', '2026-12-05', '2026-12-11'],
      ['30d', '2026-11-12', '2026-12-11'],
      ['90d', '2026-09-13', '2026-12-11'],
      ['all', '2026-01-29', '2026-12-11'],
    ])
  })

  it('falls back to the earliest GA4 date for all-time', () => {
    expect(trafficWindows(new Date('2026-12-12T00:00:00Z')).at(-1)!.startDate).toBe(
      GA4_EARLIEST_DATE,
    )
  })
})

describe('previousTrafficWindows', () => {
  const windows = trafficWindows(new Date('2026-12-12T15:00:00Z'), '2026-08-01')

  it('returns the period right before each day window, with the same length', () => {
    expect(
      previousTrafficWindows(windows, '2026-08-01').map((w) => [w.key, w.startDate, w.endDate]),
    ).toEqual([
      ['7d', '2026-11-28', '2026-12-04'],
      ['30d', '2026-10-13', '2026-11-11'],
    ])
  })

  it('skips periods without full history and the all-time window', () => {
    expect(previousTrafficWindows(windows, '2026-06-15').map((w) => w.key)).toEqual([
      '7d',
      '30d',
      '90d',
    ])
    expect(previousTrafficWindows(windows).map((w) => w.key)).toEqual([])
  })
})

describe('fetchTrafficWindows', () => {
  it('requests one named date range per window and keeps GA period uniques', async () => {
    const client = {
      runReport: vi.fn().mockResolvedValue([
        {
          rows: [
            {
              dimensionValues: [{ value: '30d' }],
              metricValues: values([300, 120, 400, 1000, 250, 75.25, 0.625]),
            },
            {
              dimensionValues: [{ value: '7d' }],
              metricValues: values([90, 30, 100, 260, 60, 70, 0.6]),
            },
          ],
        },
      ]),
    }
    const windows = trafficWindows(new Date('2026-12-12T00:00:00Z'), '2026-01-29')
    const summary = await fetchTrafficWindows(client, PROPERTY, windows)

    expect(client.runReport).toHaveBeenCalledTimes(1)
    expect(client.runReport.mock.calls[0]![0].dateRanges).toEqual(
      windows.map((w) => ({ name: w.key, startDate: w.startDate, endDate: w.endDate })),
    )
    const last30 = summary.find((w) => w.key === '30d')!
    // Unique users come straight from GA for the period, not from summing days.
    expect(last30).toMatchObject({
      start_date: '20261112',
      end_date: '20261211',
      active_users: 300,
      sessions: 400,
      page_views: 1000,
      avg_session_duration: 75.3,
      engagement_rate: 0.625,
      pages_per_session: 2.5,
    })
    // Windows without rows are emitted with zeros.
    expect(summary.find((w) => w.key === '90d')).toMatchObject({
      active_users: 0,
      pages_per_session: 0,
    })
  })
})

describe('sections and pages', () => {
  const pages = [
    { path: '/', pageViews: 500, activeUsers: 300 },
    { path: '/cuentas-billeteras', pageViews: 40, activeUsers: 30 },
    { path: '/plazos-fijos', pageViews: 200, activeUsers: 150 },
    { path: '/plazos-fijos/uva-precancelable', pageViews: 100, activeUsers: 80 },
    { path: '/fondos/algun-fondo/historico', pageViews: 50, activeUsers: 40 },
    { path: '/wp-admin/setup.php', pageViews: 10, activeUsers: 9 },
    { path: '/about', pageViews: 5, activeUsers: 5 },
  ]

  it('aggregates page views by section without summing users', () => {
    const sections = buildSections(pages)
    expect(sections.map((s) => [s.section, s.page_views, s.pages])).toEqual([
      ['cuentas-billeteras', 540, 2],
      ['plazos-fijos', 300, 2],
      ['fondos', 50, 1],
      ['otras', 10, 1],
      ['institucional', 5, 1],
    ])
    expect(sections[0]).not.toHaveProperty('active_users')
    expect(sections.reduce((sum, s) => sum + s.share, 0)).toBeCloseTo(1, 3)
  })

  it('lists top pages and leaves out paths outside known sections', () => {
    const top = buildTopPages(pages, 3)
    expect(top.map((p) => p.path)).toEqual([
      '/',
      '/plazos-fijos',
      '/plazos-fijos/uva-precancelable',
    ])
    expect(buildTopPages(pages).some((p) => p.path.startsWith('/wp-admin'))).toBe(false)
  })
})

describe('fetchBreakdown', () => {
  it('maps dimension rows', async () => {
    const client = {
      runReport: vi.fn().mockResolvedValue([
        {
          rows: [{ dimensionValues: [{ value: 'mobile' }], metricValues: values([70, 90, 200]) }],
        },
      ]),
    }
    const window = trafficWindows(new Date('2026-12-12T00:00:00Z'))[1]!
    expect(await fetchBreakdown(client, PROPERTY, 'deviceCategory', window)).toEqual([
      { key: 'mobile', active_users: 70, sessions: 90, page_views: 200 },
    ])
  })
})

describe('fetchBreakdown options', () => {
  it('ANDs an extra filter with the hostname filter and honors the limit', async () => {
    const client = { runReport: vi.fn().mockResolvedValue([{ rows: [] }]) }
    const window = trafficWindows(new Date('2026-12-12T00:00:00Z'))[1]!
    await fetchBreakdown(client, PROPERTY, 'region', window, {
      dimensionFilter: ARGENTINA_FILTER,
      limit: 30,
    })
    const request = client.runReport.mock.calls[0]![0]
    expect(request.limit).toBe(30)
    expect(request.dimensionFilter.andGroup.expressions).toEqual([
      expect.objectContaining({ filter: expect.objectContaining({ fieldName: 'hostName' }) }),
      ARGENTINA_FILTER,
    ])
  })
})

const breakdown = (key: string, sessions: number) => ({
  key,
  active_users: sessions,
  sessions,
  page_views: sessions * 2,
})

describe('normalizeLandingPath', () => {
  it('drops query, hash, case and trailing slashes', () => {
    expect(normalizeLandingPath('/Plazos-Fijos/?utm_source=x')).toBe('/plazos-fijos')
    expect(normalizeLandingPath('/')).toBe('/')
    expect(normalizeLandingPath('/usd//#top')).toBe('/usd')
    expect(normalizeLandingPath('(not set)')).toBe('(not set)')
  })
})

describe('buildLandingPages', () => {
  it('merges variants of the same path, drops unknown paths and keeps the top N', () => {
    const pages = buildLandingPages(
      [
        breakdown('/plazos-fijos', 10),
        breakdown('/plazos-fijos/', 5),
        breakdown('/', 12),
        breakdown('/wp-login.php', 50),
        breakdown('(not set)', 40),
        breakdown('/usd', 1),
      ],
      2,
    )
    expect(pages).toEqual([
      {
        path: '/plazos-fijos',
        section: 'plazos-fijos',
        sessions: 15,
        active_users: 15,
        page_views: 30,
      },
      { path: '/', section: 'cuentas-billeteras', sessions: 12, active_users: 12, page_views: 24 },
    ])
  })
})

describe('buildHours', () => {
  it('returns 24 zero-filled hours', () => {
    const hours = buildHours([breakdown('09', 4), breakdown('23', 1), breakdown('x', 9)])
    expect(hours).toHaveLength(24)
    expect(hours[9]).toEqual({ hour: 9, active_users: 4, sessions: 4, page_views: 8 })
    expect(hours[0]!.sessions).toBe(0)
    expect(hours[23]!.sessions).toBe(1)
  })
})

describe('toDailyJson', () => {
  it('uses snake_case keys like the other endpoints', () => {
    expect(
      toDailyJson([
        {
          date: '20261211',
          activeUsers: 1,
          newUsers: 1,
          sessions: 2,
          pageViews: 3,
          engagedSessions: 1,
          averageSessionDuration: 12.345,
          engagementRate: 0.51234,
        },
      ]),
    ).toEqual([
      {
        date: '20261211',
        active_users: 1,
        new_users: 1,
        sessions: 2,
        page_views: 3,
        engaged_sessions: 1,
        avg_session_duration: 12.3,
        engagement_rate: 0.512,
      },
    ])
  })
})

describe('windowedPayload', () => {
  const windows = trafficWindows(new Date('2026-12-12T12:00:00Z'), '2026-01-01')

  it('keeps the 30-day payload at the top level and every window under `windows`', () => {
    const result = windowedPayload(
      windows.map((window) => ({ window, payload: { rows: [{ key: window.key }] } })),
    )
    expect(result).toMatchObject({
      start_date: '20261112',
      end_date: '20261211',
      rows: [{ key: '30d' }],
    })
    expect(Object.keys(result.windows)).toEqual(['7d', '30d', '90d', 'all'])
    expect(result.windows['7d']).toEqual({
      key: '7d',
      label: windows[0]!.label,
      start_date: '20261205',
      end_date: '20261211',
      rows: [{ key: '7d' }],
    })
    expect(result.windows.all).toMatchObject({ start_date: '20260101', end_date: '20261211' })
  })

  it('falls back to the first window when 30d is missing', () => {
    const result = windowedPayload([{ window: windows[0]!, payload: { pages: [] } }])
    expect(result).toMatchObject({ start_date: '20261205', pages: [] })
  })
})

describe('mergeBreakdownRows', () => {
  it('sums duplicate keys and keeps the order by sessions', () => {
    const rows = mergeBreakdownRows([
      { key: 'returning', active_users: 10, sessions: 100, page_views: 200 },
      { key: '(not set)', active_users: 0, sessions: 25, page_views: 23 },
      { key: 'new', active_users: 18, sessions: 18, page_views: 41 },
      { key: '(not set)', active_users: 0, sessions: 8, page_views: 7 },
    ])
    expect(rows.map((row) => [row.key, row.sessions, row.page_views])).toEqual([
      ['returning', 100, 200],
      ['(not set)', 33, 30],
      ['new', 18, 41],
    ])
  })
})
