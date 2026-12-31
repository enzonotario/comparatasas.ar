import type { Entity } from './entities'
import {
  ENTITY_DETAIL_SECTIONS,
  getEntityCategory,
  resolveEntityDetailSectionTo,
  type EntityDetailSectionKey,
  type EntityProduct,
} from './entities-products'
import { COMISIONES_BANCARIAS_PRODUCTOS } from './finance/comisiones-bancarias'

/** Entities shown side by side, including the one of the page. */
export const MAX_COMPARED = 3

/** Query param with the compared slugs (`?comparar=uala,reba`); empty = none. */
export const ENTITY_COMPARE_QUERY = 'comparar'

/** Candidates the random suggestion picks from. */
const SUGGESTION_POOL_SIZE = 8

export interface ComparableEntity {
  slug: string
  name: string
  type: Entity['type']
  products: EntityProduct[]
}

/**
 * Sections whose products are named by each entity (accounts, funds, loans).
 * Names do not line up between entities, so they collapse into one best-value row.
 */
const AGGREGATED_SECTIONS: Partial<Record<EntityDetailSectionKey, string>> = {
  cuentas: 'Mejor TNA',
  fondos: 'Mejor TNA',
  usd: 'Mejor TNA',
  criptopesos: 'Mejor TNA',
  fal: 'Menor comisión',
  'prestamos-personales': 'Menor TNA',
}

const bankProductOrder = new Map<string, number>(
  COMISIONES_BANCARIAS_PRODUCTOS.map((product, index) => [product.nombre, index]),
)

const sectionByTo = new Map<string, (typeof ENTITY_DETAIL_SECTIONS)[number]>(
  ENTITY_DETAIL_SECTIONS.map((section) => [section.to, section]),
)

function getSection(product: EntityProduct) {
  // USD funds link to /fondos/:slug, but their TNA is not comparable with peso funds.
  const to =
    product.category === 'usd' && product.to.startsWith('/fondos')
      ? '/usd'
      : resolveEntityDetailSectionTo(product.to)
  return sectionByTo.get(to)
}

/** Keys of products with a name shared across entities (`plazos-fijos|Plazo fijo · 30 días`). */
function getStandardKeys(products: EntityProduct[]): Set<string> {
  const keys = new Set<string>()
  for (const product of products) {
    const section = getSection(product)
    if (section && !AGGREGATED_SECTIONS[section.key]) keys.add(`${section.key}|${product.product}`)
  }
  return keys
}

function jaccard(a: Set<string>, b: Set<string>): number {
  const shared = [...a].filter((item) => b.has(item)).length
  const union = a.size + b.size - shared
  return union ? shared / union : 0
}

/** 0–1 by shared categories, shared products and entity type; 0 without shared categories. */
export function getEntitySimilarity(a: ComparableEntity, b: ComparableEntity): number {
  const categories = jaccard(
    new Set(a.products.map((product) => product.category)),
    new Set(b.products.map((product) => product.category)),
  )
  if (!categories) return 0
  return (
    0.5 * categories +
    0.3 * jaccard(getStandardKeys(a.products), getStandardKeys(b.products)) +
    (a.type === b.type ? 0.2 : 0)
  )
}

export interface RankedEntity<T extends ComparableEntity = ComparableEntity> {
  entity: T
  score: number
}

