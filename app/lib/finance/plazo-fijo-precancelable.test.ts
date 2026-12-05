import { describe, expect, it } from 'vitest'
import {
  formatPlazoPrecancelable,
  formatPlazoPrecancelableShort,
  matchesPlazoPrecancelableDays,
} from './plazo-fijo-precancelable'

describe('formatPlazoPrecancelable', () => {
  it('formats exact and range plazos', () => {
    expect(formatPlazoPrecancelable(365, 365)).toBe('Plazo: 365 días')
    expect(formatPlazoPrecancelable(180, 370)).toBe('Plazo: 180 a 370 días')
    expect(formatPlazoPrecancelable(90, null)).toBe('Plazo mínimo: 90 días')
  })
})

describe('formatPlazoPrecancelableShort', () => {
  it('formats compact labels for selects', () => {
    expect(formatPlazoPrecancelableShort(365, 365)).toBe('365 d')
    expect(formatPlazoPrecancelableShort(180, 370)).toBe('180–370 d')
    expect(formatPlazoPrecancelableShort(90, null)).toBe('90+ d')
  })
})

describe('matchesPlazoPrecancelableDays', () => {
  it('matches inclusive ranges and exact days', () => {
    expect(matchesPlazoPrecancelableDays({ plazoMinDias: 180, plazoMaxDias: 370 }, 180)).toBe(true)
    expect(matchesPlazoPrecancelableDays({ plazoMinDias: 180, plazoMaxDias: 370 }, 370)).toBe(true)
    expect(matchesPlazoPrecancelableDays({ plazoMinDias: 180, plazoMaxDias: 370 }, 90)).toBe(false)
    expect(matchesPlazoPrecancelableDays({ plazoMinDias: 365, plazoMaxDias: 365 }, 365)).toBe(true)
    expect(matchesPlazoPrecancelableDays({ plazoMinDias: 365, plazoMaxDias: 365 }, 270)).toBe(false)
    expect(matchesPlazoPrecancelableDays({ plazoMinDias: 90, plazoMaxDias: null }, 400)).toBe(true)
  })
})
