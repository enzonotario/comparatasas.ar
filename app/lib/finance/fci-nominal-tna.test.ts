import { describe, expect, it } from 'vitest'
import { resolveFundNominalTnaEstimate } from './fci-nominal-tna'

describe('resolveFundNominalTnaEstimate', () => {
  it('uses rolling 7D effective days from VCP history when available', () => {
    const estimate = resolveFundNominalTnaEstimate(
      {
        fecha: '2026-08-18',
        rendimientos: {
          valorCuotaparte: 8427.618,
          variacionDiariaPct: 0.225,
          ultimos7Dias: 0.3818,
          unMes: 1.5393,
          noventaDias: null,
          cientoOchentaDias: null,
          enElAnio: null,
          doceMeses: null,
        },
      },
      {
        fondoId: '1',
        claseId: '1',
        nombre: 'Ualintec Ahorro Pesos - Clase A',
        fechaActualizacion: '2026-08-18',
        historico: [
          { fecha: '2026-08-11', valorCuotaparte: 8395.5, slug: 'x' },
          { fecha: '2026-08-18', valorCuotaparte: 8427.618, slug: 'x' },
        ],
      },
    )

    expect(estimate?.period).toBe('7D')
    expect(estimate?.days).toBe(7)
    // (8427.618 / 8395.5 - 1) * 100 ≈ 0.3826% → TNA ≈ 19.95%
    expect(estimate?.value).toBeCloseTo((0.3826 * 365) / 7, 1)
  })

  it('falls back to fixed 7D window without history', () => {
    const estimate = resolveFundNominalTnaEstimate({
      fecha: '2026-08-18',
      rendimientos: {
        valorCuotaparte: 8427.618,
        variacionDiariaPct: 0.225,
        ultimos7Dias: 0.3818,
        unMes: 1.5393,
        noventaDias: null,
        cientoOchentaDias: null,
        enElAnio: null,
        doceMeses: null,
      },
    })

    expect(estimate?.period).toBe('7D')
    expect(estimate?.days).toBe(7)
    expect(estimate?.value).toBeCloseTo((0.3818 * 365) / 7, 4)
  })

  it('uses diasUltimos7Dias from API when there is no local history', () => {
    const estimate = resolveFundNominalTnaEstimate({
      fecha: '2026-08-18',
      rendimientos: {
        valorCuotaparte: 8427.618,
        variacionDiariaPct: 0.225,
        ultimos7Dias: 0.3818,
        diasUltimos7Dias: 6,
        unMes: 1.5393,
        diasUnMes: 28,
        noventaDias: null,
        cientoOchentaDias: null,
        enElAnio: null,
        doceMeses: null,
      },
    })

    expect(estimate?.period).toBe('7D')
    expect(estimate?.days).toBe(6)
    expect(estimate?.value).toBeCloseTo((0.3818 * 365) / 6, 4)
  })

  it('falls back to daily when 7D is missing (no unMes for TNA)', () => {
    const estimate = resolveFundNominalTnaEstimate({
      fecha: '2026-08-18',
      rendimientos: {
        valorCuotaparte: 8427.618,
        variacionDiariaPct: 0.05,
        ultimos7Dias: null,
        unMes: 1.5393,
        noventaDias: null,
        cientoOchentaDias: null,
        enElAnio: null,
        doceMeses: null,
      },
    })

    expect(estimate?.period).toBe('1D')
    expect(estimate?.days).toBe(1)
    expect(estimate?.value).toBeCloseTo(18.25, 2)
  })

  it('usa 30D para fondos USD money market', () => {
    const estimate = resolveFundNominalTnaEstimate({
      fecha: '2026-08-14',
      moneda: 'USD',
      tipoRenta: 'Mercado de Dinero',
      rendimientos: {
        valorCuotaparte: 100,
        unMes: 1.2,
        diasUnMes: 30,
        ultimos7Dias: 0.3,
        noventaDias: 3.5,
        diasNoventaDias: 90,
        variacionDiariaPct: 0.04,
        cientoOchentaDias: null,
        enElAnio: null,
        doceMeses: null,
      },
    })

    expect(estimate).toMatchObject({
      period: '30D',
      days: 30,
    })
    expect(estimate?.value).toBeCloseTo((1.2 * 365) / 30, 4)
  })

  it('usa 90D para fondos USD de riesgo moderado/alto', () => {
    const estimate = resolveFundNominalTnaEstimate({
      fecha: '2026-08-14',
      moneda: 'USD',
      tipoRenta: 'Renta Fija',
      rendimientos: {
        valorCuotaparte: 100,
        unMes: 1.2,
        diasUnMes: 30,
        ultimos7Dias: 0.3,
        noventaDias: 3.5,
        diasNoventaDias: 90,
        variacionDiariaPct: 0.04,
        cientoOchentaDias: null,
        enElAnio: null,
        doceMeses: null,
      },
    })

    expect(estimate).toMatchObject({
      period: '90D',
      days: 90,
    })
    expect(estimate?.value).toBeCloseTo((3.5 * 365) / 90, 4)
  })
})
