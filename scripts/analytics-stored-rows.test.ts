import { describe, expect, it } from 'vitest'
import { dedupeOutboundClicks, totalClicks } from './analytics-clicks'
import {
  buildEventTypeStatsRows,
  collapseNotSetVariants,
  normalizeDimension,
  toEventRows,
  type StoredEventRow,
} from './analytics-stored-rows'

const NACION = 'https://www.bna.com.ar/Personas?utm_source=comparatasas&utm_medium=cuentas'

function stored(overrides: Partial<StoredEventRow>): StoredEventRow {
  return {
    date: '20261113',
    eventName: 'click',
    providerUrl: NACION,
    section: '',
    contentType: '',
    pagePath: '',
    contentDetail: '',
    eventCount: 12,
    ...overrides,
  }
}

/**
 * Regression: GA reported the same automatic clicks of 2026-11-13 as ('', '') while the day was
 * fresh and as ('(not set)', '(not set)') once processed. Both rows stayed in the table and
 * the published total doubled (Banco Nación 24 instead of 12).
 */
describe('fresh vs processed rows of the same day', () => {
  const freshAndProcessed = [
    stored({ eventCount: 9 }), // synced the same day: partial count, empty dimensions
    stored({ section: '(not set)', contentType: '(not set)', eventCount: 12 }),
    stored({ eventName: 'sponsor_click', eventCount: 2 }),
    stored({
      eventName: 'sponsor_click',
      section: '(not set)',
      contentType: '(not set)',
      eventCount: 2,
    }),
  ]

  it('are counted once, with the processed (larger) count', () => {
    const rows = collapseNotSetVariants(freshAndProcessed)
    expect(rows).toHaveLength(2)
    expect(rows.find((row) => row.eventName === 'click')).toMatchObject({
      section: '',
      contentType: '',
      eventCount: 12,
    })
    expect(totalClicks(dedupeOutboundClicks(toEventRows(rows)))).toBe(12)
  })

  it('would double without the collapse (documents the original bug)', () => {
    expect(totalClicks(dedupeOutboundClicks(toEventRows(freshAndProcessed)))).toBe(21)
  })

  it('keeps rows that really differ', () => {
    const rows = collapseNotSetVariants([
      stored({}),
      stored({ pagePath: '/plazos-fijos', eventCount: 3 }),
      stored({ eventName: 'provider_click', contentType: 'Plazo Fijo', eventCount: 4 }),
    ])
    expect(rows.map((row) => row.eventCount)).toEqual([12, 3, 4])
  })
})

describe('normalizeDimension', () => {
  it('maps (not set) and null to an empty string', () => {
    expect(normalizeDimension('(not set)')).toBe('')
    expect(normalizeDimension(null)).toBe('')
    expect(normalizeDimension('funds-list')).toBe('funds-list')
  })
})

describe('toEventRows', () => {
  it('keeps the section only for generic content types', () => {
    const [generic, specific] = toEventRows([
      stored({ eventName: 'provider_click', contentType: 'link', section: 'fal' }),
      stored({ eventName: 'provider_click', contentType: 'Remesas', section: 'remesas' }),
    ])
    expect(generic!.section).toBe('fal')
    expect(specific!.section).toBe('')
  })
})

describe('buildEventTypeStatsRows', () => {
  it('totals by event type and category presence on collapsed rows', () => {
    const rows = buildEventTypeStatsRows(
      collapseNotSetVariants([
        stored({}),
        stored({ section: '(not set)', contentType: '(not set)' }),
        stored({ date: '20261114', providerUrl: 'https://reba.com.ar', eventCount: 3 }),
        stored({ eventName: 'provider_click', contentType: 'Plazo Fijo', eventCount: 4 }),
        stored({ eventName: 'sponsor_click', contentType: 'Plazo Fijo', eventCount: 1 }),
      ]),
    )
    expect(rows.map((row) => row.event_name)).not.toContain('sponsor_click')
    expect(rows).toEqual([
      {
        event_name: 'click',
        has_category: 'sin_categoria',
        total_clicks: 15,
        unique_providers: 2,
        days_tracked: 2,
      },
      {
        event_name: 'provider_click',
        has_category: 'con_categoria',
        total_clicks: 5,
        unique_providers: 1,
        days_tracked: 1,
      },
    ])
  })
})
