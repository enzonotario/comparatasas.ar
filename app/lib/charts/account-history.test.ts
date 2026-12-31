import { describe, expect, it } from 'vitest'
import type { AccountHistoryItem } from '../../composables/useAccountHistory'
import {
  accountHistoryAt,
  buildAccountHistoryPanels,
  daysBetween,
  drawableLimit,
  limitOverlapRanks,
  paddedDomain,
  prepareAccountHistory,
  tnaPercent,
  toStepPoints,
} from './account-history'

function item(fecha: string, tna: number, tope: number | null = null): AccountHistoryItem {
  return { fecha, tna, tope, tea: tna, condiciones: null, condicionesCorto: null }
}

function series(slug: string, history: AccountHistoryItem[]) {
  return { slug, name: slug, history }
}

const utc = (day: string) => new Date(`${day}T00:00:00Z`)

describe('prepareAccountHistory', () => {
  it('keeps the last record of each day, sorted', () => {
    const result = prepareAccountHistory(
      [item('2026-02-01', 0.3), item('2026-01-01', 0.1), item('2026-01-01', 0.2)],
      '2026-02-01',
    )
    expect(result.map((row) => [row.fecha, row.tna])).toEqual([
      ['2026-01-01', 0.2],
      ['2026-02-01', 0.3],
    ])
  })

  it('carries the last value to today', () => {
    const result = prepareAccountHistory([item('2026-01-01', 0.2, 500)], '2026-03-01')
    expect(result).toHaveLength(2)
    expect(result[1]).toMatchObject({ fecha: '2026-03-01', tna: 0.2, tope: 500 })
  })

  it('has nothing to carry without records', () => {
    expect(prepareAccountHistory([], '2026-03-01')).toEqual([])
  })
})

describe('accountHistoryAt', () => {
  const history = [item('2026-01-10', 0.1), item('2026-02-10', 0.2)]

  it('returns the record in force, not the nearest one', () => {
    expect(accountHistoryAt(history, utc('2026-02-09'))?.tna).toBe(0.1)
    expect(accountHistoryAt(history, utc('2026-02-10'))?.tna).toBe(0.2)
    expect(accountHistoryAt(history, utc('2026-05-01'))?.tna).toBe(0.2)
  })

  it('returns nothing before the product started', () => {
    expect(accountHistoryAt(history, utc('2026-01-09'))).toBeUndefined()
  })
})

describe('toStepPoints', () => {
  it('leaves a gap for unknown limits instead of dropping to zero', () => {
    const points = toStepPoints(
      [
        item('2026-01-01', 0.1, 0),
        item('2026-01-05', 0.1, 1000),
        item('2026-01-10', 0.1, 0),
        item('2026-01-15', 0.1, null),
        item('2026-01-20', 0.1, 2000),
      ],
      drawableLimit,
    )
    expect(points.map((point) => [point.date.getUTCDate(), point.value])).toEqual([
      [1, null],
      [5, 1000],
      [10, 1000],
      [10, null],
      [15, null],
      [20, 2000],
    ])
  })

  it('keeps a zero TNA', () => {
    expect(toStepPoints([item('2026-01-01', 0)], tnaPercent)[0]?.value).toBe(0)
  })
})

describe('daysBetween', () => {
  it('includes both ends', () => {
    expect(daysBetween(utc('2026-02-27'), utc('2026-03-02'))).toHaveLength(4)
    expect(daysBetween(utc('2026-02-27'), utc('2026-02-27'))).toHaveLength(1)
  })
})

describe('limitOverlapRanks', () => {
  it('ranks series that share a limit with earlier ones', () => {
    expect(
      limitOverlapRanks([
        series('a', [item('2026-01-01', 0.1, 1000)]),
        series('b', [item('2026-02-01', 0.2, 1000)]),
        series('c', [item('2026-01-01', 0.3, 5000)]),
        series('d', [item('2026-03-01', 0.3, 1000)]),
      ]),
    ).toEqual([0, 1, 0, 2])
  })

  it('ignores unknown limits and levels that never coincide in time', () => {
    expect(
      limitOverlapRanks([
        series('a', [item('2026-01-01', 0.1, 1000), item('2026-02-01', 0.1, 0)]),
        series('b', [item('2026-02-01', 0.1, 0), item('2026-03-01', 0.1, 1000)]),
      ]),
    ).toEqual([0, 0])
  })
})

describe('buildAccountHistoryPanels', () => {
  it('stacks both metrics without overlapping and keeps real tick values', () => {
    const { tna, limit } = buildAccountHistoryPanels([
      series('a', [item('2026-01-01', 0.2, 1_000_000), item('2026-02-01', 0.3, 1_500_000)]),
    ])
    expect(limit).not.toBeNull()
    expect(limit!.titleY).toBeLessThan(tna.band[0])
    expect(limit!.toPosition(0)).toBe(limit!.band[0])
    expect(limit!.toPosition(1_500_000)).toBeLessThanOrEqual(limit!.band[1])
    expect(limit!.ticks.map((tick) => tick.value)).toContain(1_000_000)
    for (const panel of [tna, limit!]) {
      for (const tick of panel.ticks) {
        expect(tick.position).toBeCloseTo(panel.toPosition(tick.value))
        expect(tick.position).toBeGreaterThanOrEqual(panel.band[0])
        expect(tick.position).toBeLessThanOrEqual(panel.band[1])
      }
    }
  })

  it('omits the limit panel without positive limits', () => {
    const { tna, limit } = buildAccountHistoryPanels([
      series('a', [item('2026-01-01', 0.2, 0), item('2026-02-01', 0.3, null)]),
    ])
    expect(limit).toBeNull()
    expect(tna.band[0]).toBe(0)
  })
})

describe('paddedDomain', () => {
  it('pads flat and varied values without going below zero', () => {
    expect(paddedDomain([20])).toEqual([18, 22])
    expect(paddedDomain([0, 10])).toEqual([0, 11])
    expect(paddedDomain([])).toEqual([0, 1])
  })
})