/** Entities sharing at least one category with `current`, most similar first. */
export function rankSimilarEntities<T extends ComparableEntity>(
  current: ComparableEntity,
  entities: readonly T[],
): RankedEntity<T>[] {
  return entities
    .filter((entity) => entity.slug !== current.slug)
    .map((entity) => ({ entity, score: getEntitySimilarity(current, entity) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.entity.slug.localeCompare(b.entity.slug))
}

/** Small deterministic generator (mulberry32), so SSR and hydration pick the same entities. */
function createRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Random pick among the most similar entities; closer ones are more likely. */
export function suggestEntities(
  ranked: readonly RankedEntity[],
  { seed, count = 1, exclude = [] }: { seed: number; count?: number; exclude?: readonly string[] },
): string[] {
  const random = createRandom(seed)
  const pool = ranked
    .filter(({ entity }) => !exclude.includes(entity.slug))
    .slice(0, SUGGESTION_POOL_SIZE)
  const picked: string[] = []

  while (picked.length < count && pool.length) {
    const total = pool.reduce((sum, { score }) => sum + score ** 2, 0)
    let target = random() * total
    let index = pool.findIndex(({ score }) => (target -= score ** 2) < 0)
    if (index === -1) index = pool.length - 1
    picked.push(pool.splice(index, 1)[0]!.entity.slug)
  }
  return picked
}

/**
 * Slugs from the query param. `undefined` when the param is absent (use the
 * suggestion); an empty list when the user removed every entity.
 */
export function parseComparedSlugs(
  value: unknown,
  currentSlug: string,
  validSlugs: ReadonlySet<string>,
): string[] | undefined {
  const raw = Array.isArray(value) ? value[0] : value
  if (raw === undefined) return undefined
  const slugs = String(raw ?? '')
    .split(',')
    .map((slug) => slug.trim().toLowerCase())
    .filter((slug) => slug !== currentSlug && validSlugs.has(slug))
  return [...new Set(slugs)].slice(0, MAX_COMPARED - 1)
}

export interface ComparisonCell {
  /** False when the entity does not have the product. */
  available: boolean
  text: string
  /** Product name, when the row sums up products named by each entity. */
  detail?: string
  best: boolean
}

export interface ComparisonRow {
  key: string
  label: string
  /** What the cells measure, e.g. `TNA` or `Mantenimiento`. */
  hint?: string
  cells: ComparisonCell[]
  /** Entities that have the product. */
  coverage: number
}

export interface ComparisonSection {
  key: EntityDetailSectionKey
  label: string
  to: string
  rows: ComparisonRow[]
}

function getComparableValue(product: EntityProduct | undefined): number | undefined {
  const value = product?.amount ?? product?.value
  return value != null && Number.isFinite(value) ? value : undefined
}

function isHigherBetter(product: EntityProduct): boolean {
  return getEntityCategory(product.category)?.direction === 'higher'
}

function pickBest(products: EntityProduct[]): EntityProduct | undefined {
  let best: EntityProduct | undefined
  for (const product of products) {
    const value = getComparableValue(product)
    const current = getComparableValue(best)
    if (!best || (value !== undefined && current === undefined)) best = product
    else if (value !== undefined && current !== undefined) {
      if (isHigherBetter(product) ? value > current : value < current) best = product
    }
  }
  return best
}

/** `Mantenimiento: $ 100` / `TNA 20%` → what is measured and its value. */
function splitMetric(metric: string): { hint?: string; text: string } {
  const match = metric.match(/^([^:]+): (.+)$/) ?? metric.match(/^(TNA|Comisión|Arancel) (.+)$/)
  if (!match) return { text: metric }
  const text = match[2]!
  return { hint: match[1], text: text.charAt(0).toUpperCase() + text.slice(1) }
}

function getRowOrder(sectionKey: EntityDetailSectionKey, label: string): number {
  if (sectionKey === 'comisiones-bancarias') return bankProductOrder.get(label) ?? Infinity
  if (label.endsWith('1 año')) return 365
  const days = label.match(/(\d+)(?:–\d+)? días$/)
  return days ? Number(days[1]) : 0
}

/** Rows to show side by side, grouped and sorted like the entity detail page. */
export function buildComparison(entities: readonly ComparableEntity[]): ComparisonSection[] {
  const rowsBySection = new Map<EntityDetailSectionKey, Map<string, EntityProduct[][]>>()

  entities.forEach((entity, index) => {
    for (const product of entity.products) {
      const section = getSection(product)
      if (!section) continue
      const label = AGGREGATED_SECTIONS[section.key] ?? product.product
      const rows = rowsBySection.get(section.key) ?? new Map<string, EntityProduct[][]>()
      const row = rows.get(label) ?? entities.map(() => [])
      row[index]!.push(product)
      rows.set(label, row)
      rowsBySection.set(section.key, rows)
    }
  })

  return ENTITY_DETAIL_SECTIONS.flatMap((section) => {
    const rows = rowsBySection.get(section.key)
    if (!rows) return []
    const aggregated = Boolean(AGGREGATED_SECTIONS[section.key])

    return {
      key: section.key,
      label: section.label,
      to: section.to,
      rows: [...rows]
        .map(([label, productsByEntity]) =>
          buildRow(section.key, label, productsByEntity.map(pickBest), aggregated),
        )
        .sort((a, b) => getRowOrder(section.key, a.label) - getRowOrder(section.key, b.label) || 0),
    }
  })
}

function buildRow(
  sectionKey: EntityDetailSectionKey,
  label: string,
  products: Array<EntityProduct | undefined>,
  aggregated: boolean,
): ComparisonRow {
  const values = products
    .map(getComparableValue)
    .filter((value): value is number => value !== undefined)
  const differs = values.some((value) => value !== values[0])
  const sample = products.find((product) => product !== undefined)
  const bestValue =
    differs && sample
      ? isHigherBetter(sample)
        ? Math.max(...values)
        : Math.min(...values)
      : undefined
  const metrics = products.map((product) =>
    product?.metric ? splitMetric(product.metric) : undefined,
  )

  return {
    key: `${sectionKey}|${label}`,
    label,
    hint: aggregated ? undefined : metrics.find((metric) => metric?.hint)?.hint,
    coverage: products.filter(Boolean).length,
    cells: products.map((product, index) => {
      if (!product) return { available: false, text: '—', best: false }
      return {
        available: true,
        // Banks report fees that do not apply; other products just lack a number.
        text: metrics[index]?.text ?? (product.category === 'comisiones-bancarias' ? 'N/A' : 'Sí'),
        ...(aggregated ? { detail: product.product } : {}),
        best: bestValue !== undefined && getComparableValue(product) === bestValue,
      }
    }),
  }
}

/** Keeps the rows at least `minCoverage` entities have, dropping empty sections. */
export function filterComparison(
  sections: readonly ComparisonSection[],
  minCoverage = 2,
): ComparisonSection[] {
  return sections
    .map((section) => ({
      ...section,
      rows: section.rows.filter((row) => row.coverage >= minCoverage),
    }))
    .filter((section) => section.rows.length > 0)
}

export function countComparisonRows(sections: readonly ComparisonSection[]): number {
  return sections.reduce((total, section) => total + section.rows.length, 0)
}
