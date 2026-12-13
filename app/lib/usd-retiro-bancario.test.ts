import { describe, expect, it } from 'vitest'
import {
  mapRetiroUsdBancarioFlags,
  USD_SIN_RETIRO_BANCARIO_BADGE,
  USD_SIN_RETIRO_BANCARIO_CORTO,
} from './usd-retiro-bancario'

describe('mapRetiroUsdBancarioFlags', () => {
  it('marca condiciones cuando retiroUsdBancario es false', () => {
    expect(mapRetiroUsdBancarioFlags(false)).toEqual({
      condicionesEspeciales: true,
      condicionesEspecialesLabel: USD_SIN_RETIRO_BANCARIO_BADGE,
      condicionesCorto: USD_SIN_RETIRO_BANCARIO_CORTO,
    })
  })

  it('no marca nada si es true o undefined', () => {
    expect(mapRetiroUsdBancarioFlags(true)).toEqual({})
    expect(mapRetiroUsdBancarioFlags(undefined)).toEqual({})
  })
})
