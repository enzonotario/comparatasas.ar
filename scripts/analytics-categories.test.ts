import { describe, expect, it } from 'vitest'
import { ANALYTICS_CATEGORY, sectionForCategory } from '../app/lib/analytics-categories'
import {
  CATEGORY,
  CRIPTOPESO_TOKENS,
  categoryForPage,
  getCategoryForProvider,
  inferCategory,
  normalizeCategory,
  resolveCategory,
} from './analytics-categories'

describe('normalizeCategory', () => {
  it('returns undefined when there is no category', () => {
    expect(normalizeCategory('')).toBeUndefined()
    expect(normalizeCategory('(not set)')).toBeUndefined()
  })

  it('merges case and spacing variants into the canonical label', () => {
    expect(normalizeCategory('Retorno total')).toBe('Retorno Total')
    expect(normalizeCategory('Retorno Total')).toBe('Retorno Total')
    expect(normalizeCategory('renta variable')).toBe('Renta Variable')
    expect(normalizeCategory('rentavariable')).toBe('Renta Variable')
    expect(normalizeCategory('cuentaremunerada')).toBe('Cuenta Remunerada')
    expect(normalizeCategory('CUENTA REMUNERADA USD')).toBe('Cuenta Remunerada USD')
    expect(normalizeCategory('billetera usd')).toBe('Billetera USD')
    expect(normalizeCategory('fund')).toBe('Money Market')
  })

  it('merges every fixed-term variant', () => {
    expect(normalizeCategory('plazo fijo tradicional')).toBe(CATEGORY.plazoFijo)
    expect(normalizeCategory('Plazo fijo tradicional')).toBe(CATEGORY.plazoFijo)
    expect(normalizeCategory('Plazo fijo · 30 días')).toBe(CATEGORY.plazoFijo)
    expect(normalizeCategory('plazofijo30d')).toBe(CATEGORY.plazoFijo)
    expect(normalizeCategory('Plazo fijo USD · 60 días')).toBe(CATEGORY.plazoFijoUsd)
    expect(normalizeCategory('PF UVA precancelable')).toBe(CATEGORY.pfUvaPrecancelable)
    expect(normalizeCategory('pf uva pago periodico')).toBe(CATEGORY.pfUvaPagoPeriodico)
    expect(normalizeCategory('PF UVA pago periódico')).toBe(CATEGORY.pfUvaPagoPeriodico)
  })

  it('maps criptopeso tokens and crypto content types', () => {
    for (const token of CRIPTOPESO_TOKENS) {
      expect(normalizeCategory(token)).toBe(CATEGORY.criptopesos)
    }
    expect(normalizeCategory('ARGT')).toBe(CATEGORY.criptopesos)
    expect(normalizeCategory('criptopeso')).toBe(CATEGORY.criptopesos)
    expect(normalizeCategory('crypto-btc')).toBe(CATEGORY.criptomonedas)
    expect(normalizeCategory('exchange-card')).toBe(CATEGORY.criptomonedas)
    expect(normalizeCategory('USDT')).toBe(CATEGORY.criptomonedas)
  })

  it('resolves generic button/link clicks by section', () => {
    expect(normalizeCategory('button', 'entidades-detalle')).toBe('Página de entidad')
    expect(normalizeCategory('link', 'fal')).toBe('FAL')
    expect(normalizeCategory('link', 'comisiones-cobro')).toBe('Comisiones de cobro')
    expect(normalizeCategory('link', 'comisiones-brokers')).toBe('Brokers')
    expect(normalizeCategory('link', 'remesas')).toBe('Remesas')
    expect(normalizeCategory('link', 'contado-cuotas')).toBe('Contado vs Cuotas')
    expect(normalizeCategory('link', 'prestamos-personales')).toBe('Préstamos Personales')
    expect(normalizeCategory('link', 'desconocida')).toBeUndefined()
    expect(normalizeCategory('link')).toBeUndefined()
  })

  it('keeps unknown labels unchanged', () => {
    expect(normalizeCategory('PyMEs')).toBe('PyMEs')
    expect(normalizeCategory('Algo nuevo')).toBe('Algo nuevo')
  })
})

