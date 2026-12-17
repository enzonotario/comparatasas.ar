import { describe, expect, it } from 'vitest'
import type { TasaPlazoFijo } from '../types/investments'
import {
  ARS_OPTIONAL_PLAZO_KEYS,
  ARS_PLAZO_COLUMNS,
  buildPlazoColumns,
  buildTierLabel,
  collapsePlazoFijoChartItems,
  comparePlazoFijoTableRows,
  comparePlazoKeys,
  findMatchingTasa,
  formatMontoCompact,
  getDisplayPlazoKey,
  getMaxTnaForPlazoKey,
  getPlazoColumnLabel,
  getPlazoKey,
  groupRatesByPlazoKey,
  isExcludedPlazoTasa,
  mapPlazoFijoEntityToRows,
  mergeRootTnaFor30d,
  plazoColumnsWithData,
  plazoFijoCompararLabel,
  resolvePlazoFijoRateAtDays,
  resolvePlazoFijoRateForHorizon,
  resolvePlazoFijoRatesByStandardPlazo,
  resolveSavedPlazoFijoOption,
  tasaMatchesDays,
  USD_OPTIONAL_PLAZO_KEYS,
  USD_PLAZO_COLUMNS,
  type PlazoFijoEntitySource,
} from './plazo-fijo-rates'

describe('getPlazoKey', () => {
  it('uses fixed days when min equals max', () => {
    expect(getPlazoKey({ plazoMinDias: 60, plazoMaxDias: 60 })).toBe('60')
  })

  it('uses range when min differs from max', () => {
    expect(getPlazoKey({ plazoMinDias: 30, plazoMaxDias: 44 })).toBe('30-44')
  })

  it('uses open range when max is null', () => {
    expect(getPlazoKey({ plazoMinDias: 180, plazoMaxDias: null })).toBe('180-+')
  })
})

describe('getDisplayPlazoKey', () => {
  it('maps Voii 30–44 días to the 30d column', () => {
    expect(getDisplayPlazoKey({ plazoMinDias: 30, plazoMaxDias: 44 })).toBe('30')
  })

  it('maps Macro 30–35 días to the 30d column', () => {
    expect(getDisplayPlazoKey({ plazoMinDias: 30, plazoMaxDias: 35 })).toBe('30')
  })

  it('maps 60–89 días to the 60d column', () => {
    expect(getDisplayPlazoKey({ plazoMinDias: 60, plazoMaxDias: 89 })).toBe('60')
  })

  it('maps Macro 271–365 días to the 1 año column', () => {
    expect(getDisplayPlazoKey({ plazoMinDias: 271, plazoMaxDias: 365 })).toBe('365')
  })

  it('drops Voii 45–59 días', () => {
    expect(getDisplayPlazoKey({ plazoMinDias: 45, plazoMaxDias: 59 })).toBeNull()
  })

  it('maps 180 días to the 180d column', () => {
    expect(getDisplayPlazoKey({ plazoMinDias: 180, plazoMaxDias: 180 })).toBe('180')
    expect(getDisplayPlazoKey({ plazoMinDias: 180, plazoMaxDias: null })).toBe('180')
  })

  it('maps 120, 150, 180 ampliado, 270 y 360', () => {
    expect(getDisplayPlazoKey({ plazoMinDias: 120, plazoMaxDias: 120 })).toBe('120')
    expect(getDisplayPlazoKey({ plazoMinDias: 120, plazoMaxDias: 179 })).toBe('120')
    expect(getDisplayPlazoKey({ plazoMinDias: 150, plazoMaxDias: 150 })).toBe('150')
    expect(getDisplayPlazoKey({ plazoMinDias: 180, plazoMaxDias: 270 })).toBe('180')
    expect(getDisplayPlazoKey({ plazoMinDias: 180, plazoMaxDias: 364 })).toBe('180')
    expect(getDisplayPlazoKey({ plazoMinDias: 270, plazoMaxDias: 270 })).toBe('270')
    expect(getDisplayPlazoKey({ plazoMinDias: 360, plazoMaxDias: 360 })).toBe('365')
  })

  it('drops tramos that are not a column', () => {
    expect(getDisplayPlazoKey({ plazoMinDias: 36, plazoMaxDias: 44 })).toBeNull()
    expect(getDisplayPlazoKey({ plazoMinDias: 45, plazoMaxDias: 45 })).toBeNull()
    expect(getDisplayPlazoKey({ plazoMinDias: 200, plazoMaxDias: 200 })).toBeNull()
  })
})

describe('isExcludedPlazoTasa', () => {
  it('flags only the 45–59 tramo', () => {
    expect(isExcludedPlazoTasa({ plazoMinDias: 45, plazoMaxDias: 59 })).toBe(true)
    expect(isExcludedPlazoTasa({ plazoMinDias: 60, plazoMaxDias: 89 })).toBe(false)
  })
})

describe('getMaxTnaForPlazoKey', () => {
  it('returns the highest tier for a plazo column', () => {
    expect(
      getMaxTnaForPlazoKey(
        {
          '30': [
            { tna: 22.5, label: 'Hasta $1M' },
            { tna: 23.5, label: 'Desde $1M' },
          ],
        },
        '30',
      ),
    ).toBe(23.5)
  })

  it('uses the highest 30d tier for sorting (Voii)', () => {
    const ratesByPlazo = mergeRootTnaFor30d(
      groupRatesByPlazoKey([
        {
          montoMinimo: null,
          montoMaximo: 999_999,
          plazoMinDias: 30,
          plazoMaxDias: 44,
          tna: 0.225,
        },
        {
          montoMinimo: 1_000_000,
          montoMaximo: null,
          plazoMinDias: 30,
          plazoMaxDias: 44,
          tna: 0.235,
        },
      ]),
      0.225,
    )

    expect(getMaxTnaForPlazoKey(ratesByPlazo, '30')).toBe(23.5)
  })
})

