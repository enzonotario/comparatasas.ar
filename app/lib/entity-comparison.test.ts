import { describe, expect, it } from 'vitest'
import type { EntityCategoryKey, EntityProduct } from './entities-products'
import {
  buildComparison,
  countComparisonRows,
  filterComparison,
  getEntitySimilarity,
  parseComparedSlugs,
  rankSimilarEntities,
  suggestEntities,
  type ComparableEntity,
} from './entity-comparison'

function product(
  category: EntityCategoryKey,
  name: string,
  to: string,
  extra: Partial<EntityProduct> = {},
): EntityProduct {
  return { entitySlug: 'x', category, categoryLabel: category, product: name, to, ...extra }
}

const pf = (days: number, value: number) =>
  product('plazos-fijos', `Plazo fijo · ${days} días`, '/plazos-fijos', {
    value,
    metric: `TNA ${value * 100}%`,
  })
const fee = (name: string, amount?: number) =>
  product('comisiones-bancarias', name, '/comisiones-bancarias?producto=x', {
    amount,
    metric: amount === undefined ? undefined : `Mantenimiento: $ ${amount} / mes`,
  })
const account = (name: string, value: number) =>
  product('cuentas-remuneradas', name, '/cuentas-billeteras', {
    value,
    metric: `TNA ${value * 100}%`,
  })

const entity = (
  slug: string,
  products: EntityProduct[],
  type: ComparableEntity['type'] = 'banco',
): ComparableEntity => ({ slug, name: slug, type, products })

const rowsOf = (entities: ComparableEntity[]) =>
  buildComparison(entities).flatMap((section) => section.rows)

describe('similarity', () => {
  const current = entity('a', [pf(30, 0.2), fee('Tarjeta Gold', 1)])

  it('ranks by shared products and type, dropping entities with nothing in common', () => {
    const twin = entity('twin', [pf(30, 0.3), fee('Tarjeta Gold', 2)])
    const partial = entity('partial', [pf(60, 0.3)])
    const wallet = entity('wallet', [account('W', 0.3)], 'billetera')

    expect(getEntitySimilarity(current, twin)).toBeCloseTo(1)
    expect(getEntitySimilarity(current, wallet)).toBe(0)
    expect(
      rankSimilarEntities(current, [current, wallet, partial, twin]).map((r) => r.entity.slug),
    ).toEqual(['twin', 'partial'])
  })

  it('does not suggest a same-type entity without shared categories', () => {
    expect(getEntitySimilarity(current, entity('b', [account('B', 0.2)]))).toBe(0)
  })
})

describe('suggestEntities', () => {
  const ranked = Array.from({ length: 12 }, (_, index) => ({
    entity: entity(`e${index}`, []),
    score: 1 - index * 0.05,
  }))

  it('is deterministic per seed, varies between seeds and stays in the top 8', () => {
    expect(suggestEntities(ranked, { seed: 7 })).toEqual(suggestEntities(ranked, { seed: 7 }))
    const picks = new Set(
      Array.from({ length: 200 }, (_, seed) => suggestEntities(ranked, { seed })[0]),
    )
    expect(picks.size).toBe(8)
    expect(picks.has('e8')).toBe(false)
  })

  it('never repeats or returns excluded entities', () => {
    const picks = suggestEntities(ranked, { seed: 3, count: 2, exclude: ['e0', 'e1'] })
    expect(new Set(picks).size).toBe(2)
    expect(picks).not.toContain('e0')
    expect(suggestEntities([], { seed: 1 })).toEqual([])
  })
})

describe('parseComparedSlugs', () => {
  const valid = new Set(['a', 'b', 'c', 'd'])

  it('tells an absent param from an emptied one', () => {
    expect(parseComparedSlugs(undefined, 'a', valid)).toBeUndefined()
    expect(parseComparedSlugs('', 'a', valid)).toEqual([])
    expect(parseComparedSlugs(null, 'a', valid)).toEqual([])
  })

  it('ignores the current, unknown and repeated slugs and caps the list', () => {
    expect(parseComparedSlugs('a,zzz,b,B,c,d', 'a', valid)).toEqual(['b', 'c'])
  })
})

describe('buildComparison', () => {
  it('lines up standard products by term and moves the metric name to the row', () => {
    const rows = rowsOf([entity('a', [pf(90, 0.2)]), entity('b', [pf(30, 0.3), pf(90, 0.25)])])
    expect(rows.map((row) => row.label)).toEqual(['Plazo fijo · 30 días', 'Plazo fijo · 90 días'])
    expect(rows[0]).toMatchObject({ hint: 'TNA', coverage: 1 })
    expect(rows[0]!.cells).toEqual([
      { available: false, text: '—', best: false },
      { available: true, text: '30%', best: false },
    ])
    expect(rows[1]!.cells.map((cell) => cell.best)).toEqual([false, true])
  })

  it('sums up entity-specific products in one row', () => {
    const [row] = rowsOf([
      entity('a', [account('Plus 1', 0.2), account('Plus 2', 0.25)]),
      entity('b', [account('B', 0.1)]),
    ])
    expect(row).toMatchObject({ label: 'Mejor TNA', hint: undefined })
    expect(row!.cells[0]).toEqual({ available: true, text: '25%', detail: 'Plus 2', best: true })
  })

  it('marks the cheapest fee, and none when tied or without amounts', () => {
    const best = (a?: number, b?: number) =>
      rowsOf([
        entity('a', [fee('Tarjeta Gold', a)]),
        entity('b', [fee('Tarjeta Gold', b)]),
      ])[0]!.cells.map((cell) => cell.best)
    expect(best(100, 0)).toEqual([false, true])
    expect(best(100, 100)).toEqual([false, false])
    expect(best(100, undefined)).toEqual([false, false])
  })

  it('tells a fee that does not apply from a product without a number', () => {
    const rows = rowsOf([
      entity('a', [fee('Tarjeta Gold'), product('fal', 'Plan', '/fal')]),
      entity('b', []),
    ])
    expect(rows.map((row) => row.cells[0]!.text)).toEqual(['N/A', 'Sí'])
  })

  it('keeps dollar funds apart from peso funds', () => {
    const fund = (category: 'fondos' | 'usd', value: number) =>
      product(category, 'F', '/fondos/f', { value, metric: `TNA ${value}` })
    const sections = buildComparison([entity('a', [fund('fondos', 0.2), fund('usd', 0.02)])])
    expect(sections.map((section) => section.key)).toEqual(['fondos', 'usd'])
  })

  it('filters rows without a counterpart', () => {
    const sections = buildComparison([
      entity('a', [pf(30, 0.2), fee('Tarjeta Gold', 1)]),
      entity('b', [pf(30, 0.2)]),
    ])
    expect(countComparisonRows(sections)).toBe(2)
    expect(filterComparison(sections).map((section) => section.key)).toEqual(['plazos-fijos'])
  })
})
