import { describe, expect, it, vi } from 'vitest'
import {
  fetchDailyTraffic,
  fetchMonthlyTraffic,
  HOSTNAME_FILTER,
  initializeTrafficTables,
  monthStart,
  parseTrafficMetrics,
  saveDailyTraffic,
  saveMonthlyTraffic,
  syncTraffic,
  withHostFilter,
} from './sync-traffic'

const PROPERTY = 'properties/123'

function metricValues(values: Array<string | number>) {
  return values.map((value) => ({ value: String(value) }))
}

function mockClient(rows: unknown[]) {
  return { runReport: vi.fn().mockResolvedValue([{ rows }]) }
}

describe('parseTrafficMetrics', () => {
  it('parses metrics in request order and tolerates missing values', () => {
    expect(parseTrafficMetrics(metricValues([10, 4, 12, 30, 8, '65.5', '0.66']))).toEqual({
      activeUsers: 10,
      newUsers: 4,
      sessions: 12,
      pageViews: 30,
      engagedSessions: 8,
      averageSessionDuration: 65.5,
      engagementRate: 0.66,
    })
    expect(parseTrafficMetrics(null).activeUsers).toBe(0)
    expect(parseTrafficMetrics([{ value: 'NaN' }]).activeUsers).toBe(0)
  })
})

describe('monthStart', () => {
  it('returns the first day of the month', () => {
    expect(monthStart('2026-12-12')).toBe('2026-12-01')
  })
})

describe('fetchDailyTraffic', () => {
  it('requests the date dimension and returns sorted rows', async () => {
    const client = mockClient([
      {
        dimensionValues: [{ value: '20261211' }],
        metricValues: metricValues([5, 1, 6, 9, 4, 30, 0.5]),
      },
      {
        dimensionValues: [{ value: '20261210' }],
        metricValues: metricValues([3, 1, 3, 4, 2, 20, 0.4]),
      },
      {
        dimensionValues: [{ value: '(other)' }],
        metricValues: metricValues([1, 1, 1, 1, 1, 1, 1]),
      },
    ])
    const rows = await fetchDailyTraffic(client, PROPERTY, '2026-12-10', '2026-12-11')
    expect(rows.map((row) => [row.date, row.activeUsers])).toEqual([
      ['20261210', 3],
      ['20261211', 5],
    ])
    expect(client.runReport).toHaveBeenCalledWith(
      expect.objectContaining({
        property: PROPERTY,
        dateRanges: [{ startDate: '2026-12-10', endDate: '2026-12-11' }],
        dimensions: [{ name: 'date' }],
      }),
    )
  })
})

describe('fetchMonthlyTraffic', () => {
  it('starts the range on the first day of the month so monthly uniques are complete', async () => {
    const client = mockClient([
      {
        dimensionValues: [{ value: '202612' }],
        metricValues: metricValues([50, 10, 60, 90, 40, 30, 0.5]),
      },
    ])
    const rows = await fetchMonthlyTraffic(client, PROPERTY, '2026-11-28', '2026-12-05')
    expect(client.runReport).toHaveBeenCalledWith(
      expect.objectContaining({
        dateRanges: [{ startDate: '2026-11-01', endDate: '2026-12-05' }],
        dimensions: [{ name: 'yearMonth' }],
      }),
    )
    expect(rows).toEqual([
      expect.objectContaining({ yearMonth: '202612', activeUsers: 50, sessions: 60 }),
    ])
  })
})

describe('persistence', () => {
  it('creates both traffic tables', async () => {
    const db = { execute: vi.fn().mockResolvedValue({}) }
    await initializeTrafficTables(db as never)
    expect(db.execute).toHaveBeenCalledWith(
      expect.stringContaining('CREATE TABLE IF NOT EXISTS analytics_traffic_daily'),
    )
    expect(db.execute).toHaveBeenCalledWith(
      expect.stringContaining('CREATE TABLE IF NOT EXISTS analytics_traffic_monthly'),
    )
  })

  it('upserts daily and monthly rows', async () => {
    const db = { execute: vi.fn().mockResolvedValue({}) }
    const metrics = parseTrafficMetrics(metricValues([5, 1, 6, 9, 4, 30, 0.5]))
    await saveDailyTraffic(db as never, [{ date: '20261211', ...metrics }])
    await saveMonthlyTraffic(db as never, [{ yearMonth: '202612', ...metrics }])
    expect(db.execute).toHaveBeenNthCalledWith(1, {
      sql: expect.stringMatching(
        /INSERT INTO analytics_traffic_daily[\s\S]*ON CONFLICT\(date\) DO UPDATE/,
      ),
      args: ['20261211', 5, 1, 6, 9, 4, 30, 0.5],
    })
    expect(db.execute).toHaveBeenNthCalledWith(2, {
      sql: expect.stringMatching(
        /INSERT INTO analytics_traffic_monthly[\s\S]*ON CONFLICT\(year_month\) DO UPDATE/,
      ),
      args: ['202612', 5, 1, 6, 9, 4, 30, 0.5],
    })
  })

  it('syncTraffic issues one daily and one monthly request', async () => {
    const client = mockClient([])
    const db = { execute: vi.fn().mockResolvedValue({}) }
    const result = await syncTraffic(client, db as never, PROPERTY, '2026-12-05', '2026-12-12')
    expect(client.runReport).toHaveBeenCalledTimes(2)
    expect(result).toEqual({ days: 0, months: 0 })
  })
})

describe('withHostFilter', () => {
  it('restricts a request without filter to the production hostnames', () => {
    const request = withHostFilter({ property: PROPERTY })
    expect(request?.dimensionFilter).toEqual({
      filter: {
        fieldName: 'hostName',
        inListFilter: { values: ['comparatasas.ar', 'www.comparatasas.ar'] },
      },
    })
  })

  it('ANDs the hostname filter with an existing filter', () => {
    const existing = { filter: { fieldName: 'eventName', stringFilter: { value: 'click' } } }
    const request = withHostFilter({ property: PROPERTY, dimensionFilter: existing })
    expect(request?.dimensionFilter).toEqual({
      andGroup: { expressions: [HOSTNAME_FILTER, existing] },
    })
  })

  it('is applied to every traffic query', async () => {
    const client = mockClient([])
    await fetchDailyTraffic(client, PROPERTY, '2026-12-01', '2026-12-07')
    expect(client.runReport.mock.calls[0]![0].dimensionFilter).toEqual(HOSTNAME_FILTER)
  })
})