describe('getCategoryForProvider', () => {
  it('ignores case and punctuation in provider names', () => {
    expect(getCategoryForProvider('CapyFi')).toBe(CATEGORY.billetera)
    expect(getCategoryForProvider('capyfi')).toBe(CATEGORY.billetera)
    expect(getCategoryForProvider('Banco Nación')).toBe(CATEGORY.cuentaRemunerada)
    expect(getCategoryForProvider('banco nacion')).toBe(CATEGORY.cuentaRemunerada)
  })

  it('classifies the main legacy providers', () => {
    expect(getCategoryForProvider('Banco Meridian')).toBe(CATEGORY.plazoFijo)
    expect(getCategoryForProvider('Nexo')).toBe(CATEGORY.criptomonedas)
    expect(getCategoryForProvider('Global66')).toBe(CATEGORY.remesas)
    expect(getCategoryForProvider('Viumi')).toBe(CATEGORY.comisionesCobro)
    expect(getCategoryForProvider('PPI')).toBe(CATEGORY.brokers)
    expect(getCategoryForProvider('comparadolar.ar')).toBe(CATEGORY.paginaAmiga)
    expect(getCategoryForProvider('Cafecito')).toBe(CATEGORY.sponsors)
  })

  it('falls back to the unclassified historical bucket', () => {
    expect(getCategoryForProvider('Enlace acortado (histórico)')).toBe('Sin clasificar (histórico)')
  })
})

describe('resolveCategory', () => {
  it('prefers the content type of provider_click events', () => {
    expect(
      resolveCategory({
        eventName: 'provider_click',
        contentType: 'plazo fijo tradicional',
        section: 'plazos-fijos-rates-table',
        providerName: 'Banco Nación',
      }),
    ).toBe(CATEGORY.plazoFijo)
  })

  it('infers legacy clicks from the provider', () => {
    expect(
      resolveCategory({ eventName: 'click', contentType: '(not set)', providerName: 'Ualá' }),
    ).toBe(CATEGORY.cuentaRemunerada)
  })

  it('classifies sponsor clicks by the provider, ignoring the page of the banner', () => {
    expect(
      resolveCategory({
        eventName: 'sponsor_click',
        providerName: 'ARQ',
        pagePath: '/plazos-fijos',
      }),
    ).toBe(CATEGORY.remesas)
    expect(resolveCategory({ eventName: 'sponsor_click', providerName: 'Arqfinance' })).toBe(
      CATEGORY.remesas,
    )
  })

  it('keeps unknown sponsor clicks in the sponsors bucket', () => {
    expect(resolveCategory({ eventName: 'sponsor_click', providerName: 'Unknown Sponsor' })).toBe(
      CATEGORY.sponsors,
    )
  })

  it('keeps ARQ (formerly DolarApp) in Remesas under any of its names and pages', () => {
    for (const name of ['ARQ', 'DolarApp', 'dolarapp', 'DolarApi', 'dolarapi', 'Arqfinance']) {
      expect(getCategoryForProvider(name), name).toBe(CATEGORY.remesas)
    }
    expect(inferCategory('ARQ', '/fondos')).toBe(CATEGORY.remesas)
    expect(inferCategory('ARQ', '/remesas')).toBe(CATEGORY.remesas)
  })

  it('falls back to the provider when provider_click has no content type', () => {
    expect(
      resolveCategory({ eventName: 'provider_click', contentType: '', providerName: 'Belo' }),
    ).toBe(CATEGORY.billetera)
  })

  it('infers from the provider when a generic link comes from an unmapped section', () => {
    expect(
      resolveCategory({
        eventName: 'provider_click',
        contentType: 'link',
        section: 'funds-list',
        providerName: 'Carrefour Banco',
      }),
    ).toBe(CATEGORY.cuentaRemunerada)
    expect(
      resolveCategory({
        eventName: 'provider_click',
        contentType: 'link',
        section: 'fal',
        providerName: 'Carrefour Banco',
      }),
    ).toBe(CATEGORY.fal)
  })
})

describe('categories emitted by the app', () => {
  it('normalize to themselves, so tracking and the generator cannot drift', () => {
    for (const category of Object.values(ANALYTICS_CATEGORY)) {
      expect(normalizeCategory(category)).toBe(category)
    }
  })

  it('cover the explicit contentType of every tracking call site', () => {
    const emitted = [
      ANALYTICS_CATEGORY.paginaEntidad,
      ANALYTICS_CATEGORY.fal,
      ANALYTICS_CATEGORY.remesas,
      ANALYTICS_CATEGORY.comisionesCobro,
      ANALYTICS_CATEGORY.brokers,
      ANALYTICS_CATEGORY.plazoFijo,
      ANALYTICS_CATEGORY.plazoFijoUsd,
      ANALYTICS_CATEGORY.criptopesos,
      ANALYTICS_CATEGORY.criptomonedas,
      ANALYTICS_CATEGORY.contadoCuotas,
      ANALYTICS_CATEGORY.prestamosPersonales,
      ANALYTICS_CATEGORY.fondos,
      ANALYTICS_CATEGORY.sponsors,
    ]
    for (const category of emitted) {
      expect(
        resolveCategory({ eventName: 'provider_click', contentType: category, providerName: 'X' }),
      ).toBe(category)
    }
  })
})

