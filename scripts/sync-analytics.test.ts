import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest'

beforeAll(() => {
  process.env.GA_PROPERTY_ID = '123456789'
})

const {
  getDateRange,
  fetchAnalyticsData,
  saveEvents,
  saveEventsV2,
  saveAllEvents,
  aggregateToV1,
  initializeDatabase,
  isInvalidArgument,
} = await import('./sync-analytics')

describe('getDateRange', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2024-01-15'))
  })

  it('returns correct date range for 7 days back', () => {
    const { startDate, endDate } = getDateRange(7)
    expect(startDate).toBe('2024-01-08')
    expect(endDate).toBe('2024-01-15')
  })

  it('returns correct date range for 1 day back', () => {
    const { startDate, endDate } = getDateRange(1)
    expect(startDate).toBe('2024-01-14')
    expect(endDate).toBe('2024-01-15')
  })

  it('returns correct date range for 30 days back', () => {
    const { startDate, endDate } = getDateRange(30)
    expect(startDate).toBe('2023-12-16')
    expect(endDate).toBe('2024-01-15')
  })
})

describe('fetchAnalyticsData', () => {
  it('parses GA4 response correctly', async () => {
    const mockClient = {
      runReport: vi.fn().mockResolvedValue([
        {
          rows: [
            {
              dimensionValues: [
                { value: '20240115' },
                { value: 'provider_click' },
                { value: 'https://uala.com.ar' },
                { value: 'true' },
              ],
              metricValues: [{ value: '42' }],
            },
            {
              dimensionValues: [
                { value: '20240115' },
                { value: 'sponsor_click' },
                { value: 'https://dolarapp.com' },
                { value: 'true' },
              ],
              metricValues: [{ value: '15' }],
            },
          ],
        },
      ]),
    }

    const events = await fetchAnalyticsData(mockClient as any, '2024-01-08', '2024-01-15')

    expect(events).toHaveLength(2)
    expect(events[0]).toEqual({
      date: '20240115',
      eventName: 'provider_click',
      providerName: 'https://uala.com.ar',
      section: 'true',
      contentType: '',
      pagePath: '',
      contentDetail: '',
      eventCount: 42,
    })
    expect(events[1]).toEqual({
      date: '20240115',
      eventName: 'sponsor_click',
      providerName: 'https://dolarapp.com',
      section: 'true',
      contentType: '',
      pagePath: '',
      contentDetail: '',
      eventCount: 15,
    })
  })

  it('handles empty response', async () => {
    const mockClient = {
      runReport: vi.fn().mockResolvedValue([{ rows: null }]),
    }

    const events = await fetchAnalyticsData(mockClient as any, '2024-01-08', '2024-01-15')

    expect(events).toHaveLength(0)
  })

  it('handles missing dimension values', async () => {
    const mockClient = {
      runReport: vi.fn().mockResolvedValue([
        {
          rows: [
            {
              dimensionValues: [{ value: '20240115' }],
              metricValues: [{ value: '10' }],
            },
          ],
        },
      ]),
    }

    const events = await fetchAnalyticsData(mockClient as any, '2024-01-08', '2024-01-15')

    expect(events).toHaveLength(1)
    expect(events[0]).toEqual({
      date: '20240115',
      eventName: '',
      providerName: '',
      section: '',
      contentType: '',
      pagePath: '',
      contentDetail: '',
      eventCount: 10,
    })
  })

  it('reads the page and the content detail', async () => {
    const mockClient = {
      runReport: vi.fn().mockResolvedValue([
        {
          rows: [
            {
              dimensionValues: [
                '20240115',
                'provider_click',
                'https://lemon.me',
                'criptomonedas',
                'Criptomonedas',
                '/criptomonedas',
                'usdt',
              ].map((value) => ({ value })),
              metricValues: [{ value: '3' }],
            },
          ],
        },
      ]),
    }

    const [event] = await fetchAnalyticsData(mockClient as any, '2024-01-08', '2024-01-15')

    expect(event).toMatchObject({ pagePath: '/criptomonedas', contentDetail: 'usdt' })
    const request = mockClient.runReport.mock.calls[0]![0]
    expect(request.dimensions.map((d: { name: string }) => d.name)).toEqual([
      'date',
      'eventName',
      'linkUrl',
      'customEvent:section',
      'customEvent:content_type',
      'pagePath',
      'customEvent:content_detail',
    ])
  })

  it('retries without content_detail when GA rejects it (INVALID_ARGUMENT)', async () => {
    const mockClient = {
      runReport: vi
        .fn()
        .mockRejectedValueOnce(Object.assign(new Error(''), { code: 3 }))
        .mockResolvedValue([
          {
            rows: [
              {
                dimensionValues: ['20240115', 'click', 'https://x.com', '', '', '/'].map(
                  (value) => ({ value }),
                ),
                metricValues: [{ value: '2' }],
              },
            ],
          },
        ]),
    }

    const events = await fetchAnalyticsData(mockClient as any, '2024-01-08', '2024-01-15')

    expect(mockClient.runReport).toHaveBeenCalledTimes(2)
    expect(mockClient.runReport.mock.calls[1]![0].dimensions).toHaveLength(6)
    expect(events[0]).toMatchObject({ pagePath: '/', contentDetail: '' })
  })

  it('stores (not set) as an empty string, so fresh and processed days share one key', async () => {
    const row = (section: string, contentType: string) => ({
      dimensionValues: [
        '20261113',
        'click',
        'https://bna.com.ar',
        section,
        contentType,
        '/',
        '',
      ].map((value) => ({ value })),
      metricValues: [{ value: '12' }],
    })
    const mockClient = {
      runReport: vi
        .fn()
        .mockResolvedValueOnce([{ rows: [row('', '')] }])
        .mockResolvedValueOnce([{ rows: [row('(not set)', '(not set)')] }]),
    }
    const fresh = await fetchAnalyticsData(mockClient as any, '2026-11-13', '2026-11-13')
    const processed = await fetchAnalyticsData(mockClient as any, '2026-11-13', '2026-11-13')
    expect(processed).toEqual(fresh)
    expect(processed[0]).toMatchObject({ section: '', contentType: '' })
  })

  it('rethrows other errors', async () => {
    const mockClient = {
      runReport: vi.fn().mockRejectedValue(Object.assign(new Error('quota'), { code: 8 })),
    }
    await expect(fetchAnalyticsData(mockClient as any, '2024-01-08', '2024-01-15')).rejects.toThrow(
      'quota',
    )
    expect(mockClient.runReport).toHaveBeenCalledTimes(1)
  })

  it('pages through large reports', async () => {
    const row = { dimensionValues: [{ value: '20240115' }], metricValues: [{ value: '1' }] }
    const mockClient = {
      runReport: vi
        .fn()
        .mockResolvedValueOnce([
          { rows: Array.from({ length: 100000 }, () => row), rowCount: 100001 },
        ])
        .mockResolvedValueOnce([{ rows: [row], rowCount: 100001 }]),
    }

    const events = await fetchAnalyticsData(mockClient as any, '2024-01-01', '2024-03-01')

    expect(events).toHaveLength(100001)
    expect(mockClient.runReport.mock.calls[1]![0].offset).toBe(100000)
  })

  it('calls runReport with correct parameters', async () => {
    const mockClient = {
      runReport: vi.fn().mockResolvedValue([{ rows: [] }]),
    }

    await fetchAnalyticsData(mockClient as any, '2024-01-01', '2024-01-07')

    expect(mockClient.runReport).toHaveBeenCalledWith(
      expect.objectContaining({
        property: 'properties/123456789',
        dateRanges: [{ startDate: '2024-01-01', endDate: '2024-01-07' }],
      }),
    )
    const filter = mockClient.runReport.mock.calls[0]![0].dimensionFilter
    expect(filter.andGroup.expressions[0].filter.fieldName).toBe('hostName')
    expect(filter.andGroup.expressions[1].orGroup.expressions).toHaveLength(3)
  })
})

