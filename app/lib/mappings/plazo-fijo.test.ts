import { describe, expect, it } from 'vitest'
import {
  dedupePlazoFijoEntities,
  getPlazoFijoLogo,
  getPlazoFijoShortName,
  getPlazoFijoUrl,
} from './plazo-fijo'

describe('getPlazoFijoShortName', () => {
  it('returns the short name for a known bank', () => {
    expect(getPlazoFijoShortName('UALA')).toBe('Ualá')
    expect(getPlazoFijoShortName('Cocos')).toBe('Cocos')
    expect(getPlazoFijoLogo('Cocos')).toContain('cocos.png')
    expect(getPlazoFijoUrl('Cocos')).toContain('cocos.capital')
  })

  it('maps the BCRA names published by the API', () => {
    expect(getPlazoFijoShortName('BANCO DE GALICIA Y BUENOS AIRES S.A.')).toBe('Banco Galicia')
    expect(getPlazoFijoLogo('BANCO DE GALICIA Y BUENOS AIRES S.A.')).toContain('banco-galicia.png')
    expect(getPlazoFijoShortName('BANCO PROVINCIA DE TIERRA DEL FUEGO')).toBe(
      'Banco Tierra del Fuego',
    )
    expect(getPlazoFijoLogo('BANCO PROVINCIA DE TIERRA DEL FUEGO')).toContain(
      'banco-tierra-del-fuego.png',
    )
    expect(getPlazoFijoShortName('BANCO PATAGONIA S.A.')).toBe('Banco Patagonia')
    expect(getPlazoFijoLogo('BANCO DE COMERCIO S.A.')).toContain('banco-de-comercio.png')
    expect(getPlazoFijoLogo('Banco de Comercio')).toBe(getPlazoFijoLogo('BANCO DE COMERCIO S.A.'))
  })

  it('does not throw when the API row has no entidad', () => {
    expect(getPlazoFijoShortName(undefined as unknown as string)).toBe('')
    expect(getPlazoFijoLogo(undefined as unknown as string)).toBeUndefined()
    expect(getPlazoFijoUrl(undefined as unknown as string)).toBeUndefined()
  })
})

describe('dedupePlazoFijoEntities', () => {
  it('keeps the first entry of each institution', () => {
    const items = [
      { entidad: 'BANCO DE COMERCIO S.A.' },
      { entidad: 'BANCO BICA S.A.' },
      { entidad: 'BANCO PROVINCIA DE TIERRA DEL FUEGO' },
      { entidad: 'Banco de Comercio' },
      { entidad: 'Banco Bica' },
      { entidad: 'Banco Tierra del Fuego' },
      { entidad: 'Banco Piano' },
    ]

    expect(dedupePlazoFijoEntities(items).map((item) => item.entidad)).toEqual([
      'BANCO DE COMERCIO S.A.',
      'BANCO BICA S.A.',
      'BANCO PROVINCIA DE TIERRA DEL FUEGO',
      'Banco Piano',
    ])
  })
})
