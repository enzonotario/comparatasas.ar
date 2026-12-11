import { describe, expect, it } from 'vitest'
import {
  getEntityDetailPath,
  isEntityDetailSectionKey,
  resolveEntitySlugFromNames,
} from './entity-links'

describe('getEntityDetailPath', () => {
  it('links to the entity with the source section expanded', () => {
    expect(getEntityDetailPath('UALA PLUS 1', 'cuentas', { cuenta: 'uala-plus-1' })).toBe(
      '/entidades/uala?seccion=cuentas&cuenta=uala-plus-1',
    )
    expect(getEntityDetailPath('BANCO DE LA NACION ARGENTINA', 'plazos-fijos')).toBe(
      '/entidades/banco-nacion?seccion=plazos-fijos',
    )
  })

  it('tries every candidate name and skips empty extra params', () => {
    expect(getEntityDetailPath([null, 'Desconocido', 'Rava Bursátil'], 'remesas', { x: '' })).toBe(
      '/entidades/rava?seccion=remesas',
    )
  })

  it('returns undefined when no name resolves to an entity', () => {
    expect(getEntityDetailPath(['Desconocido', undefined], 'cuentas')).toBeUndefined()
    expect(resolveEntitySlugFromNames(null)).toBeUndefined()
  })
})

describe('isEntityDetailSectionKey', () => {
  it('accepts known section keys only', () => {
    expect(isEntityDetailSectionKey('cuentas')).toBe(true)
    expect(isEntityDetailSectionKey('usd-plazos-fijos')).toBe(true)
    expect(isEntityDetailSectionKey('nope')).toBe(false)
    expect(isEntityDetailSectionKey(['cuentas'])).toBe(false)
  })
})