describe('initializeDatabase', () => {
  it('creates table and indexes', async () => {
    const mockDb = {
      execute: vi.fn().mockResolvedValue({}),
    }

    await initializeDatabase(mockDb as any)

    expect(mockDb.execute).toHaveBeenCalledTimes(5)
    expect(mockDb.execute).toHaveBeenCalledWith(
      expect.stringContaining('CREATE TABLE IF NOT EXISTS analytics_events'),
    )
    expect(mockDb.execute).toHaveBeenCalledWith(
      expect.stringContaining('CREATE INDEX IF NOT EXISTS idx_events_date'),
    )
    expect(mockDb.execute).toHaveBeenCalledWith(
      expect.stringContaining('CREATE INDEX IF NOT EXISTS idx_events_provider'),
    )
  })

  it('creates the v2 table with page and detail in the unique key, without touching v1', async () => {
    const mockDb = { execute: vi.fn().mockResolvedValue({}) }

    await initializeDatabase(mockDb as any)

    const sql = mockDb.execute.mock.calls.map((call) => String(call[0])).join('\n')
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS analytics_events_v2')
    expect(sql).toContain(
      'UNIQUE(date, event_name, provider_name, section, content_type, page_path, content_detail)',
    )
    expect(sql).not.toMatch(/ALTER TABLE|DROP TABLE/)
  })
})

