import { describe, expect, it } from 'vitest'
import { ACCOUNT_HISTORY_PROVIDER_SLUGS } from '../composables/useAccountHistory'
import {
  getEntityDetailPath,
  getLegacyAccountHistoryRedirect,
  getProviderLinkProps,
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

describe('getLegacyAccountHistoryRedirect', () => {
  it('sends every account history page to its entity', () => {
    for (const slug of ACCOUNT_HISTORY_PROVIDER_SLUGS) {
      expect(getLegacyAccountHistoryRedirect(slug)).toMatch(
        new RegExp(`^/entidades/[a-z0-9-]+\\?seccion=cuentas&cuenta=${slug}$`),
      )
    }
    expect(getLegacyAccountHistoryRedirect('bna')).toBe(
      '/entidades/banco-nacion?seccion=cuentas&cuenta=bna',
    )
    expect(getLegacyAccountHistoryRedirect('UALA-PLUS-2')).toBe(
      '/entidades/uala?seccion=cuentas&cuenta=uala-plus-2',
    )
  })

  it('falls back to the cuentas listing for unknown providers', () => {
    expect(getLegacyAccountHistoryRedirect('desconocido')).toBe('/')
  })
})

describe('getProviderLinkProps', () => {
  it('prefers the entity page over the external site', () => {
    expect(getProviderLinkProps('/entidades/uala', 'https://uala.com.ar')).toEqual({
      to: '/entidades/uala',
    })
    expect(getProviderLinkProps(undefined, 'https://x.com')).toEqual({
      to: 'https://x.com',
      external: true,
      target: '_blank',
      rel: 'noopener noreferrer',
    })
    expect(getProviderLinkProps(undefined, '#')).toBeUndefined()
  })
})
