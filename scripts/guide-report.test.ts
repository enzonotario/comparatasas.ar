import { afterEach, describe, expect, it, vi } from 'vitest'
import { isGuideUsageFile } from '../app/lib/open-data-guide'
import {
  buildGuideRoutes,
  buildGuideTotals,
  fetchGuideUsage,
  GUIDE_REPORT_EVENTS,
  GUIDE_ROUTE_DIMENSION,
  guideRate,
  knownGuideRoutes,
} from './guide-report'
import type { ReportClient } from './sync-traffic'
import { trafficWindows, windowedPayload } from './traffic-report'

const PROPERTY = 'properties/123'
const WINDOW = trafficWindows(new Date('2026-12-12T00:00:00Z'))[1]!
const KNOWN = new Set(['/plazos-fijos', '/fondos', '/entidades/[slug]'])

const values = (list: Array<string | number>) => list.map((value) => ({ value: String(value) }))
const row = (dimensions: string[], count: number, users: number) => ({
  dimensionValues: values(dimensions),
  metricValues: values([count, users]),
})

const TOTAL_ROWS = [
  row(['guide_view'], 900, 500),
  row(['guide_open'], 120, 100),
  row(['guide_replay'], 30, 20),
  row(['guide_complete'], 60, 50),
]

function mockClient(routes: () => Promise<unknown>) {
  const runReport = vi.fn((request: Parameters<ReportClient['runReport']>[0]) =>
    request?.dimensions?.length === 2 ? routes() : Promise.resolve([{ rows: TOTAL_ROWS }]),
  )
  return { runReport }
}

afterEach(() => vi.restoreAllMocks())

describe('buildGuideTotals', () => {
  it('derives totals and rates from the guide events', () => {
    expect(
      buildGuideTotals([
        { event: 'guide_view', count: 900, users: 500 },
        { event: 'guide_open', count: 120, users: 100 },
        { event: 'guide_replay', count: 30, users: 20 },
        { event: 'guide_complete', count: 60, users: 50 },
      ]),
    ).toEqual({
      viewers: 500,
      openers: 100,
      open_rate: 0.2,
      opens: 120,
      runs: 150,
      completions: 60,
      completion_rate: 0.4,
    })
  })

  it('returns zeros without data and caps rates at 1', () => {
    expect(buildGuideTotals([])).toEqual({
      viewers: 0,
      openers: 0,
      open_rate: 0,
      opens: 0,
      runs: 0,
      completions: 0,
      completion_rate: 0,
    })
    const totals = buildGuideTotals([
      { event: 'guide_open', count: 2, users: 2 },
      { event: 'guide_complete', count: 3, users: 2 },
    ])
    expect(totals.open_rate).toBe(0)
    expect(totals.completion_rate).toBe(1)
    expect(guideRate(5, 0)).toBe(0)
  })
})

describe('buildGuideRoutes', () => {
  it('keeps known routes sorted by opens', () => {
    const open = (route: string, count: number, users: number) => ({
      event: 'guide_open',
      route,
      count,
      users,
    })
    expect(
      buildGuideRoutes(
        [
          open('/fondos', 10, 8),
          open('(not set)', 50, 40),
          open('unknown', 40, 30),
          open('', 30, 20),
          open('/entidades/some-bank', 20, 10),
          open('/entidades/[slug]', 25, 20),
          { event: 'guide_view', route: '/plazos-fijos', count: 99, users: 90 },
        ],
        KNOWN,
      ),
    ).toEqual([
      { route: '/entidades/[slug]', opens: 25, openers: 20 },
      { route: '/fondos', opens: 10, openers: 8 },
    ])
  })

  it('reads the known routes from the guide files', () => {
    const routes = knownGuideRoutes()
    expect(routes.has('/plazos-fijos')).toBe(true)
    expect(routes.has('/entidades/[slug]')).toBe(true)
    expect(routes.has('unknown')).toBe(false)
  })
})

describe('fetchGuideUsage', () => {
  it('queries totals and routes through the hostname filter', async () => {
    const client = mockClient(async () => [{ rows: [row(['guide_open', '/fondos'], 12, 10)] }])
    const usage = await fetchGuideUsage(client, PROPERTY, WINDOW, KNOWN)
    expect(usage.opens).toBe(120)
    expect(usage.routes).toEqual([{ route: '/fondos', opens: 12, openers: 10 }])

    const [totals, routes] = client.runReport.mock.calls.map(([request]) => request!)
    expect(totals!.dateRanges).toEqual([{ startDate: WINDOW.startDate, endDate: WINDOW.endDate }])
    expect(totals!.dimensions).toEqual([{ name: 'eventName' }])
    expect(totals!.metrics).toEqual([{ name: 'eventCount' }, { name: 'activeUsers' }])
    expect(totals!.dimensionFilter?.andGroup?.expressions).toEqual([
      expect.objectContaining({ filter: expect.objectContaining({ fieldName: 'hostName' }) }),
      {
        filter: {
          fieldName: 'eventName',
          inListFilter: { values: [...GUIDE_REPORT_EVENTS] },
        },
      },
    ])
    expect(routes!.dimensions).toEqual([{ name: 'eventName' }, { name: GUIDE_ROUTE_DIMENSION }])
    expect(routes!.dimensionFilter?.andGroup?.expressions?.[0]).toEqual(
      expect.objectContaining({ filter: expect.objectContaining({ fieldName: 'hostName' }) }),
    )

    const file = windowedPayload([{ window: WINDOW, payload: usage }])
    expect(isGuideUsageFile(file)).toBe(true)
  })

  it('keeps the totals when the route request is rejected', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const client = mockClient(async () => {
      throw new Error('Field customEvent:guide_route is not a valid dimension')
    })
    const usage = await fetchGuideUsage(client, PROPERTY, WINDOW, KNOWN)
    expect(usage.openers).toBe(100)
    expect(usage.routes).toEqual([])
  })

  it('publishes an empty ranking when the route request has no rows', async () => {
    const usage = await fetchGuideUsage(
      mockClient(async () => [{}]),
      PROPERTY,
      WINDOW,
      KNOWN,
    )
    expect(usage.routes).toEqual([])
  })

  it('fails when the totals request fails', async () => {
    const client = { runReport: vi.fn().mockRejectedValue(new Error('quota')) }
    await expect(fetchGuideUsage(client, PROPERTY, WINDOW, KNOWN)).rejects.toThrow('quota')
  })
})