describe('USD fixed-term clicks', () => {
  it('resolve to the USD section', () => {
    const category = resolveCategory({
      eventName: 'provider_click',
      contentType: ANALYTICS_CATEGORY.plazoFijoUsd,
      section: 'plazos-fijos-rates-table',
      providerName: 'Banco Galicia',
    })
    expect(category).toBe(ANALYTICS_CATEGORY.plazoFijoUsd)
    expect(sectionForCategory(category)).toBe('usd')
  })
})

describe('categoryForPage', () => {
  it('uses the product of single-product pages', () => {
    expect(categoryForPage('/remesas', CATEGORY.sinClasificar)).toBe(CATEGORY.remesas)
    expect(categoryForPage('/criptomonedas', CATEGORY.billetera)).toBe(CATEGORY.criptomonedas)
    expect(categoryForPage('/contado-cuotas', CATEGORY.sinClasificar)).toBe(CATEGORY.contadoCuotas)
    expect(categoryForPage('/prestamos-personales/bcra', CATEGORY.plazoFijo)).toBe(
      CATEGORY.prestamosPersonales,
    )
    expect(categoryForPage('/entidades/banco-galicia', CATEGORY.plazoFijo)).toBe(
      CATEGORY.paginaEntidad,
    )
  })

  it('splits plazos fijos pages by product', () => {
    expect(categoryForPage('/plazos-fijos', CATEGORY.cuentaRemunerada)).toBe(CATEGORY.plazoFijo)
    expect(categoryForPage('/plazos-fijos/uva-pago-periodico', CATEGORY.plazoFijo)).toBe(
      CATEGORY.pfUvaPagoPeriodico,
    )
    expect(categoryForPage('/usd/plazos-fijos', CATEGORY.plazoFijo)).toBe(CATEGORY.plazoFijoUsd)
  })

  it('keeps the provider category when a multi-product page lists it', () => {
    expect(categoryForPage('/', CATEGORY.billetera)).toBe(CATEGORY.billetera)
    expect(categoryForPage('/cuentas-billeteras', CATEGORY.moneyMarket)).toBe(CATEGORY.moneyMarket)
    expect(categoryForPage('/', CATEGORY.plazoFijo)).toBe(CATEGORY.cuentaRemunerada)
    expect(categoryForPage('/usd', CATEGORY.billetera)).toBe(CATEGORY.billeteraUsd)
    expect(categoryForPage('/usd', CATEGORY.cuentaRemunerada)).toBe(CATEGORY.cuentaRemuneradaUsd)
    expect(categoryForPage('/fondos/algun-fondo', CATEGORY.rentaFija)).toBe(CATEGORY.rentaFija)
    expect(categoryForPage('/fondos', CATEGORY.plazoFijo)).toBe(CATEGORY.fondos)
  })

  it('returns undefined for pages without a product', () => {
    expect(categoryForPage('/lecaps', CATEGORY.plazoFijo)).toBeUndefined()
    expect(categoryForPage('/metodologia', CATEGORY.sinClasificar)).toBeUndefined()
  })
})

describe('inferCategory', () => {
  it('falls back to the provider without a page (v1 rows)', () => {
    expect(inferCategory('Banco Galicia')).toBe(CATEGORY.plazoFijo)
    expect(inferCategory('Banco Galicia', '')).toBe(CATEGORY.plazoFijo)
    expect(inferCategory('Banco Galicia', '(not set)')).toBe(CATEGORY.plazoFijo)
  })

  it('prefers the page over the provider guess', () => {
    expect(inferCategory('Banco Galicia', '/prestamos-personales')).toBe(
      CATEGORY.prestamosPersonales,
    )
  })

  it('keeps friendly pages and sponsors regardless of the page', () => {
    expect(inferCategory('comparadolar.ar', '/remesas')).toBe(CATEGORY.paginaAmiga)
    expect(inferCategory('Cafecito', '/plazos-fijos')).toBe(CATEGORY.sponsors)
  })

  it('buckets unknown providers on pages without a product as other links', () => {
    expect(inferCategory('Desconocido', '/lecaps')).toBe(CATEGORY.otrosEnlaces)
    expect(inferCategory('Banco Galicia', '/lecaps')).toBe(CATEGORY.plazoFijo)
  })

  it('is used by resolveCategory for clicks without an explicit category', () => {
    expect(
      resolveCategory({ eventName: 'click', providerName: 'Lemon', pagePath: '/criptomonedas' }),
    ).toBe(CATEGORY.criptomonedas)
    expect(
      resolveCategory({
        eventName: 'provider_click',
        contentType: CATEGORY.brokers,
        providerName: 'Lemon',
        pagePath: '/criptomonedas',
      }),
    ).toBe(CATEGORY.brokers)
  })
})