describe('buildTierLabel', () => {
  it('combina etiqueta de canal con rango de monto', () => {
    expect(
      buildTierLabel({
        montoMinimo: null,
        montoMaximo: 10_000_000,
        plazoMinDias: 30,
        plazoMaxDias: 30,
        tna: 0.21,
        etiqueta: 'Electrónico',
      }),
    ).toMatch(/^Electrónico · Hasta/i)
  })

  it('usa solo etiqueta cuando no hay montos', () => {
    expect(
      buildTierLabel({
        montoMinimo: null,
        montoMaximo: null,
        plazoMinDias: 30,
        plazoMaxDias: 30,
        tna: 0.19,
        etiqueta: 'Web',
      }),
    ).toBe('Web')
  })
})

describe('mergeRootTnaFor30d', () => {
  it('adds root TNA when tasas has no 30d entry (Reba)', () => {
    const merged = mergeRootTnaFor30d(
      groupRatesByPlazoKey([
        { montoMinimo: null, montoMaximo: null, plazoMinDias: 60, plazoMaxDias: 60, tna: 0.21 },
        { montoMinimo: null, montoMaximo: null, plazoMinDias: 90, plazoMaxDias: 90, tna: 0.2 },
      ]),
      0.23,
    )

    expect(merged['30']).toEqual([{ tna: 23 }])
    expect(merged['60']).toHaveLength(1)
  })

  it('priorizes root over flat tasas at 30d and keeps amount tiers (Voii)', () => {
    const merged = mergeRootTnaFor30d(
      groupRatesByPlazoKey([
        {
          montoMinimo: null,
          montoMaximo: 999_999,
          plazoMinDias: 30,
          plazoMaxDias: 44,
          tna: 0.225,
        },
        {
          montoMinimo: 1_000_000,
          montoMaximo: null,
          plazoMinDias: 30,
          plazoMaxDias: 44,
          tna: 0.235,
        },
      ]),
      0.225,
    )

    expect(merged['30']).toHaveLength(2)
    expect(merged['30']![0]!.tna).toBe(22.5)
    expect(merged['30']![0]!.label).toMatch(/Hasta.*1.*M/i)
    expect(merged['30']![1]!.tna).toBe(23.5)
    expect(merged['30']![1]!.label).toMatch(/Desde.*1.*M/i)
  })

  it('conserva canal Web sin monto junto al Electrónico root (Masventas)', () => {
    const merged = mergeRootTnaFor30d(
      groupRatesByPlazoKey([
        {
          montoMinimo: null,
          montoMaximo: 10_000_000,
          plazoMinDias: 30,
          plazoMaxDias: 30,
          tna: 0.21,
          etiqueta: 'Electrónico',
        },
        {
          montoMinimo: null,
          montoMaximo: null,
          plazoMinDias: 30,
          plazoMaxDias: 30,
          tna: 0.19,
          etiqueta: 'Web',
        },
      ]),
      0.21,
    )

    expect(merged['30']).toHaveLength(2)
    expect(merged['30']!.map((cell) => cell.tna).sort((a, b) => a - b)).toEqual([19, 21])
    expect(merged['30']!.some((cell) => cell.label === 'Web')).toBe(true)
    expect(merged['30']!.some((cell) => cell.label?.startsWith('Electrónico'))).toBe(true)
  })
})

describe('getPlazoColumnLabel', () => {
  it('formats fixed days', () => {
    expect(getPlazoColumnLabel('90')).toBe('90 días')
  })

  it('formats bounded ranges', () => {
    expect(getPlazoColumnLabel('30-44')).toBe('30–44 días')
  })
})

describe('comparePlazoKeys', () => {
  it('sorts by minimum days then maximum', () => {
    expect(comparePlazoKeys('30', '60')).toBeLessThan(0)
    expect(comparePlazoKeys('60', '30-44')).toBeGreaterThan(0)
  })
})

describe('tasaMatchesDays', () => {
  const tasa = {
    montoMinimo: null,
    montoMaximo: null,
    plazoMinDias: 60,
    plazoMaxDias: 89,
    tna: 0.2,
  }

  it('matches days inside range', () => {
    expect(tasaMatchesDays(tasa, 75)).toBe(true)
  })

  it('rejects days outside range', () => {
    expect(tasaMatchesDays(tasa, 30)).toBe(false)
  })

  it('respects amount bounds', () => {
    const tiered = { ...tasa, montoMinimo: 1_000_000, montoMaximo: null }
    expect(tasaMatchesDays(tiered, 75, 500_000)).toBe(false)
    expect(tasaMatchesDays(tiered, 75, 2_000_000)).toBe(true)
  })
})

