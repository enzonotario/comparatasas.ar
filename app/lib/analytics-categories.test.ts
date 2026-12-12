import { describe, expect, it } from 'vitest'
import {
  ANALYTICS_CATEGORY,
  ANALYTICS_SECTIONS,
  CATEGORY_SECTION,
  analyticsSectionIcon,
  analyticsForTypeLabel,
  analyticsSectionLabel,
  sectionForCategory,
} from './analytics-categories'
import { TRAFFIC_SECTIONS } from './traffic-sections'

describe('CATEGORY_SECTION', () => {
  it('maps every canonical category to a known section', () => {
    for (const category of Object.values(ANALYTICS_CATEGORY)) {
      const section = CATEGORY_SECTION[category]
      expect(section, category).toBeDefined()
      expect(ANALYTICS_SECTIONS, category).toHaveProperty(section)
      expect(sectionForCategory(category)).toBe(section)
    }
  })

  it('groups accounts and wallets into one section, as on /cuentas-billeteras', () => {
    expect(sectionForCategory(ANALYTICS_CATEGORY.cuentaRemunerada)).toBe('cuentas-billeteras')
    expect(sectionForCategory(ANALYTICS_CATEGORY.billetera)).toBe('cuentas-billeteras')
    expect(sectionForCategory(ANALYTICS_CATEGORY.frascos)).toBe('cuentas-billeteras')
  })

  it('groups the USD variants under /usd and PF UVA under /plazos-fijos', () => {
    expect(sectionForCategory(ANALYTICS_CATEGORY.cuentaRemuneradaUsd)).toBe('usd')
    expect(sectionForCategory(ANALYTICS_CATEGORY.billeteraUsd)).toBe('usd')
    expect(sectionForCategory(ANALYTICS_CATEGORY.plazoFijoUsd)).toBe('usd')
    expect(sectionForCategory(ANALYTICS_CATEGORY.pfUvaPrecancelable)).toBe('plazos-fijos')
    expect(sectionForCategory(ANALYTICS_CATEGORY.pfUvaPagoPeriodico)).toBe('plazos-fijos')
  })

  it('maps the simulator and fund-detail categories to their pages', () => {
    expect(sectionForCategory(ANALYTICS_CATEGORY.contadoCuotas)).toBe('contado-cuotas')
    expect(sectionForCategory(ANALYTICS_CATEGORY.prestamosPersonales)).toBe('prestamos-personales')
    expect(sectionForCategory(ANALYTICS_CATEGORY.fondos)).toBe('fondos')
  })

  it('uses the navigation labels and icons for site sections', () => {
    for (const [key, section] of Object.entries(ANALYTICS_SECTIONS)) {
      const nav = (TRAFFIC_SECTIONS as Record<string, { label: string; icon?: string }>)[key]
      if (!nav) continue
      expect(section.label).toBe(nav.label)
      expect(analyticsSectionIcon(key)).toBe(nav.icon)
    }
    expect(analyticsSectionLabel('cuentas-billeteras')).toBe('Cuentas y Billeteras')
  })

  it('normalizes case and accents, and buckets unknown categories', () => {
    expect(sectionForCategory('cuenta remunerada')).toBe('cuentas-billeteras')
    expect(sectionForCategory('PF UVA PAGO PERIODICO')).toBe('plazos-fijos')
    expect(sectionForCategory('Pymes')).toBe('fondos')
    expect(sectionForCategory('algo nuevo')).toBe('otros-enlaces')
  })
})

describe('analyticsForTypeLabel', () => {
  it('sends labels that are already categories unchanged, without detail', () => {
    expect(analyticsForTypeLabel('Money Market')).toEqual({ category: 'Money Market' })
    expect(analyticsForTypeLabel('Cuenta Remunerada')).toEqual({ category: 'Cuenta Remunerada' })
    expect(analyticsForTypeLabel('PF UVA precancelable')).toEqual({
      category: ANALYTICS_CATEGORY.pfUvaPrecancelable,
    })
  })

  it('maps fixed-term labels and keeps the term as detail', () => {
    expect(analyticsForTypeLabel('Plazo fijo · 30 días')).toEqual({
      category: ANALYTICS_CATEGORY.plazoFijo,
      detail: 'Plazo fijo · 30 días',
    })
    expect(analyticsForTypeLabel('Plazo fijo USD · 60 días')).toEqual({
      category: ANALYTICS_CATEGORY.plazoFijoUsd,
      detail: 'Plazo fijo USD · 60 días',
    })
  })

  it('sends other fund types as the fund category with the type as detail', () => {
    expect(analyticsForTypeLabel('PyMEs')).toEqual({
      category: ANALYTICS_CATEGORY.fondos,
      detail: 'PyMEs',
    })
    expect(analyticsForTypeLabel(undefined)).toEqual({ category: ANALYTICS_CATEGORY.fondos })
  })
})
