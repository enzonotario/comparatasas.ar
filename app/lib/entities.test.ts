import { describe, expect, it } from 'vitest'
import {
  ENTITIES,
  getEntityBySlug,
  getEntityLogo,
  normalizeEntityName,
  resolveEntitySlug,
} from './entities'

describe('normalizeEntityName', () => {
  it('strips accents, case, spacing and punctuation', () => {
    expect(normalizeEntityName('  Crédito Regional Compañía Financiera S.A.U. ')).toBe(
      'creditoregionalcompaniafinancierasau',
    )
  })
})

describe('resolveEntitySlug', () => {
  it('matches accent, case and spacing variants', () => {
    expect(resolveEntitySlug('Ualá')).toBe('uala')
    expect(resolveEntitySlug('UALA')).toBe('uala')
    expect(resolveEntitySlug('naranjax')).toBe('naranja-x')
    expect(resolveEntitySlug('NARANJA  X')).toBe('naranja-x')
    expect(resolveEntitySlug('Rava Bursatil')).toBe('rava')
  })

  it('groups product variants under the same entity', () => {
    expect(resolveEntitySlug('UALA PLUS 1')).toBe('uala')
    expect(resolveEntitySlug('UALA PLUS 2')).toBe('uala')
    expect(resolveEntitySlug('Ualá Bis')).toBe('uala')
    expect(resolveEntitySlug('BICA CUENTA POSITIVA 3')).toBe('banco-bica')
  })

  it('maps BCRA legal names to the bank', () => {
    expect(resolveEntitySlug('BANCO DE LA NACION ARGENTINA')).toBe('banco-nacion')
    expect(resolveEntitySlug('BRUBANK S.A.U.')).toBe('brubank')
    expect(resolveEntitySlug('BANCO DE GALICIA Y BUENOS AIRES S.A.')).toBe('banco-galicia')
    expect(resolveEntitySlug('BANCO DE LA PROVINCIA DE CORDOBA S.A.')).toBe('bancor')
  })

  it('keeps brokers apart from the bank with a similar name', () => {
    expect(resolveEntitySlug('Galicia')).toBe('banco-galicia')
    expect(resolveEntitySlug('Galicia Securities')).toBe('galicia-securities')
    expect(resolveEntitySlug('Wise')).toBe('wise')
    expect(resolveEntitySlug('Wise Capital')).toBe('wise-capital')
    expect(resolveEntitySlug('Ualá Fondos')).toBe('uala-fondos')
    expect(resolveEntitySlug('Ualintec')).toBe('uala-fondos')
  })

  it('returns undefined for unknown or empty names', () => {
    expect(resolveEntitySlug('Banco Inexistente')).toBeUndefined()
    expect(resolveEntitySlug('')).toBeUndefined()
    expect(resolveEntitySlug(null)).toBeUndefined()
  })
})