describe('findMatchingTasa', () => {
  const tasas = [
    {
      montoMinimo: null,
      montoMaximo: 999_999,
      plazoMinDias: 30,
      plazoMaxDias: 44,
      tna: 0.225,
    },
    {
      montoMinimo: 1_000_000,
      montoMaximo: null,
      plazoMinDias: 30,
      plazoMaxDias: 44,
      tna: 0.235,
    },
  ]

  it('picks the tier that matches amount', () => {
    expect(findMatchingTasa(tasas, 35, 500_000)?.tna).toBe(0.225)
    expect(findMatchingTasa(tasas, 35, 1_500_000)?.tna).toBe(0.235)
  })

  it('skips excluded tramos when matching', () => {
    const tasasWithGap = [
      ...tasas,
      {
        montoMinimo: null,
        montoMaximo: null,
        plazoMinDias: 45,
        plazoMaxDias: 59,
        tna: 0.22,
      },
    ]

    expect(findMatchingTasa(tasasWithGap, 50)).toBeUndefined()
  })
})

describe('buildPlazoColumns', () => {
  it('returns sorted unique columns', () => {
    const columns = buildPlazoColumns([
      { montoMinimo: null, montoMaximo: null, plazoMinDias: 90, plazoMaxDias: 90, tna: 0.2 },
      { montoMinimo: null, montoMaximo: null, plazoMinDias: 60, plazoMaxDias: 60, tna: 0.19 },
      { montoMinimo: null, montoMaximo: null, plazoMinDias: 365, plazoMaxDias: 365, tna: 0.23 },
    ])

    expect(columns.map((c) => c.key)).toEqual(['60', '90', '365'])
  })
})

describe('groupRatesByPlazoKey', () => {
  it('groups multiple tiers under the same plazo key', () => {
    const grouped = groupRatesByPlazoKey([
      {
        montoMinimo: null,
        montoMaximo: 999_999,
        plazoMinDias: 30,
        plazoMaxDias: 44,
        tna: 0.225,
      },
      {
        montoMinimo: 1_000_000,
        montoMaximo: null,
        plazoMinDias: 30,
        plazoMaxDias: 44,
        tna: 0.235,
      },
    ])

    expect(grouped['30']).toHaveLength(2)
    expect(grouped['30']![0]!.tna).toBe(22.5)
    expect(grouped['30']![0]!.label).toMatch(/Hasta.*1.*M/i)
    expect(grouped['30']![1]!.tna).toBe(23.5)
    expect(grouped['30']![1]!.label).toMatch(/Desde.*1.*M/i)
  })

  it('groups Macro 271–365 under 1 año', () => {
    const grouped = groupRatesByPlazoKey([
      {
        montoMinimo: 1,
        montoMaximo: 4_999_999.99,
        plazoMinDias: 271,
        plazoMaxDias: 365,
        tna: 0.215,
      },
      {
        montoMinimo: 5_000_000,
        montoMaximo: null,
        plazoMinDias: 271,
        plazoMaxDias: 365,
        tna: 0.22,
      },
    ])

    expect(grouped['365']).toHaveLength(2)
    expect(grouped['365']![0]!.tna).toBe(21.5)
    expect(grouped['365']![1]!.tna).toBe(22)
  })

  it('ignores the 45–59 tramo', () => {
    const grouped = groupRatesByPlazoKey([
      {
        montoMinimo: null,
        montoMaximo: null,
        plazoMinDias: 45,
        plazoMaxDias: 59,
        tna: 0.22,
      },
      {
        montoMinimo: null,
        montoMaximo: null,
        plazoMinDias: 60,
        plazoMaxDias: 89,
        tna: 0.215,
      },
    ])

    expect(grouped['45-59']).toBeUndefined()
    expect(grouped['60']).toHaveLength(1)
    expect(grouped['60']![0]!.tna).toBe(21.5)
  })
})

describe('resolvePlazoFijoRateForHorizon', () => {
  const row = {
    rootTna: 24,
    tasas: [
      {
        montoMinimo: null,
        montoMaximo: null,
        plazoMinDias: 30,
        plazoMaxDias: 44,
        tna: 0.24,
      },
      {
        montoMinimo: null,
        montoMaximo: null,
        plazoMinDias: 60,
        plazoMaxDias: 89,
        tna: 0.26,
      },
      {
        montoMinimo: null,
        montoMaximo: null,
        plazoMinDias: 90,
        plazoMaxDias: 119,
        tna: 0.28,
      },
      {
        montoMinimo: null,
        montoMaximo: null,
        plazoMinDias: 365,
        plazoMaxDias: 365,
        tna: 0.3,
      },
    ],
  }

  it('no compara bajo 30 días', () => {
    expect(resolvePlazoFijoRateForHorizon(row, 1)).toBeNull()
    expect(resolvePlazoFijoRateForHorizon(row, 8)).toBeNull()
    expect(resolvePlazoFijoRateForHorizon(row, 29)).toBeNull()
  })

  it('usa 30d entre 30 y 59 días', () => {
    expect(resolvePlazoFijoRateForHorizon(row, 30)).toEqual({ tna: 24, plazoKey: '30' })
    expect(resolvePlazoFijoRateForHorizon(row, 45)).toEqual({ tna: 24, plazoKey: '30' })
    expect(resolvePlazoFijoRateForHorizon(row, 59)).toEqual({ tna: 24, plazoKey: '30' })
  })

  it('usa 60d entre 60 y 89 días', () => {
    expect(resolvePlazoFijoRateForHorizon(row, 60)).toEqual({ tna: 26, plazoKey: '60' })
    expect(resolvePlazoFijoRateForHorizon(row, 75)).toEqual({ tna: 26, plazoKey: '60' })
  })

  it('usa 90d entre 90 y 364 días', () => {
    const at90 = resolvePlazoFijoRateForHorizon(row, 90)
    expect(at90?.plazoKey).toBe('90')
    expect(at90?.tna).toBeCloseTo(28, 10)
    const at200 = resolvePlazoFijoRateForHorizon(row, 200)
    expect(at200?.plazoKey).toBe('90')
    expect(at200?.tna).toBeCloseTo(28, 10)
  })

  it('usa 365d desde 365 días', () => {
    expect(resolvePlazoFijoRateForHorizon(row, 365)).toEqual({ tna: 30, plazoKey: '365' })
    expect(resolvePlazoFijoRateForHorizon(row, 1361)).toEqual({ tna: 30, plazoKey: '365' })
  })

  it('cae al tramo más corto disponible si falta el largo', () => {
    const only30 = {
      rootTna: 22,
      tasas: [
        {
          montoMinimo: null,
          montoMaximo: null,
          plazoMinDias: 30,
          plazoMaxDias: 30,
          tna: 0.22,
        },
      ],
    }
    expect(resolvePlazoFijoRateForHorizon(only30, 100)).toEqual({ tna: 22, plazoKey: '30' })
  })
})

