import { describe, expect, it } from 'vitest'
import {
  buildEntitySearchItems,
  filterBySearchTokens,
  normalizeSearchText,
  sortByPriorityMap,
} from './global-search'

const plazosFijos = [
  { id: 'plazos-fijos-tradicional', label: 'Plazo Fijo / Tradicional (30+ días)', suffix: 'Plazos Fijos' },
  { id: 'plazos-fijos-dolares', label: 'Plazo Fijo / En dólares', suffix: 'Plazos Fijos' },
  { id: 'plazos-fijos-uva-precancelable', label: 'Plazo Fijo / UVA precancelable', suffix: 'Plazos Fijos' },
  {
    id: 'plazos-fijos-uva-pago-periodico',
    label: 'Plazo Fijo / UVA pago periódico',
    suffix: 'Plazos Fijos',
  },
]

const priority = {
  'plazos-fijos-tradicional': 0,
  'plazos-fijos-dolares': 1,
  'plazos-fijos-uva-precancelable': 2,
  'plazos-fijos-uva-pago-periodico': 3,
}

describe('normalizeSearchText', () => {
  it('quita acentos y pasa a minúsculas', () => {
    expect(normalizeSearchText('Periódico')).toBe('periodico')
  })
})

describe('filterBySearchTokens', () => {
  it('con "plazo fijo" devuelve los cuatro', () => {
    const ids = filterBySearchTokens('plazo fijo', plazosFijos).map((i) => i.id)
    expect(ids).toEqual([
      'plazos-fijos-tradicional',
      'plazos-fijos-dolares',
      'plazos-fijos-uva-precancelable',
      'plazos-fijos-uva-pago-periodico',
    ])
  })

  it('con "plazo fijo dolar" deja solo dólares', () => {
    const ids = filterBySearchTokens('plazo fijo dolar', plazosFijos).map((i) => i.id)
    expect(ids).toEqual(['plazos-fijos-dolares'])
  })

  it('con "plazo fijo t" deja solo tradicional', () => {
    const ids = filterBySearchTokens('plazo fijo t', plazosFijos).map((i) => i.id)
    expect(ids).toEqual(['plazos-fijos-tradicional'])
  })

  it('con "plazo fijo precanc" deja solo precancelable', () => {
    const ids = filterBySearchTokens('plazo fijo precanc', plazosFijos).map((i) => i.id)
    expect(ids).toEqual(['plazos-fijos-uva-precancelable'])
  })

  it('con "plazo fijo period" deja solo pago periódico (sin acento)', () => {
    const ids = filterBySearchTokens('plazo fijo period', plazosFijos).map((i) => i.id)
    expect(ids).toEqual(['plazos-fijos-uva-pago-periodico'])
  })

  it('respeta keywords', () => {
    const items = [
      { id: 'lecaps', label: 'LECAPs y BONCAPs', keywords: ['letras', 'boncap'] },
      { id: 'otros', label: 'Otra página' },
    ]
    expect(filterBySearchTokens('letras', items).map((i) => i.id)).toEqual(['lecaps'])
  })

  it('con "usd" encuentra inversiones y cauciones en dólares', () => {
    const items = [
      {
        id: 'usd',
        label: 'Inversiones en USD',
        suffix: 'Comparador',
        keywords: ['usd', 'dolar', 'dolares'],
      },
      {
        id: 'cauciones-usd',
        label: 'Cauciones en USD',
        suffix: 'Comparador',
        keywords: ['usd', 'dolar', 'dolares'],
      },
      {
        id: 'cauciones',
        label: 'Cauciones',
        suffix: 'Comparador',
        keywords: ['ars', 'pesos'],
      },
      {
        id: 'remesas',
        label: 'Remesas',
        suffix: 'Comparador',
        keywords: ['usd', 'dolar', 'dolares'],
      },
      { id: 'fondos', label: 'Fondos de Inversión', suffix: 'Comparador' },
    ]
    expect(filterBySearchTokens('usd', items).map((i) => i.id)).toEqual([
      'usd',
      'cauciones-usd',
      'remesas',
    ])
  })
})

describe('sortByPriorityMap', () => {
  it('ordena plazos fijos por prioridad canónica', () => {
    const shuffled = [plazosFijos[2], plazosFijos[0], plazosFijos[3], plazosFijos[1]]
    const ids = sortByPriorityMap(shuffled, priority).map((i) => i.id)
    expect(ids).toEqual([
      'plazos-fijos-tradicional',
      'plazos-fijos-dolares',
      'plazos-fijos-uva-precancelable',
      'plazos-fijos-uva-pago-periodico',
    ])
  })
})

describe('buildEntitySearchItems', () => {
  const entities = [
    {
      slug: 'uala',
      name: 'Ualá',
      type: 'billetera',
      aliases: ['UALA PLUS', 'UALA PLUS 2'],
    },
    {
      slug: 'brubank',
      name: 'Brubank',
      type: 'banco',
      aliases: ['Bru'],
    },
  ]
  const typeLabels = { billetera: 'Billetera', banco: 'Banco' }
  const items = buildEntitySearchItems(entities, typeLabels)

  it('arma un ítem por entidad con ruta a /entidades/:slug', () => {
    expect(items).toEqual([
      {
        id: 'entidad-uala',
        label: 'Ualá',
        suffix: 'Billetera',
        keywords: ['UALA PLUS', 'UALA PLUS 2'],
        icon: 'i-lucide-building-2',
        to: '/entidades/uala',
      },
      {
        id: 'entidad-brubank',
        label: 'Brubank',
        suffix: 'Banco',
        keywords: ['Bru'],
        icon: 'i-lucide-building-2',
        to: '/entidades/brubank',
      },
    ])
  })

  it('permite encontrar Ualá escribiendo "uala"', () => {
    expect(filterBySearchTokens('uala', items).map((i) => i.id)).toEqual(['entidad-uala'])
  })

  it('permite encontrar Ualá por alias de producto', () => {
    expect(filterBySearchTokens('uala plus 2', items).map((i) => i.id)).toEqual(['entidad-uala'])
  })
})
