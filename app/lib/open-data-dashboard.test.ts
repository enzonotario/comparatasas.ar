import { describe, expect, it } from 'vitest'
import { activeNavId, OPEN_DATA_NAV, OPEN_DATA_NAV_IDS } from './open-data-dashboard'

describe('OPEN_DATA_NAV', () => {
  it('has unique anchor ids, starting with the overview', () => {
    expect(new Set(OPEN_DATA_NAV_IDS).size).toBe(OPEN_DATA_NAV_IDS.length)
    expect(OPEN_DATA_NAV_IDS[0]).toBe('resumen')
    expect(OPEN_DATA_NAV.map((group) => group.label)).toEqual([
      undefined,
      'Visitas',
      'Clics salientes',
      'Datos',
    ])
  })
})

describe('activeNavId', () => {
  const tops = [
    { id: 'resumen', top: -500 },
    { id: 'visitas-por-dia', top: 80 },
    { id: 'visitas-por-mes', top: 600 },
  ]

  it('picks the last section above the reading line', () => {
    expect(activeNavId(tops, 140)).toBe('visitas-por-dia')
    expect(activeNavId(tops, 40)).toBe('resumen')
  })

  it('defaults to the first section', () => {
    expect(activeNavId([{ id: 'resumen', top: 300 }], 140)).toBe('resumen')
    expect(activeNavId([], 140)).toBeUndefined()
  })

  it('picks the last section once the scroll reaches the end', () => {
    expect(activeNavId(tops, 140, true)).toBe('visitas-por-mes')
    expect(activeNavId([], 140, true)).toBeUndefined()
  })
})