describe('resolvePlazoFijoRatesByStandardPlazo', () => {
  it('arma TNA por columna estándar', () => {
    const row = {
      rootTna: 24,
      tasas: [
        {
          montoMinimo: null,
          montoMaximo: null,
          plazoMinDias: 30,
          plazoMaxDias: 44,
          tna: 0.24,
        },
        {
          montoMinimo: null,
          montoMaximo: null,
          plazoMinDias: 60,
          plazoMaxDias: 89,
          tna: 0.26,
        },
      ],
    }

    expect(resolvePlazoFijoRatesByStandardPlazo(row)).toEqual({
      '30': 24,
      '60': 26,
      '90': null,
      '365': null,
    })
  })
})

describe('resolvePlazoFijoRateAtDays', () => {
  it('respeta tramos por monto', () => {
    const row = {
      tasas: [
        {
          montoMinimo: null,
          montoMaximo: 999_999,
          plazoMinDias: 30,
          plazoMaxDias: 44,
          tna: 0.22,
        },
        {
          montoMinimo: 1_000_000,
          montoMaximo: null,
          plazoMinDias: 30,
          plazoMaxDias: 44,
          tna: 0.25,
        },
      ],
    }

    expect(resolvePlazoFijoRateAtDays(row, 30, 500_000)?.tna).toBe(22)
    expect(resolvePlazoFijoRateAtDays(row, 30, 1_000_000)?.tna).toBe(25)
  })

  it('a 365 días usa 360–360 solo si nadie cubre ese día', () => {
    const year = tasa({ plazoMinDias: 360, plazoMaxDias: 360, tna: 0.23 })
    const row = {
      tasas: [
        tasa({ plazoMinDias: 90, plazoMaxDias: 90, tna: 0.21 }),
        tasa({ plazoMinDias: 180, plazoMaxDias: 180, tna: 0.22 }),
        year,
      ],
    }

    expect(resolvePlazoFijoRateAtDays(row, 365)).toEqual({ tna: 23, plazoKey: '365' })
    expect(resolvePlazoFijoRateAtDays(row, 360)).toEqual({ tna: 23, plazoKey: '365' })
    expect(resolvePlazoFijoRateAtDays(row, 180)).toEqual({ tna: 22, plazoKey: '180' })
    expect(resolvePlazoFijoRateAtDays(row, 200)).toBeNull()
    expect(resolvePlazoFijoRateAtDays(row, 90)?.plazoKey).toBe('90')
    expect(resolvePlazoFijoRateForHorizon(row, 365)).toEqual({ tna: 23, plazoKey: '365' })
    expect(resolvePlazoFijoRateForHorizon(row, 200)?.plazoKey).toBe('90')

    const covered = {
      tasas: [tasa({ plazoMinDias: 180, plazoMaxDias: null, tna: 0.24 }), year],
    }
    expect(resolvePlazoFijoRateAtDays(covered, 365)?.tna).toBe(24)

    const exact = {
      tasas: [year, tasa({ plazoMinDias: 365, plazoMaxDias: 365, tna: 0.3 })],
    }
    expect(resolvePlazoFijoRateAtDays(exact, 365)?.tna).toBe(30)
  })
})

function tasa(
  overrides: Partial<TasaPlazoFijo> & Pick<TasaPlazoFijo, 'plazoMinDias' | 'tna'>,
): TasaPlazoFijo {
  return {
    montoMinimo: null,
    montoMaximo: null,
    plazoMaxDias: overrides.plazoMinDias,
    ...overrides,
  }
}

function source(
  overrides: Partial<PlazoFijoEntitySource> & Pick<PlazoFijoEntitySource, 'entidad'>,
): PlazoFijoEntitySource {
  return {
    institution: overrides.institution ?? overrides.entidad,
    logo: '',
    url: '#',
    rootTnaDecimal: 0,
    tasas: [],
    ...overrides,
  }
}

describe('formatMontoCompact', () => {
  it('keeps ARS compact bounds and uses US$ for dollars', () => {
    expect(formatMontoCompact(2_999_999)).toMatch(/3/)
    expect(formatMontoCompact(2_999_999)).not.toMatch(/US\$/)
    expect(formatMontoCompact(4_999_999.99)).toMatch(/5/)
    expect(formatMontoCompact(19_999, 'USD')).toMatch(/US\$/)
    expect(formatMontoCompact(100_000, 'USD')).toMatch(/US\$/)
  })
})

