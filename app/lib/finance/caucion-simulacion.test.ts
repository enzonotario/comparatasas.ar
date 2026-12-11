import { describe, expect, it } from 'vitest'
import { simularCaucion } from './caucion-simulacion'

describe('simularCaucion', () => {
  it('calcula ganancia con interés simple sobre la TNA neta (base 365)', () => {
    const sim = simularCaucion(1_000_000, 36.5, 1)
    expect(sim?.ganancia).toBeCloseTo(1_000, 6)
    expect(sim?.montoFinal).toBeCloseTo(1_001_000, 6)
    expect(sim?.gananciaPorDia).toBeCloseTo(1_000, 6)
  })

  it('escala con el plazo y reparte la ganancia por día', () => {
    const sim = simularCaucion(1_000_000, 30, 7)
    expect(sim?.ganancia).toBeCloseTo((1_000_000 * 0.3 * 7) / 365, 6)
    expect(sim?.gananciaPorDia).toBeCloseTo((1_000_000 * 0.3) / 365, 6)
  })

  it('admite tasa neta negativa (comisión mayor al rendimiento)', () => {
    const sim = simularCaucion(100_000, -10, 1)
    expect(sim?.ganancia).toBeLessThan(0)
    expect(sim?.montoFinal).toBeLessThan(100_000)
  })

  it('devuelve null con datos inválidos', () => {
    expect(simularCaucion(0, 30, 1)).toBeNull()
    expect(simularCaucion(1_000, null, 1)).toBeNull()
    expect(simularCaucion(1_000, Number.NaN, 1)).toBeNull()
    expect(simularCaucion(1_000, 30, 0)).toBeNull()
  })
})
