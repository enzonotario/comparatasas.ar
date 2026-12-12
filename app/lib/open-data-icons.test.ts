import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  OPEN_DATA_ALL_CATEGORIES_ICON_FILE,
  OPEN_DATA_FALLBACK_CATEGORY_ICON,
  openDataCategoryIconFile,
  openDataCategoryIconUrl,
  openDataProviderAvatar,
  resolveOpenDataProviderLogo,
} from './open-data-icons'

describe('resolveOpenDataProviderLogo', () => {
  it('resolves analytics provider names through the site logo helpers', () => {
    expect(resolveOpenDataProviderLogo('Banco Nación')).toBeTruthy()
    expect(resolveOpenDataProviderLogo('Naranja X')).toBeTruthy()
  })

  it('maps hostname-derived names to known entities', () => {
    expect(resolveOpenDataProviderLogo('Arqfinance')).toBe(resolveOpenDataProviderLogo('ARQ'))
    expect(resolveOpenDataProviderLogo('Arqfinance')).toBeTruthy()
  })

  it('returns undefined for unknown providers', () => {
    expect(resolveOpenDataProviderLogo('Proveedor Inexistente XYZ')).toBeUndefined()
  })
})

describe('openDataProviderAvatar', () => {
  it('falls back to a globe for domains and to initials otherwise', () => {
    expect(openDataProviderAvatar('comparadolar.ar')).toEqual({
      alt: 'comparadolar.ar',
      icon: 'i-lucide-globe',
    })
    expect(openDataProviderAvatar('Proveedor Inexistente XYZ')).toEqual({
      alt: 'Proveedor Inexistente XYZ',
    })
    expect(openDataProviderAvatar('Banco Nación').src).toBeTruthy()
  })
})

describe('openDataCategoryIconUrl', () => {
  it('maps canonical categories to section PNGs regardless of case and accents', () => {
    const cases: Array<[string, string]> = [
      ['Plazo Fijo', 'safe.png'],
      ['PF UVA pago periódico', 'safe.png'],
      ['PF UVA precancelable', 'safe.png'],
      ['Plazo Fijo USD', 'dolar.png'],
      ['Cuenta Remunerada', 'wallet.png'],
      ['Frascos', 'wallet.png'],
      ['Billetera USD', 'dolar.png'],
      ['Money Market', 'fondos.png'],
      ['Retorno Total', 'fondos.png'],
      ['Criptomonedas', 'bitcoin.png'],
      ['Criptopesos', 'criptopesos.png'],
      ['Brokers', 'brokers.png'],
      ['Comisiones de cobro', 'cobros.png'],
      ['Remesas', 'dolar-baja.png'],
      ['FAL', 'fal.png'],
      ['Página de entidad', 'ahorro.png'],
    ]
    for (const [category, file] of cases) {
      expect(openDataCategoryIconUrl(category)).toBe(`/assets/icons/${file}`)
    }
    expect(openDataCategoryIconUrl('retorno total')).toBe(openDataCategoryIconUrl('Retorno Total'))
  })

  it('appends the content hash when a version is known', () => {
    expect(openDataCategoryIconUrl('Billetera', { 'wallet.png': 'abc123' })).toBe(
      '/assets/icons/wallet.png?v=abc123',
    )
  })

  it('uses the site logo for categories without a section', () => {
    for (const category of [
      'Página Amiga',
      'Sponsors y recursos externos',
      'Otros enlaces',
      'Sin clasificar (histórico)',
    ]) {
      expect(openDataCategoryIconUrl(category)).toBe(OPEN_DATA_FALLBACK_CATEGORY_ICON)
    }
  })

  it('only references icon files that exist', () => {
    const files = readdirSync(join(process.cwd(), 'public', 'assets', 'icons'))
    for (const category of [
      'Billetera',
      'Billetera USD',
      'Plazo Fijo',
      'Money Market',
      'Criptomonedas',
      'Criptopesos',
      'Brokers',
      'Comisiones de cobro',
      'Remesas',
      'FAL',
      'Página de entidad',
    ]) {
      expect(files).toContain(openDataCategoryIconFile(category))
    }
    expect(files).toContain(OPEN_DATA_ALL_CATEGORIES_ICON_FILE)
    expect(existsSync(join(process.cwd(), 'public', OPEN_DATA_FALLBACK_CATEGORY_ICON))).toBe(true)
  })
})