describe('mapPlazoFijoEntityToRows', () => {
  it('keeps a single-rate bank on one row and fills 30d from the root TNA', () => {
    const rows = mapPlazoFijoEntityToRows(
      source({
        entidad: 'BANCO DE LA NACION ARGENTINA',
        institution: 'Banco Nación',
        condicionesCorto: 'Clientes',
        rootTnaDecimal: 0.2025,
        tasas: [
          tasa({ plazoMinDias: 60, tna: 0.2 }),
          tasa({ plazoMinDias: 90, tna: 0.2275 }),
          tasa({ plazoMinDias: 365, tna: 0.25 }),
        ],
      }),
    )

    expect(rows).toHaveLength(1)
    expect(rows[0]!.rowKey).toBe('BANCO DE LA NACION ARGENTINA')
    expect(rows[0]!.entidad).toBe('BANCO DE LA NACION ARGENTINA')
    expect(rows[0]!.condicionesCorto).toBe('Clientes')
    expect(rows[0]!.rootTna).toBe(20.25)
    expect(rows[0]!.ratesByPlazo['30']?.[0]?.tna).toBe(20.25)
  })

  it('keeps Voii on one row when amount tiers have no plazo', () => {
    const rows = mapPlazoFijoEntityToRows(
      source({
        entidad: 'BANCO VOII S.A.',
        institution: 'Voii',
        condicionesCorto: 'Depósitos en pesos',
        rootTnaDecimal: 0.23,
        tasas: [
          tasa({
            montoMinimo: null,
            montoMaximo: 999_999,
            plazoMinDias: null as unknown as number,
            plazoMaxDias: null,
            tna: 0.23,
          }),
          tasa({
            montoMinimo: 1_000_000,
            montoMaximo: null,
            plazoMinDias: null as unknown as number,
            plazoMaxDias: null,
            tna: 0.23,
          }),
          tasa({ plazoMinDias: 60, plazoMaxDias: 89, tna: 0.235 }),
          tasa({ plazoMinDias: 120, plazoMaxDias: 179, tna: 0.24 }),
          tasa({ plazoMinDias: 180, plazoMaxDias: null, tna: 0.2425 }),
        ],
      }),
    )

    expect(rows).toHaveLength(1)
    expect(rows[0]!.rowKey).toBe('BANCO VOII S.A.')
    expect(rows[0]!.condicionesCorto).toBe('Depósitos en pesos')
    expect(rows[0]!.rootTna).toBe(23)
    expect(rows[0]!.ratesByPlazo['30']?.[0]?.tna).toBe(23)
    expect(rows[0]!.ratesByPlazo['120']?.[0]?.tna).toBe(24)
    expect(rows[0]!.ratesByPlazo['180']?.[0]?.tna).toBe(24.25)
  })

  it('splits Masventas into Electrónico and Web', () => {
    const rows = mapPlazoFijoEntityToRows(
      source({
        entidad: 'BANCO MASVENTAS S.A.',
        institution: 'Masventas',
        condicionesCorto: 'Web / Electrónico',
        rootTnaDecimal: 0.21,
        tasas: [30, 60, 90, 120, 180, 365].flatMap((days) => [
          tasa({
            plazoMinDias: days,
            tna: 0.21,
            etiqueta: 'Electrónico',
            montoMaximo: 10_000_000,
          }),
          tasa({ plazoMinDias: days, tna: 0.19, etiqueta: 'Web' }),
        ]),
      }),
    )

    expect(rows).toHaveLength(2)
    expect(rows.map((row) => row.rowKey)).toEqual([
      'BANCO MASVENTAS S.A.|Electrónico||10000000',
      'BANCO MASVENTAS S.A.|Web||',
    ])
    expect(rows[0]!.condicionesCorto).toMatch(/^Electrónico · Hasta/)
    expect(rows[0]!.condicionesCorto).toMatch(/10/)
    expect(rows[1]!.condicionesCorto).toBe('Web')
    expect(rows[0]!.rootTna).toBe(rows[0]!.ratesByPlazo['30']?.[0]?.tna)
    expect(rows[0]!.ratesByPlazo['30']?.[0]?.label).toBeUndefined()
    expect(rows[0]!.ratesByPlazo['30']?.[0]?.tna).toBe(21)
    expect(rows[1]!.ratesByPlazo['30']?.[0]?.tna).toBe(19)
    expect(rows.every((row) => row.entidad === 'BANCO MASVENTAS S.A.')).toBe(true)
  })

  it('splits Brubank into three plans', () => {
    const plans = [
      ['Plan One', 0.19],
      ['Plan Plus', 0.2],
      ['Plan Ultra', 0.22],
    ] as const
    const rows = mapPlazoFijoEntityToRows(
      source({
        entidad: 'Brubank',
        institution: 'Brubank',
        condicionesCorto: 'Planes One / Plus / Ultra',
        rootTnaDecimal: 0.21,
        tasas: plans.flatMap(([etiqueta, tna]) =>
          [30, 60, 90, 180, 365].map((days) => tasa({ plazoMinDias: days, tna, etiqueta })),
        ),
      }),
    )

    expect(rows.map((row) => row.condicionesCorto)).toEqual(['Plan One', 'Plan Plus', 'Plan Ultra'])
    expect(new Set(rows.map((row) => row.rowKey)).size).toBe(3)
    expect(rows.every((row) => row.rowKey !== 'Brubank' && row.rootTna === row.sortTna30d)).toBe(
      true,
    )
    expect(rows[0]!.ratesByPlazo['30']?.[0]?.label).toBeUndefined()
  })

  it('splits Macro into two amount tiers', () => {
    const plazos: Array<[number, number | null]> = [
      [30, 35],
      [60, 89],
      [90, 119],
      [120, 179],
      [180, 270],
      [271, 365],
    ]
    const tiers = [
      { montoMinimo: 1, montoMaximo: 4_999_999.99, tna: 0.21 },
      { montoMinimo: 5_000_000, montoMaximo: null, tna: 0.22 },
    ]
    const rows = mapPlazoFijoEntityToRows(
      source({
        entidad: 'BANCO MACRO S.A.',
        institution: 'Macro',
        rootTnaDecimal: 0.21,
        tasas: tiers.flatMap((tier) =>
          plazos.map(([min, max]) =>
            tasa({
              montoMinimo: tier.montoMinimo,
              montoMaximo: tier.montoMaximo,
              plazoMinDias: min,
              plazoMaxDias: max,
              tna: tier.tna,
            }),
          ),
        ),
      }),
    )

    expect(rows).toHaveLength(2)
    expect(rows[0]!.montoMinimo).toBe(1)
    expect(rows[1]!.montoMinimo).toBe(5_000_000)
    expect(rows[0]!.condicionesCorto).toMatch(/5/)
    expect(rows[1]!.condicionesCorto).toMatch(/^Desde/)
    expect(rows[0]!.ratesByPlazo['365']?.[0]?.tna).toBe(21)
    expect(rows[0]!.ratesByPlazo['180']?.[0]?.tna).toBe(21)
    expect(rows[0]!.ratesByPlazo['30']?.[0]?.label).toBeUndefined()
    expect(resolvePlazoFijoRateAtDays(rows[0]!, 30, 6_000_000)).toBeNull()
    expect(resolvePlazoFijoRateAtDays(rows[1]!, 30, 6_000_000)?.tna).toBe(22)
    expect(resolvePlazoFijoRateAtDays(rows[0]!, 30, 100_000)?.tna).toBe(21)
  })

  it('splits BBVA into four ARS tiers and maps 360 to 1 año', () => {
    const tiers = [
      { montoMinimo: null, montoMaximo: 2_999_999, tna: 0.2 },
      { montoMinimo: 3_000_000, montoMaximo: 9_999_999, tna: 0.21 },
      { montoMinimo: 10_000_000, montoMaximo: 29_999_999, tna: 0.22 },
      { montoMinimo: 30_000_000, montoMaximo: null, tna: 0.23 },
    ]
    const rows = mapPlazoFijoEntityToRows(
      source({
        entidad: 'BANCO BBVA ARGENTINA S.A.',
        institution: 'BBVA',
        rootTnaDecimal: 0.17,
        tasas: tiers.flatMap((tier) =>
          [30, 60, 90, 120, 150, 180, 270, 360].map((days) =>
            tasa({
              montoMinimo: tier.montoMinimo,
              montoMaximo: tier.montoMaximo,
              plazoMinDias: days,
              tna: tier.tna,
            }),
          ),
        ),
      }),
    )

    expect(rows).toHaveLength(4)
    expect(rows[0]!.condicionesCorto).toMatch(/^Hasta/)
    expect(rows[0]!.condicionesCorto).not.toMatch(/US\$/)
    expect(rows[3]!.condicionesCorto).toMatch(/^Desde/)
    expect(rows[0]!.rootTna).toBe(rows[0]!.ratesByPlazo['30']?.[0]?.tna)
    expect(rows[0]!.ratesByPlazo['365']?.[0]?.tna).toBe(20)
    expect(rows[0]!.ratesByPlazo['150']?.[0]?.tna).toBe(20)
    expect(resolvePlazoFijoRateAtDays(rows[0]!, 365, 1_000_000)?.tna).toBe(20)
    expect(resolvePlazoFijoRateAtDays(rows[0]!, 365, 50_000_000)).toBeNull()
    expect(resolvePlazoFijoRateAtDays(rows[3]!, 30, 50_000_000)?.tna).toBe(23)
    expect(rows[0]!.tasas?.every((item) => item.montoMaximo === 2_999_999)).toBe(true)
  })

  it('splits BBVA USD into four tiers labeled in US$', () => {
    const tiers = [
      { montoMinimo: null, montoMaximo: 19_999, tna: 0.01 },
      { montoMinimo: 20_000, montoMaximo: 49_999, tna: 0.015 },
      { montoMinimo: 50_000, montoMaximo: 99_999, tna: 0.02 },
      { montoMinimo: 100_000, montoMaximo: null, tna: 0.025 },
    ]
    const rows = mapPlazoFijoEntityToRows(
      source({
        entidad: 'BANCO BBVA ARGENTINA S.A.',
        institution: 'BBVA',
        currency: 'USD',
        rootTnaDecimal: 0.01,
        tasas: tiers.flatMap((tier) =>
          [30, 60, 90, 120, 150, 180, 270, 360].map((days) =>
            tasa({
              montoMinimo: tier.montoMinimo,
              montoMaximo: tier.montoMaximo,
              plazoMinDias: days,
              tna: tier.tna,
            }),
          ),
        ),
      }),
    )

    expect(rows).toHaveLength(4)
    expect(rows.every((row) => row.condicionesCorto?.includes('US$'))).toBe(true)
    expect(rows[0]!.condicionesCorto).toMatch(/^Hasta/)
    expect(rows[3]!.condicionesCorto).toMatch(/^Desde/)
    expect(rows[0]!.ratesByPlazo['30']?.[0]?.label).toBeUndefined()
    expect(resolvePlazoFijoRateAtDays(rows[0]!, 365, 100_000)).toBeNull()
    expect(resolvePlazoFijoRateAtDays(rows[3]!, 365, 100_000)?.tna).toBe(2.5)
  })

  it('copies generic tasas into each product for terms that product lacks', () => {
    const rows = mapPlazoFijoEntityToRows(
      source({
        entidad: 'Banco Mixto',
        tasas: [
          tasa({
            etiqueta: 'Electrónico',
            montoMaximo: 10_000_000,
            plazoMinDias: 30,
            tna: 0.21,
          }),
          tasa({
            etiqueta: 'Electrónico',
            montoMaximo: 10_000_000,
            plazoMinDias: 90,
            tna: 0.21,
          }),
          tasa({ etiqueta: 'Web', plazoMinDias: 30, tna: 0.19 }),
          tasa({ plazoMinDias: 90, tna: 0.22 }),
          tasa({ plazoMinDias: 60, tna: 0.2 }),
        ],
      }),
    )

    expect(rows).toHaveLength(2)
    const electronico = rows.find((row) => row.condicionesCorto?.startsWith('Electrónico'))!
    const web = rows.find((row) => row.condicionesCorto === 'Web')!
    expect(electronico.ratesByPlazo['90']?.[0]?.tna).toBe(21)
    expect(web.ratesByPlazo['90']?.[0]?.tna).toBe(22)
    expect(electronico.ratesByPlazo['60']?.[0]?.tna).toBe(20)
    expect(web.ratesByPlazo['60']?.[0]?.tna).toBe(20)
    expect(electronico.ratesByPlazo['90']).toHaveLength(1)
  })

  it('shows root TNA on the first product only when nobody publishes 30d', () => {
    const without30 = mapPlazoFijoEntityToRows(
      source({
        entidad: 'Banco Planes',
        institution: 'Planes',
        rootTnaDecimal: 0.25,
        tasas: [
          tasa({ etiqueta: 'Plan Plus', plazoMinDias: 60, tna: 0.21 }),
          tasa({ etiqueta: 'Plan One', plazoMinDias: 60, tna: 0.2 }),
        ],
      }),
    )

    expect(without30.map((row) => row.condicionesCorto)).toEqual(['Plan One', 'Plan Plus'])
    expect(without30[0]!.ratesByPlazo['30']?.[0]?.tna).toBe(25)
    expect(without30[1]!.ratesByPlazo['30']).toBeUndefined()
    expect(without30.map((row) => row.rootTna)).toEqual([25, undefined])
    expect(resolvePlazoFijoRateAtDays(without30[0]!, 30, 1_000)?.tna).toBe(25)

    const with30 = mapPlazoFijoEntityToRows(
      source({
        entidad: 'Banco Planes',
        rootTnaDecimal: 0.25,
        tasas: [
          tasa({ etiqueta: 'Plan One', plazoMinDias: 30, tna: 0.19 }),
          tasa({ etiqueta: 'Plan Plus', plazoMinDias: 30, tna: 0.2 }),
        ],
      }),
    )
    expect(with30.map((row) => row.ratesByPlazo['30']?.[0]?.tna)).toEqual([19, 20])
    expect(with30.every((row) => row.rootTna === (row.sortTna30d || undefined))).toBe(true)
  })
})