describe('saveEvents', () => {
  it('inserts events with upsert', async () => {
    const mockDb = {
      execute: vi.fn().mockResolvedValue({}),
    }

    const events = [
      {
        date: '20240115',
        eventName: 'provider_click',
        providerName: 'https://uala.com.ar',
        section: 'true',
        contentType: '',
        eventCount: 10,
      },
    ]

    await saveEvents(mockDb as any, events)

    expect(mockDb.execute).toHaveBeenCalledWith({
      sql: expect.stringContaining('INSERT INTO analytics_events'),
      args: ['20240115', 'provider_click', 'https://uala.com.ar', 'true', '', 10],
    })
  })

  it('handles multiple events', async () => {
    const mockDb = {
      execute: vi.fn().mockResolvedValue({}),
    }

    const events = [
      {
        date: '20240115',
        eventName: 'provider_click',
        providerName: 'https://uala.com.ar',
        section: 'true',
        contentType: '',
        eventCount: 10,
      },
      {
        date: '20240115',
        eventName: 'sponsor_click',
        providerName: 'https://dolarapp.com',
        section: 'true',
        contentType: '',
        eventCount: 5,
      },
    ]

    await saveEvents(mockDb as any, events)

    expect(mockDb.execute).toHaveBeenCalledTimes(2)
  })

  it('handles empty events array', async () => {
    const mockDb = {
      execute: vi.fn().mockResolvedValue({}),
    }

    await saveEvents(mockDb as any, [])

    expect(mockDb.execute).not.toHaveBeenCalled()
  })
})

const v2Event = (overrides: Partial<Record<string, unknown>> = {}) => ({
  date: '20240115',
  eventName: 'click',
  providerName: 'https://uala.com.ar',
  section: '',
  contentType: '',
  pagePath: '/',
  contentDetail: '',
  eventCount: 2,
  ...overrides,
})

describe('aggregateToV1', () => {
  it('sums rows that differ only by page or detail', () => {
    const rows = aggregateToV1([
      v2Event(),
      v2Event({ pagePath: '/cuentas-billeteras', eventCount: 3 }),
      v2Event({ eventName: 'provider_click', eventCount: 1 }),
    ] as any)
    expect(rows).toEqual([
      {
        date: '20240115',
        eventName: 'click',
        providerName: 'https://uala.com.ar',
        section: '',
        contentType: '',
        eventCount: 5,
      },
      {
        date: '20240115',
        eventName: 'provider_click',
        providerName: 'https://uala.com.ar',
        section: '',
        contentType: '',
        eventCount: 1,
      },
    ])
  })
})

describe('saveEventsV2 / saveAllEvents', () => {
  it('upserts v2 rows in batches and v1 rows aggregated', async () => {
    const mockDb = {
      execute: vi.fn().mockResolvedValue({}),
      batch: vi.fn().mockResolvedValue([]),
    }

    await saveAllEvents(mockDb as any, [v2Event(), v2Event({ pagePath: '/usd' })] as any)

    expect(mockDb.batch).toHaveBeenCalledTimes(1)
    const [statements, mode] = mockDb.batch.mock.calls[0]!
    expect(mode).toBe('write')
    expect(statements).toHaveLength(2)
    expect(statements[0].sql).toContain('INSERT INTO analytics_events_v2')
    expect(statements[1].args).toEqual([
      '20240115',
      'click',
      'https://uala.com.ar',
      '',
      '',
      '/usd',
      '',
      2,
    ])
    expect(mockDb.execute).toHaveBeenCalledTimes(1)
    expect(mockDb.execute.mock.calls[0]![0].args.at(-1)).toBe(4)
  })

  it('does nothing without events', async () => {
    const mockDb = { batch: vi.fn() }
    await saveEventsV2(mockDb as any, [])
    expect(mockDb.batch).not.toHaveBeenCalled()
  })
})

describe('isInvalidArgument', () => {
  it('detects gRPC code 3 with or without message', () => {
    expect(isInvalidArgument({ code: 3, message: '' })).toBe(true)
    expect(isInvalidArgument(new Error('3 INVALID_ARGUMENT: Field is not valid'))).toBe(true)
    expect(isInvalidArgument({ code: 8 })).toBe(false)
    expect(isInvalidArgument(undefined)).toBe(false)
  })
})
