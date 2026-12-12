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
  it('maps categories to section PNGs regardless of case and accents', () => {
    expect(openDataCategoryIconUrl('Plazo Fijo')).toBe('/assets/icons/safe.png')
    expect(openDataCategoryIconUrl('plazo fijo tradicional')).toBe('/assets/icons/safe.png')
    expect(openDataCategoryIconUrl('PF UVA pago periódico')).toBe('/assets/icons/safe.png')
    expect(openDataCategoryIconUrl('Cuenta Remunerada')).toBe('/assets/icons/wallet.png')
    expect(openDataCategoryIconUrl('Money Market')).toBe('/assets/icons/fondos.png')
    expect(openDataCategoryIconUrl('Retorno Total')).toBe(openDataCategoryIconUrl('Retorno total'))
    expect(openDataCategoryIconUrl('wARS')).toBe('/assets/icons/criptopesos.png')
    expect(openDataCategoryIconUrl('Criptomonedas')).toBe('/assets/icons/bitcoin.png')
  })

  it('appends the content hash when a version is known', () => {
    expect(openDataCategoryIconUrl('Billetera', { 'wallet.png': 'abc123' })).toBe(
      '/assets/icons/wallet.png?v=abc123',
    )
  })

  it('uses the site logo for categories without a section', () => {
    expect(openDataCategoryIconUrl('Otro')).toBe(OPEN_DATA_FALLBACK_CATEGORY_ICON)
    expect(openDataCategoryIconUrl('Página Amiga')).toBe(OPEN_DATA_FALLBACK_CATEGORY_ICON)
  })

  it('only references icon files that exist', () => {
    const files = readdirSync(join(process.cwd(), 'public', 'assets', 'icons'))
    for (const category of [
      'Billetera',
      'Billetera USD',
      'Plazo Fijo',
      'Money Market',
      'Criptomonedas',
      'ARGt',
    ]) {
      expect(files).toContain(openDataCategoryIconFile(category))
    }
    expect(files).toContain(OPEN_DATA_ALL_CATEGORIES_ICON_FILE)
    expect(existsSync(join(process.cwd(), 'public', OPEN_DATA_FALLBACK_CATEGORY_ICON))).toBe(true)
  })
})