describe('comparePlazoFijoTableRows', () => {
  it('breaks rate ties by entity and then by lower amount', () => {
    const zzz = mapPlazoFijoEntityToRows(
      source({
        entidad: 'ZZZ',
        tasas: [tasa({ plazoMinDias: 30, tna: 0.2 })],
      }),
    )
    const aaa = mapPlazoFijoEntityToRows(
      source({
        entidad: 'AAA',
        tasas: [tasa({ plazoMinDias: 30, tna: 0.2 })],
      }),
    )
    const higher = mapPlazoFijoEntityToRows(
      source({
        entidad: 'ZZZ',
        tasas: [tasa({ plazoMinDias: 30, tna: 0.3 })],
      }),
    )

    expect([...zzz, ...aaa].sort(comparePlazoFijoTableRows)[0]!.entidad).toBe('AAA')
    expect([...aaa, ...higher].sort(comparePlazoFijoTableRows)[0]!.entidad).toBe('ZZZ')

    const tiers = mapPlazoFijoEntityToRows(
      source({
        entidad: 'Macro',
        tasas: [
          tasa({ montoMinimo: 5_000_000, montoMaximo: null, plazoMinDias: 30, tna: 0.2 }),
          tasa({ montoMinimo: 1, montoMaximo: 4_999_999.99, plazoMinDias: 30, tna: 0.2 }),
        ],
      }),
    )
    expect([...tiers].reverse().sort(comparePlazoFijoTableRows)[0]!.montoMinimo).toBe(1)
  })
})