describe('BCRA bank fees names', () => {
  /** Legal names published in https://www.bcra.gob.ar/comisiones-cargos/ (December 2026). */
  const BCRA_NAMES = [
    'BANCO BBVA ARGENTINA S.A.',
    'BANCO BICA S.A.',
    'BANCO CMF S.A.',
    'BANCO COINAG S.A.',
    'BANCO COLUMBIA S.A.',
    'BANCO COMAFI SOCIEDAD ANONIMA',
    'BANCO CREDICOOP COOPERATIVO LIMITADO',
    'BANCO DE COMERCIO S.A.',
    'BANCO DE CORRIENTES S.A.',
    'BANCO DE FORMOSA S.A.',
    'BANCO DE GALICIA Y BUENOS AIRES S.A.',
    'BANCO DE LA CIUDAD DE BUENOS AIRES',
    'BANCO DE LA NACION ARGENTINA',
    'BANCO DE LA PAMPA SA',
    'BANCO DE LA PROVINCIA DE BUENOS AIRES',
    'BANCO DE LA PROVINCIA DE CORDOBA S.A.',
    'BANCO DE LA REPUBLICA ORIENTAL DEL URUGUAY',
    'BANCO DE SAN JUAN S.A.',
    'BANCO DE SANTA CRUZ S.A.',
    'BANCO DE SANTIAGO DEL ESTERO S.A.',
    'BANCO DE SERVICIOS FINANCIEROS CARREFOUR SAU',
    'BANCO DE SERVICIOS Y TRANSACCIONES SAU',
    'BANCO DE VALORES S.A.',
    'BANCO DEL CHUBUT S.A.',
    'BANCO DEL SOL S.A.',
    'BANCO DINO S.A.',
    'BANCO HIPOTECARIO S.A.',
    'BANCO INDUSTRIAL S.A.',
    'BANCO JULIO SOCIEDAD ANONIMA',
    'BANCO MACRO S.A.',
    'BANCO MARIVA S.A.',
    'BANCO MASVENTAS S.A.',
    'BANCO MERIDIAN S.A.',
    'BANCO MUNICIPAL DE ROSARIO',
    'BANCO PATAGONIA S.A.',
    'BANCO PIANO S.A.',
    'BANCO PROVINCIA DE TIERRA DEL FUEGO',
    'BANCO PROVINCIA DEL NEUQUÉN SOCIEDAD ANÓNIMA',
    'BANCO RIOJA SOCIEDAD ANONIMA UNIPERSONAL',
    'BANCO ROELA S.A.',
    'BANCO SAENZ S.A.',
    'BANCO SANTANDER ARGENTINA S.A.',
    'BANCO SUCREDITO REGIONAL S.A.U.',
    'BANCO SUPERVIELLE S.A.',
    'BANCO VOII S.A.',
    'BIBANK S.A.',
    'BRUBANK S.A.U.',
    'COMPAÑIA FINANCIERA ARGENTINA S.A.',
    'INDUSTRIAL AND COMMERCIAL BANK OF CHINA (ARGENTINA) S.A.U.',
    'MONTEMAR COMPAÑIA FINANCIERA S.A.',
    'NARANJA DIGITAL COMPAÑÍA FINANCIERA S.A.U.',
    'NUEVO BANCO DE ENTRE RÍOS S.A.',
    'NUEVO BANCO DE SANTA FE SOCIEDAD ANONIMA',
    'NUEVO BANCO DEL CHACO S. A.',
    'REBA COMPAÑIA FINANCIERA S.A.',
    'UALA BANK S.A.U.',
  ]

  it('all resolve, each legal name to its own entity', () => {
    const slugs = BCRA_NAMES.map((name) => resolveEntitySlug(name) ?? `unresolved: ${name}`)
    expect(slugs.filter((slug) => slug.startsWith('unresolved'))).toEqual([])
    expect(new Set(slugs).size).toBe(BCRA_NAMES.length)
  })

  it('have a logo, except Banco Sáenz (none available)', () => {
    const missing = BCRA_NAMES.filter((name) => {
      const entity = getEntityBySlug(resolveEntitySlug(name)!)!
      return !getEntityLogo(entity)
    })
    expect(missing).toEqual(['BANCO SAENZ S.A.'])
  })
})

describe('ENTITIES', () => {
  it('has unique slugs', () => {
    const slugs = ENTITIES.map((entity) => entity.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
  })

  it('never maps the same name to two entities', () => {
    const owners = new Map<string, string>()
    const conflicts: string[] = []
    for (const entity of ENTITIES) {
      const keys = new Set([entity.name, entity.slug, ...entity.aliases].map(normalizeEntityName))
      for (const key of keys) {
        const owner = owners.get(key)
        if (owner && owner !== entity.slug) conflicts.push(`${key}: ${owner} / ${entity.slug}`)
        owners.set(key, entity.slug)
      }
    }
    expect(conflicts).toEqual([])
  })

  it('finds entities by slug', () => {
    expect(getEntityBySlug('uala')?.name).toBe('Ualá')
    expect(getEntityBySlug('no-existe')).toBeUndefined()
  })
})