describe('plazoColumnsWithData', () => {
  it('hides ARS 120/150/180/270 until some row has them', () => {
    const rows = mapPlazoFijoEntityToRows(
      source({
        entidad: 'Nación',
        tasas: [tasa({ plazoMinDias: 60, tna: 0.2 }), tasa({ plazoMinDias: 365, tna: 0.25 })],
        rootTnaDecimal: 0.2,
      }),
    )
    expect(
      plazoColumnsWithData(ARS_PLAZO_COLUMNS, rows, ARS_OPTIONAL_PLAZO_KEYS).map(
        (column) => column.key,
      ),
    ).toEqual(['30', '60', '90', '365'])

    const with120 = mapPlazoFijoEntityToRows(
      source({
        entidad: 'Nación',
        tasas: [tasa({ plazoMinDias: 120, plazoMaxDias: 179, tna: 0.22 })],
        rootTnaDecimal: 0.2,
      }),
    )
    const keys = plazoColumnsWithData(ARS_PLAZO_COLUMNS, with120, ARS_OPTIONAL_PLAZO_KEYS).map(
      (column) => column.key,
    )
    expect(keys).toContain('120')
    expect(keys).not.toContain('150')
    expect(keys).toContain('30')
  })

  it('hides USD 120/150/270 and keeps 180', () => {
    const rows = mapPlazoFijoEntityToRows(
      source({
        entidad: 'Banco',
        currency: 'USD',
        tasas: [tasa({ plazoMinDias: 30, tna: 0.01 })],
      }),
    )
    expect(
      plazoColumnsWithData(USD_PLAZO_COLUMNS, rows, USD_OPTIONAL_PLAZO_KEYS).map(
        (column) => column.key,
      ),
    ).toEqual(['30', '60', '90', '180', '365'])
  })
})

describe('collapsePlazoFijoChartItems', () => {
  it('keeps one bar per entity with the best TNA at the selected days', () => {
    const rows = mapPlazoFijoEntityToRows(
      source({
        entidad: 'Brubank',
        institution: 'Brubank',
        tasas: [
          tasa({ etiqueta: 'Plan One', plazoMinDias: 30, tna: 0.19 }),
          tasa({ etiqueta: 'Plan Plus', plazoMinDias: 30, tna: 0.2 }),
          tasa({ etiqueta: 'Plan Ultra', plazoMinDias: 30, tna: 0.22 }),
        ],
      }),
    )

    const items = collapsePlazoFijoChartItems(rows, { days: 30, typeLabel: 'Plazo fijo · 30 días' })
    expect(items).toEqual([
      {
        institution: 'Brubank',
        tna: 22,
        logo: '',
        typeLabel: 'Plazo fijo · 30 días',
      },
    ])

    const overall = collapsePlazoFijoChartItems(rows, { typeLabel: 'Plazo fijo tradicional' })
    expect(overall).toHaveLength(1)
    expect(overall[0]!.tna).toBe(22)
  })
})

describe('productos entre 31 y 44 días', () => {
  const rows = mapPlazoFijoEntityToRows(
    source({
      entidad: 'BANCO MASVENTAS S.A.',
      institution: 'Banco Masventas',
      rootTnaDecimal: 0.21,
      tasas: [
        tasa({ etiqueta: 'Electrónico', montoMaximo: 10_000_000, plazoMinDias: 30, tna: 0.21 }),
        tasa({ etiqueta: 'Web', plazoMinDias: 30, tna: 0.19 }),
      ],
    }),
  )
  const byProduct = (label: string) => rows.find((row) => row.condicionesCorto?.startsWith(label))!

  it('usa la TNA de 30 días de cada producto, no la de la entidad', () => {
    expect(resolvePlazoFijoRateAtDays(byProduct('Electrónico'), 35, 1_000_000)?.tna).toBe(21)
    expect(resolvePlazoFijoRateAtDays(byProduct('Web'), 35, 1_000_000)?.tna).toBe(19)
  })

  it('respeta el tramo de monto del producto', () => {
    expect(resolvePlazoFijoRateAtDays(byProduct('Electrónico'), 35, 20_000_000)).toBeNull()
    expect(resolvePlazoFijoRateAtDays(byProduct('Electrónico'), 30, 20_000_000)).toBeNull()
    expect(resolvePlazoFijoRateAtDays(byProduct('Web'), 35, 20_000_000)?.tna).toBe(19)
  })

  it('mantiene la barra de la entidad en el gráfico', () => {
    const items = collapsePlazoFijoChartItems(rows, { days: 40, typeLabel: 'x' })
    expect(items.map((item) => item.tna)).toEqual([21])
  })
})

describe('plazo fijo comparar selection', () => {
  it('labels each product and resolves a saved entity query to its first valid option', () => {
    const rows = mapPlazoFijoEntityToRows(
      source({
        entidad: 'Brubank',
        institution: 'Brubank',
        tasas: [
          tasa({ etiqueta: 'Plan One', plazoMinDias: 30, tna: 0.19 }),
          tasa({ etiqueta: 'Plan Plus', plazoMinDias: 30, tna: 0.2 }),
          tasa({ etiqueta: 'Plan Ultra', plazoMinDias: 30, tna: 0.22 }),
        ],
      }),
    )
    const options = [...rows]
      .sort(comparePlazoFijoTableRows)
      .map((row) => ({ value: row.rowKey, label: plazoFijoCompararLabel(row, rows) }))

    expect(options.map((option) => option.label)).toEqual([
      'Brubank · Plan Ultra',
      'Brubank · Plan Plus',
      'Brubank · Plan One',
    ])
    expect(resolveSavedPlazoFijoOption('Brubank', options, rows)?.value).toBe(options[0]!.value)
    expect(resolveSavedPlazoFijoOption(options[2]!.value, options, rows)?.value).toBe(
      options[2]!.value,
    )
    expect(resolveSavedPlazoFijoOption('Otra', options, rows)).toBeUndefined()

    const single = mapPlazoFijoEntityToRows(
      source({
        entidad: 'BANCO DE LA NACION ARGENTINA',
        institution: 'Banco Nación',
        condicionesCorto: 'Clientes',
        tasas: [tasa({ plazoMinDias: 30, tna: 0.2 })],
      }),
    )
    expect(plazoFijoCompararLabel(single[0]!, single)).toBe('Banco Nación')
  })
})
