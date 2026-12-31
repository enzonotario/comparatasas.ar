import { ACCOUNT_HISTORY_PROVIDER_SLUGS, getProviderSlug } from '../composables/useAccountHistory'
import {
  getComisionesBrokersProductoPath,
  isValidComisionesBrokersProducto,
} from './comisiones-brokers-nav'
import { shouldShowCrypto } from './crypto-utils'
import { ENTITIES, resolveEntitySlug, type Entity } from './entities'
import {
  formatComisionBancaria,
  getComisionesBancariasPath,
  getConceptosDeProducto,
  getProductoNombre,
  type ComisionBancaria,
} from './finance/comisiones-bancarias'
import { formatProductoLabel } from './finance/comision-caucion-broker'
import {
  getComparatasasReturnPercent,
  getComparatasasTnaAndTea,
  hasComparatasasRendimientos,
  type FciComparatasasRendimientos,
} from './finance/fci-comparatasas-returns'
import { getFundDetailPath, normalizeFundSlug } from './funds-detail'
import { comparatasasFondos, getFundMapping, getFundMappingBySlug } from './mappings/funds'
import { getInstitutionShortName } from './mappings/institutions'
import {
  comparePlazoKeys,
  getMaxTnaForPlazoKey,
  getPlazoColumnLabel,
  getRootTnaDecimal,
  groupRatesByPlazoKey,
  mergeRootTnaFor30d,
  type PlazoFijoRateCell,
} from './plazo-fijo-rates'
import type { TasaPlazoFijo } from '../types/investments'

/**
 * Column groups of the entities table. Investments and financing show the best
 * rate of the entity; services only say whether the entity offers them, since
 * their products (fees, remittances) don't fit a single comparable value.
 */
export const ENTITY_CATEGORY_GROUPS = [
  { key: 'inversiones', label: 'Inversiones', showValue: true },
  { key: 'financiacion', label: 'Financiación', showValue: true },
  { key: 'servicios', label: 'Servicios', showValue: false },
] as const

export type EntityCategoryGroupKey = (typeof ENTITY_CATEGORY_GROUPS)[number]['key']

/**
 * `shortLabel` and `metricLabel` are used where space is tight (coverage table).
 * `direction` says which value is best: rates earned are `higher`, costs and
 * borrowing rates are `lower`.
 */
export const ENTITY_CATEGORIES = [
  {
    key: 'cuentas-remuneradas',
    group: 'inversiones',
    label: 'Cuentas remuneradas',
    shortLabel: 'Cuentas',
    metricLabel: 'TNA',
    direction: 'higher',
    to: '/cuentas-billeteras',
  },
  {
    key: 'plazos-fijos',
    group: 'inversiones',
    label: 'Plazos fijos',
    shortLabel: 'Plazo fijo',
    metricLabel: 'TNA',
    direction: 'higher',
    to: '/plazos-fijos',
  },
  {
    key: 'fondos',
    group: 'inversiones',
    label: 'Fondos comunes de inversión',
    shortLabel: 'FCI',
    metricLabel: 'TNA',
    direction: 'higher',
    to: '/fondos',
  },
  {
    key: 'usd',
    group: 'inversiones',
    label: 'Inversiones en USD',
    shortLabel: 'USD',
    metricLabel: 'TNA',
    direction: 'higher',
    to: '/usd',
  },
  {
    key: 'criptopesos',
    group: 'inversiones',
    label: 'Criptopesos',
    shortLabel: 'Criptopesos',
    metricLabel: 'TNA',
    direction: 'higher',
    to: '/criptopesos',
  },
  {
    key: 'criptomonedas',
    group: 'inversiones',
    label: 'Criptomonedas',
    shortLabel: 'Cripto',
    metricLabel: 'APY',
    direction: 'higher',
    to: '/criptomonedas',
  },
  {
    key: 'comisiones-bancarias',
    group: 'servicios',
    label: 'Comisiones bancarias',
    shortLabel: 'Bancarias',
    metricLabel: 'comisión',
    direction: 'lower',
    to: '/comisiones-bancarias',
  },
  {
    key: 'comisiones-cobro',
    group: 'servicios',
    label: 'Comisiones de cobro',
    shortLabel: 'Cobros',
    metricLabel: 'comisión',
    direction: 'lower',
    to: '/comisiones-cobro',
  },
  {
    key: 'comisiones-brokers',
    group: 'servicios',
    label: 'Comisiones de brokers',
    shortLabel: 'Brokers',
    metricLabel: 'comisión',
    direction: 'lower',
    to: '/comisiones-brokers',
  },
  {
    key: 'fal',
    group: 'servicios',
    label: 'Fondo de Asistencia Laboral',
    shortLabel: 'FAL',
    metricLabel: 'comisión',
    direction: 'lower',
    to: '/fal',
  },
  {
    key: 'creditos-hipotecarios-uva',
    group: 'financiacion',
    label: 'Créditos hipotecarios UVA',
    shortLabel: 'Hipotecario',
    metricLabel: 'TNA',
    direction: 'lower',
    to: '/creditos-hipotecarios-uva',
  },
  {
    key: 'prestamos-personales',
    group: 'financiacion',
    label: 'Préstamos personales',
    shortLabel: 'Préstamos',
    metricLabel: 'TNA',
    direction: 'lower',
    to: '/prestamos-personales',
  },
  // Remesas: the metric is the cost of receiving a payment from abroad, so
  // lower is better. Only percentage (or zero) costs get a numeric value; fixed
  // fees like "3 USD" are not comparable with a percentage and stay text-only.
  {
    key: 'remesas',
    group: 'servicios',
    label: 'Remesas',
    shortLabel: 'Remesas',
    metricLabel: 'costo',
    direction: 'lower',
    to: '/remesas',
  },
] as const satisfies ReadonlyArray<{
  key: string
  label: string
  shortLabel: string
  metricLabel: string
  direction: 'higher' | 'lower'
  group: EntityCategoryGroupKey
  to: string
}>

export type EntityCategoryKey = (typeof ENTITY_CATEGORIES)[number]['key']

/**
 * Comparison pages/tabs that get their own card on the entity detail page.
 * Longer paths win when resolving (e.g. `/plazos-fijos/uva-precancelable`
 * over `/plazos-fijos`). Child routes of a section (fund detail, account
 * history) collapse into that section.
 */
export const ENTITY_DETAIL_SECTIONS = [
  { key: 'cuentas', to: '/cuentas-billeteras', label: 'Cuentas remuneradas' },
  { key: 'plazos-fijos', to: '/plazos-fijos', label: 'Plazos fijos' },
  {
    key: 'plazos-fijos-uva-precancelable',
    to: '/plazos-fijos/uva-precancelable',
    label: 'Plazo fijo UVA precancelable',
  },
  {
    key: 'plazos-fijos-uva-pago-periodico',
    to: '/plazos-fijos/uva-pago-periodico',
    label: 'Plazo fijo UVA pago periódico',
  },
  { key: 'fondos', to: '/fondos', label: 'Fondos comunes de inversión' },
  { key: 'usd', to: '/usd', label: 'Cuentas y fondos en USD' },
  { key: 'usd-plazos-fijos', to: '/usd/plazos-fijos', label: 'Plazos fijos en USD' },
  { key: 'criptopesos', to: '/criptopesos', label: 'Criptopesos' },
  { key: 'criptomonedas', to: '/criptomonedas', label: 'Criptomonedas' },
  { key: 'comisiones-bancarias', to: '/comisiones-bancarias', label: 'Comisiones bancarias' },
  { key: 'comisiones-cobro', to: '/comisiones-cobro', label: 'Comisiones de cobro' },
  { key: 'comisiones-brokers', to: '/comisiones-brokers', label: 'Comisiones de brokers' },
  { key: 'fal', to: '/fal', label: 'Fondo de Asistencia Laboral' },
  {
    key: 'creditos-hipotecarios-uva',
    to: '/creditos-hipotecarios-uva',
    label: 'Créditos hipotecarios UVA',
  },
  { key: 'prestamos-personales', to: '/prestamos-personales', label: 'Préstamos personales' },
  { key: 'remesas', to: '/remesas', label: 'Remesas' },
] as const

/** Value of the `seccion` query param of the entity detail page. */
export type EntityDetailSectionKey = (typeof ENTITY_DETAIL_SECTIONS)[number]['key']

export interface EntityDetailSection {
  /** Section key (`seccion` query param); the path for unknown sections. */
  key: string
  to: string
  label: string
  products: EntityProduct[]
}

export interface EntityProduct {
  entitySlug: string
  category: EntityCategoryKey
  categoryLabel: string
  /** Commercial or product name. */
  product: string
  /** Already formatted main metric, e.g. `TNA 32,5%`. */
  metric?: string
  /** Numeric main metric as a decimal rate (0.325 = 32,5%), when comparable. */
  value?: number
  /** Main metric in pesos, for fees that are amounts and not rates. */
  amount?: number
  /** Internal page for this product (category page or a more specific one). */
  to: string
  /** Account history slug (`/fci/otros/:slug`), when the account has TNA/tope history. */
  historySlug?: string
}

export interface EntityProductsResult {
  products: EntityProduct[]
  /** Upstream names that did not resolve to a registry entity. */
  unmatched: string[]
}

export interface EntitySummary {
  slug: string
  name: string
  type: Entity['type']
  products: EntityProduct[]
}

export interface EntitiesResponse {
  updatedAt: string
  entities: EntitySummary[]
}

const API_BASE = 'https://api.argentinadatos.com/v1/finanzas'

/** Fixed upstream URLs, one per source. */
export const ENTITY_SOURCES = {
  cuentas: `${API_BASE}/fci/otros/ultimo`,
  plazosFijos: `${API_BASE}/tasas/plazoFijo`,
  plazosFijosUsd: `${API_BASE}/tasas/plazoFijoUsd`,
  plazosFijosPrecancelables: `${API_BASE}/tasas/plazoFijoPrecancelable`,
  plazosFijosUvaPagoPeriodico: `${API_BASE}/tasas/plazoFijoUvaPagoPeriodico`,
  fondos: `${API_BASE}/fci/comparatasas`,
  criptopesos: `${API_BASE}/criptopesos/`,
  criptomonedas: `${API_BASE}/rendimientos`,
  cuentasUsd: `${API_BASE}/cuentas-remuneradas-usd/`,
  comisionesBancarias: `${API_BASE}/bancos/comisiones/`,
  comisionesCobro: `${API_BASE}/cobros/comisiones/`,
  comisionesBrokers: `${API_BASE}/brokers/comisiones/`,
  fal: `${API_BASE}/fal/`,
  hipotecarios: `${API_BASE}/creditos/hipotecariosUva/`,
  prestamos: `${API_BASE}/creditos/prestamosPersonales/`,
  remesas: `${API_BASE}/remesas`,
} as const

export type EntitySourceKey = keyof typeof ENTITY_SOURCES

const categoryByKey = new Map<string, (typeof ENTITY_CATEGORIES)[number]>(
  ENTITY_CATEGORIES.map((category) => [category.key, category]),
)

export function getEntityCategory(key: string) {
  return categoryByKey.get(key)
}

/** Decimal rate (0.325) → `32,5%`. */
export function formatRate(value: number): string {
  return `${(value * 100).toLocaleString('es-AR', { maximumFractionDigits: 2 })}%`
}

/**
 * Numeric value plus its formatted metric (`TNA 32,5%`), so every mapper
 * formats the same way. Missing/non-finite values yield neither.
 */
function rated(
  label: string,
  value: number | null | undefined,
  prefix = '',
): Pick<EntityProduct, 'metric' | 'value'> {
  if (value == null || !Number.isFinite(value)) return {}
  return { value, metric: `${label} ${prefix}${formatRate(value)}` }
}

function isPositive(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

function rowsOf<T>(raw: unknown, key?: string): T[] {
  const value = key && raw && typeof raw === 'object' ? (raw as Record<string, unknown>)[key] : raw
  return Array.isArray(value) ? (value as T[]) : []
}

type MappedProduct = Omit<EntityProduct, 'entitySlug' | 'categoryLabel'>

/** Collects products for rows whose names resolve; keeps the rest as unmatched. */
function collect<T, P extends MappedProduct>(
  rows: T[],
  names: (row: T) => Array<string | null | undefined>,
  toProduct: (row: T) => P,
): {
  products: Array<P & Pick<EntityProduct, 'entitySlug' | 'categoryLabel'>>
  unmatched: string[]
} {
  const products: Array<P & Pick<EntityProduct, 'entitySlug' | 'categoryLabel'>> = []
  const unmatched: string[] = []

  for (const row of rows) {
    const candidates = names(row).filter((name): name is string => Boolean(name?.trim()))
    const slug = candidates.map(resolveEntitySlug).find(Boolean)
    if (!slug) {
      if (candidates.length) unmatched.push([...new Set(candidates)].join(' / '))
      continue
    }
    const product = toProduct(row)
    products.push({
      ...product,
      entitySlug: slug,
      categoryLabel: getEntityCategory(product.category)?.label ?? product.category,
    })
  }

  return { products, unmatched }
}

/**
 * Many upstream rows per (entity, product) (plans, channels, terms): keep one
 * product with the lowest value, prefixed with "desde" when values vary.
 */
function lowestPerProduct(products: EntityProduct[], label: string): EntityProduct[] {
  const groups = new Map<string, EntityProduct[]>()
  for (const product of products) {
    const key = `${product.entitySlug}|${product.product}`
    groups.set(key, [...(groups.get(key) ?? []), product])
  }

  return [...groups.values()].map((group) => {
    const first = group[0]!
    const values = group
      .map((item) => item.value)
      .filter((value): value is number => value != null && Number.isFinite(value))
    const min = values.length ? Math.min(...values) : undefined
    const varies = values.some((value) => value !== min)
    return {
      entitySlug: first.entitySlug,
      category: first.category,
      categoryLabel: first.categoryLabel,
      product: first.product,
      ...rated(label, min, varies ? 'desde ' : ''),
      to: first.to,
    }
  })
}

// --- Per source mappers -------------------------------------------------------

interface CuentaRow {
  fondo: string
  tna: number
}

export function mapCuentas(raw: unknown): EntityProductsResult {
  const historySlugs = new Set<string>(ACCOUNT_HISTORY_PROVIDER_SLUGS)
  return collect(
    rowsOf<CuentaRow>(raw).filter((row) => isPositive(row.tna)),
    (row) => [row.fondo],
    (row) => {
      const providerSlug = getProviderSlug(row.fondo)
      return {
        category: 'cuentas-remuneradas',
        product: getInstitutionShortName(row.fondo),
        ...rated('TNA', row.tna),
        to: '/cuentas-billeteras',
        ...(historySlugs.has(providerSlug) ? { historySlug: providerSlug } : {}),
      }
    },
  )
}

interface PlazoFijoRow {
  entidad: string
  tnaClientes: number
  tnaNoClientes?: number | null
  tasas?: TasaPlazoFijo[] | null
}

/** Label shown on the entity detail page for one traditional PF term. */
function plazoFijoProductName(plazoKey: string): string {
  if (plazoKey === '365') return 'Plazo fijo · 1 año'
  return `Plazo fijo · ${getPlazoColumnLabel(plazoKey)}`
}

/**
 * One product per published term (30/60/90/120/150/180/270/365…).
 * 360 días se muestra como 1 año. Root `tnaClientes` fills the 30-day column
 * when the entity does not publish an explicit 30-day tier. Several products
 * or amount tiers of the same term stay aggregated: the best TNA, with "hasta"
 * when they differ.
 */
export function mapPlazosFijos(raw: unknown): EntityProductsResult {
  const products: EntityProduct[] = []
  const unmatched: string[] = []

  for (const row of rowsOf<PlazoFijoRow>(raw)) {
    const slug = resolveEntitySlug(row.entidad)
    if (!slug) {
      if (row.entidad?.trim()) unmatched.push(row.entidad)
      continue
    }

    const rootTnaDecimal = getRootTnaDecimal(row)
    const hasTieredRates = (row.tasas?.length ?? 0) > 0
    if (!hasTieredRates && rootTnaDecimal <= 0) continue

    const ratesByPlazo = mergeRootTnaFor30d(
      hasTieredRates ? groupRatesByPlazoKey(row.tasas!) : {},
      rootTnaDecimal,
    )

    for (const plazoKey of Object.keys(ratesByPlazo).sort(comparePlazoKeys)) {
      // Table cells store TNA as percent (23 = 23%); entity products use decimals.
      const bestPercent = getMaxTnaForPlazoKey(ratesByPlazo, plazoKey)
      if (!(bestPercent > 0)) continue
      const cells = ratesByPlazo[plazoKey] as PlazoFijoRateCell[]
      const varies = cells.some((cell) => Math.abs(cell.tna - bestPercent) > 0.001)
      products.push({
        entitySlug: slug,
        category: 'plazos-fijos',
        categoryLabel: getEntityCategory('plazos-fijos')!.label,
        product: plazoFijoProductName(plazoKey),
        ...rated('TNA', bestPercent / 100, varies ? 'hasta ' : ''),
        to: '/plazos-fijos',
      })
    }
  }

  return { products, unmatched }
}

interface PlazoFijoPrecancelableRow {
  entidad: string
  tna: number | null
  plazoMinDias?: number | null
  plazoMaxDias?: number | null
}

interface PlazoFijoUsdRow {
  entidad: string
  tna?: number | null
  tasas?: TasaPlazoFijo[] | null
}

/** One product per published USD term (30/60/90/120/150/180/270/365…). */
export function mapPlazosFijosUsd(raw: unknown): EntityProductsResult {
  const products: EntityProduct[] = []
  const unmatched: string[] = []

  for (const row of rowsOf<PlazoFijoUsdRow>(raw)) {
    const slug = resolveEntitySlug(row.entidad)
    if (!slug) {
      if (row.entidad?.trim()) unmatched.push(row.entidad)
      continue
    }

    const tasas = row.tasas ?? []
    const ratesByPlazo = groupRatesByPlazoKey(tasas, { currency: 'USD' })
    if (isPositive(row.tna) && !ratesByPlazo['30']?.length) {
      ratesByPlazo['30'] = [{ tna: (row.tna as number) * 100 }]
    }

    for (const plazoKey of Object.keys(ratesByPlazo).sort(comparePlazoKeys)) {
      const bestPercent = getMaxTnaForPlazoKey(ratesByPlazo, plazoKey)
      if (!(bestPercent > 0)) continue
      products.push({
        entitySlug: slug,
        category: 'usd',
        categoryLabel: getEntityCategory('usd')!.label,
        product:
          plazoKey === '365'
            ? 'Plazo fijo USD · 1 año'
            : `Plazo fijo USD · ${getPlazoColumnLabel(plazoKey)}`,
        ...rated('TNA', bestPercent / 100),
        to: '/usd/plazos-fijos',
      })
    }
  }

  return { products, unmatched }
}

export function mapPlazosFijosPrecancelables(raw: unknown): EntityProductsResult {
  return collect(
    rowsOf<PlazoFijoPrecancelableRow>(raw),
    (row) => [row.entidad],
    (row) => {
      const plazoLabel =
        row.plazoMinDias != null && Number.isFinite(row.plazoMinDias)
          ? formatPlazoRangeLabel(
              row.plazoMinDias,
              row.plazoMaxDias != null && Number.isFinite(row.plazoMaxDias)
                ? row.plazoMaxDias
                : row.plazoMinDias,
            )
          : undefined
      return {
        category: 'plazos-fijos',
        product: plazoLabel
          ? `Plazo fijo UVA precancelable · ${plazoLabel}`
          : 'Plazo fijo UVA precancelable',
        ...rated('TNA', isPositive(row.tna) ? row.tna : undefined),
        to: '/plazos-fijos/uva-precancelable',
      }
    },
  )
}

interface PlazoFijoUvaPagoPeriodicoRow {
  entidad: string
  tasas?: Array<{
    tna: number | null
    plazoMinDias: number
    plazoMaxDias: number
  }> | null
}

function formatPlazoRangeLabel(minDias: number, maxDias: number): string {
  if (minDias === maxDias) return `${minDias} días`
  return `${minDias}–${maxDias} días`
}

/** One product per UVA pago-periódico term, not only the best rate. */
export function mapPlazosFijosUvaPagoPeriodico(raw: unknown): EntityProductsResult {
  const products: EntityProduct[] = []
  const unmatched: string[] = []

  for (const row of rowsOf<PlazoFijoUvaPagoPeriodicoRow>(raw)) {
    const slug = resolveEntitySlug(row.entidad)
    if (!slug) {
      if (row.entidad?.trim()) unmatched.push(row.entidad)
      continue
    }

    const tasas = [...(row.tasas ?? [])]
      .filter((tasa) => isPositive(tasa.tna))
      .sort((a, b) => a.plazoMinDias - b.plazoMinDias || a.plazoMaxDias - b.plazoMaxDias)

    for (const tasa of tasas) {
      products.push({
        entitySlug: slug,
        category: 'plazos-fijos',
        categoryLabel: getEntityCategory('plazos-fijos')!.label,
        product: `Plazo fijo UVA · ${formatPlazoRangeLabel(tasa.plazoMinDias, tasa.plazoMaxDias)}`,
        ...rated('TNA', tasa.tna),
        to: '/plazos-fijos/uva-pago-periodico',
      })
    }
  }

  return { products, unmatched }
}

interface FondoRow {
  nombre: string
  tipoRenta?: string
  moneda?: string | null
  monedaInversion?: string | null
  rendimientos: FciComparatasasRendimientos
}

/**
 * FCIs listed by comparatasas (`comparatasasFondos`), attributed to the
 * institutions in `mappings/funds.ts`. Every fund gets the same estimated
 * nominal TNA shown in /fondos (USD funds: TNA in USD); funds without returns
 * data stay text-only.
 */
export function mapFondos(raw: unknown): EntityProductsResult {
  const listed = new Set(comparatasasFondos)
  const products: EntityProduct[] = []
  const unmatched: string[] = []

  for (const fondo of rowsOf<FondoRow>(raw, 'fondos')) {
    const slug = normalizeFundSlug(fondo.nombre ?? '')
    if (!listed.has(slug)) continue
    const mapping = getFundMapping(fondo.nombre) ?? getFundMappingBySlug(slug)
    if (!mapping) continue

    const tna =
      fondo.rendimientos && hasComparatasasRendimientos(fondo.rendimientos)
        ? getComparatasasTnaAndTea(
            getComparatasasReturnPercent(
              fondo.rendimientos,
              fondo.tipoRenta,
              fondo.moneda ?? fondo.monedaInversion,
            ),
          ).tna
        : undefined
    const result = collect(
      mapping.institutions,
      (inst) => [inst.institution, inst.displayName],
      (inst) => {
        const isUsd = inst.showInUsdFunds || inst.showInUsdMoneyMarket || inst.showInUsdHighRisk
        // Funds shown as accounts ("Rendimiento variable" in /cuentas-billeteras)
        // are still FCIs: they go to `fondos`, keeping their TNA. Cuentas only
        // holds guaranteed-yield accounts.
        const category = isUsd ? 'usd' : 'fondos'
        return {
          category,
          product: fondo.nombre,
          ...rated('TNA', tna != null && Number.isFinite(tna) && tna !== 0 ? tna : undefined),
          to: getFundDetailPath(slug),
        }
      },
    )
    products.push(...result.products)
    unmatched.push(...result.unmatched)
  }

  return { products, unmatched }
}

interface CriptopesoRow {
  entidad: string
  token: string
  tna: number | null
}

export function mapCriptopesos(raw: unknown): EntityProductsResult {
  return collect(
    rowsOf<CriptopesoRow>(raw),
    (row) => [row.entidad],
    (row) => ({
      category: 'criptopesos',
      product: row.token,
      ...rated('TNA', isPositive(row.tna) ? row.tna : undefined),
      to: '/criptopesos',
    }),
  )
}

interface CryptoYieldRow {
  entidad: string
  rendimientos?: Array<{ moneda: string; apy: number }> | null
}

export function mapCriptomonedas(raw: unknown): EntityProductsResult {
  return collect(
    rowsOf<CryptoYieldRow>(raw),
    (row) => [row.entidad],
    (row) => {
      const yields = (row.rendimientos ?? []).filter(
        (item) => shouldShowCrypto(item.moneda) && isPositive(item.apy),
      )
      const coins = new Set(yields.map((item) => item.moneda)).size
      // `apy` comes in percent (6 = 6%).
      const best = coins ? Math.max(...yields.map((item) => item.apy)) / 100 : undefined
      return {
        category: 'criptomonedas',
        product: 'Rendimientos en cripto',
        value: best,
        metric:
          best != null
            ? `Hasta ${formatRate(best)} APY · ${coins} ${coins === 1 ? 'moneda' : 'monedas'}`
            : undefined,
        to: '/criptomonedas',
      }
    },
  )
}

interface CuentaUsdRow {
  entidad: string
  tasa: number | null
}

export function mapCuentasUsd(raw: unknown): EntityProductsResult {
  return collect(
    rowsOf<CuentaUsdRow>(raw),
    (row) => [row.entidad],
    (row) => ({
      category: 'usd',
      product: 'Cuenta remunerada en dólares',
      ...rated('TNA', isPositive(row.tasa) ? row.tasa : undefined),
      to: '/usd',
    }),
  )
}

/** Bank fees are amounts in pesos, not rates, so they carry `amount` instead of `value`. */
export function mapComisionesBancarias(raw: unknown): EntityProductsResult {
  return collect(
    rowsOf<ComisionBancaria>(raw, 'comisiones'),
    (row) => [row.entidad, row.nombreComercial],
    (row) => {
      const concepto = getConceptosDeProducto(row.producto)[0]!
      const amount = row.conceptos?.[concepto.key]
      const perMonth = concepto.key === 'mantenimientoMensual'
      const label = perMonth ? 'Mantenimiento' : 'Cajero de otro banco'
      return {
        category: 'comisiones-bancarias',
        product: getProductoNombre(row.producto),
        ...(amount == null ? {} : { amount }),
        metric:
          amount == null
            ? undefined
            : `${label}: ${formatComisionBancaria(amount)}${perMonth && amount > 0 ? ' / mes' : ''}`,
        to: getComisionesBancariasPath(row.producto),
      }
    },
  )
}

interface ComisionCobroRow {
  entidad: string
  nombreComercial: string
  producto: string
  arancel: number | null
}

export function mapComisionesCobro(raw: unknown): EntityProductsResult {
  const result = collect(
    rowsOf<ComisionCobroRow>(raw, 'comisiones'),
    (row) => [row.nombreComercial, row.entidad],
    (row) => ({
      category: 'comisiones-cobro',
      product: row.producto,
      value: row.arancel ?? undefined,
      to: '/comisiones-cobro',
    }),
  )
  return {
    products: lowestPerProduct(result.products, 'Arancel'),
    unmatched: result.unmatched,
  }
}

interface ComisionBrokerRow {
  entidad: string
  nombreComercial: string
  producto: string
  tasa: number | null
}

export function mapComisionesBrokers(raw: unknown): EntityProductsResult {
  const result = collect(
    rowsOf<ComisionBrokerRow>(raw, 'comisiones'),
    (row) => [row.nombreComercial, row.entidad],
    (row) => ({
      category: 'comisiones-brokers',
      product: formatProductoLabel(row.producto),
      value: row.tasa ?? undefined,
      to: isValidComisionesBrokersProducto(row.producto)
        ? getComisionesBrokersProductoPath(row.producto)
        : '/comisiones-brokers',
    }),
  )
  return {
    products: lowestPerProduct(result.products, 'Comisión'),
    unmatched: result.unmatched,
  }
}

interface FalRow {
  entidad: string
  nombreComercial: string
  nombrePlan: string | null
  comisionAnual: number | null
}

interface FalEntidadCnvRow {
  entidad: string
  nombreComercial: string
  cantidadVehiculos: number
}

export function mapFal(raw: unknown): EntityProductsResult {
  const alternativas = rowsOf<FalRow>(raw, 'alternativas')
  const result = collect(
    alternativas,
    (row) => [row.nombreComercial, row.entidad],
    (row) => ({
      category: 'fal',
      product: row.nombrePlan || 'FAL',
      ...rated('Comisión', row.comisionAnual),
      to: '/fal',
    }),
  )

  // Entidades habilitadas por la CNV que no tienen una alternativa comercial relevada.
  const registro = (raw as { registroCnv?: unknown } | null)?.registroCnv
  const cubiertas = new Set(alternativas.map((row) => row.entidad))
  const porEntidad = new Map<string, FalEntidadCnvRow>()
  for (const row of rowsOf<FalEntidadCnvRow>(registro, 'entidadesHabilitadas')) {
    if (cubiertas.has(row.entidad) || !isPositive(row.cantidadVehiculos)) continue
    const previa = porEntidad.get(row.entidad)
    porEntidad.set(row.entidad, {
      ...row,
      cantidadVehiculos: row.cantidadVehiculos + (previa?.cantidadVehiculos ?? 0),
    })
  }

  const cnv = collect(
    [...porEntidad.values()],
    (row) => [row.nombreComercial, row.entidad],
    (row) => ({
      category: 'fal',
      product: `${row.cantidadVehiculos} ${row.cantidadVehiculos === 1 ? 'vehículo autorizado' : 'vehículos autorizados'} por la CNV`,
      to: `/fal?entidad=${encodeURIComponent(row.entidad)}`,
    }),
  )

  return { products: [...result.products, ...cnv.products], unmatched: result.unmatched }
}

interface HipotecarioRow {
  entidad: string
  nombreComercial: string
  tna: number | null
}

export function mapHipotecarios(raw: unknown): EntityProductsResult {
  return collect(
    rowsOf<HipotecarioRow>(raw),
    (row) => [row.nombreComercial, row.entidad],
    (row) => ({
      category: 'creditos-hipotecarios-uva',
      product: 'Crédito hipotecario UVA',
      ...rated('TNA', isPositive(row.tna) ? row.tna : undefined),
      to: '/creditos-hipotecarios-uva',
    }),
  )
}

interface PrestamoRow {
  entidad: string
  nombreComercial: string
  producto: string
  tna: number | null
}

export function mapPrestamos(raw: unknown): EntityProductsResult {
  const result = collect(
    rowsOf<PrestamoRow>(raw),
    (row) => [row.nombreComercial, row.entidad],
    (row) => ({
      category: 'prestamos-personales',
      product: row.producto,
      value: row.tna ?? undefined,
      to: '/prestamos-personales',
    }),
  )
  return {
    products: lowestPerProduct(result.products, 'TNA'),
    unmatched: result.unmatched,
  }
}

interface RemesaRow {
  compania: string
  costoRecibirPagos: string | null
}

/** `"0"` → 0, `"1.5%"` → 0.015; fixed fees (`"3 USD"`) and free text → undefined. */
export function parseRemesaCost(cost: string | null | undefined): number | undefined {
  const match = cost?.trim().match(/^(\d+(?:[.,]\d+)?)\s*(%?)$/)
  if (!match) return undefined
  const amount = Number(match[1]!.replace(',', '.'))
  if (match[2]) return amount / 100
  return amount === 0 ? 0 : undefined
}

export function mapRemesas(raw: unknown): EntityProductsResult {
  return collect(
    rowsOf<RemesaRow>(raw, 'remesas'),
    (row) => [row.compania],
    (row) => {
      const cost = row.costoRecibirPagos?.trim()
      return {
        category: 'remesas',
        product: 'Recibir pagos del exterior',
        value: parseRemesaCost(cost),
        metric: cost ? `Recibir pagos: ${cost === '0' ? 'sin costo' : cost}` : undefined,
        to: '/remesas',
      }
    },
  )
}

const MAPPERS: Record<EntitySourceKey, (raw: unknown) => EntityProductsResult> = {
  cuentas: mapCuentas,
  plazosFijos: mapPlazosFijos,
  plazosFijosUsd: mapPlazosFijosUsd,
  plazosFijosPrecancelables: mapPlazosFijosPrecancelables,
  plazosFijosUvaPagoPeriodico: mapPlazosFijosUvaPagoPeriodico,
  fondos: mapFondos,
  criptopesos: mapCriptopesos,
  criptomonedas: mapCriptomonedas,
  cuentasUsd: mapCuentasUsd,
  comisionesBancarias: mapComisionesBancarias,
  comisionesCobro: mapComisionesCobro,
  comisionesBrokers: mapComisionesBrokers,
  fal: mapFal,
  hipotecarios: mapHipotecarios,
  prestamos: mapPrestamos,
  remesas: mapRemesas,
}

/**
 * Adds registry entities that appear in the MCP catalog but have no other
 * products yet, so they show up in /entidades (MCP column checked, others "—").
 * Fail-soft: empty MCP list leaves `entities` unchanged.
 */
export function mergeMcpOnlyEntities(
  entities: EntitySummary[],
  proveedoresMcp: readonly { entidad: string }[],
  registry: readonly Entity[] = ENTITIES,
): EntitySummary[] {
  if (!proveedoresMcp.length) return entities

  const existing = new Set(entities.map((entity) => entity.slug))
  const bySlug = new Map(registry.map((entity) => [entity.slug, entity]))
  const extras: EntitySummary[] = []

  for (const proveedor of proveedoresMcp) {
    const slug = proveedor.entidad
    if (!slug || existing.has(slug)) continue
    const entity = bySlug.get(slug)
    if (!entity) continue
    existing.add(slug)
    extras.push({
      slug: entity.slug,
      name: entity.name,
      type: entity.type,
      products: [],
    })
  }

  if (!extras.length) return entities
  return [...entities, ...extras].sort((a, b) => a.name.localeCompare(b.name, 'es'))
}

/**
 * Maps every available source response (missing keys = failed sources) and
 * groups products per registry entity. Only entities with products are kept.
 */
export function buildEntitiesFromSources(responses: Partial<Record<EntitySourceKey, unknown>>): {
  entities: EntitySummary[]
  unmatched: string[]
} {
  const products: EntityProduct[] = []
  const unmatched = new Set<string>()

  for (const [key, mapper] of Object.entries(MAPPERS) as Array<
    [EntitySourceKey, (raw: unknown) => EntityProductsResult]
  >) {
    if (!(key in responses)) continue
    try {
      const result = mapper(responses[key])
      products.push(...result.products)
      for (const name of result.unmatched) unmatched.add(name)
    } catch (error) {
      console.warn(`[entidades] could not map source "${key}"`, error)
    }
  }

  const categoryOrder = new Map<string, number>(
    ENTITY_CATEGORIES.map((category, index) => [category.key, index]),
  )
  const entities = ENTITIES.map((entity) => ({
    slug: entity.slug,
    name: entity.name,
    type: entity.type,
    products: products
      .filter((product) => product.entitySlug === entity.slug)
      .sort((a, b) => categoryOrder.get(a.category)! - categoryOrder.get(b.category)!),
  }))
    .filter((entity) => entity.products.length > 0)
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))

  return { entities, unmatched: [...unmatched].sort() }
}

/**
 * Longest matching detail section for a product link. Child pages
 * (`/fondos/foo`, `/comisiones-brokers/cauciones`) collapse into their section.
 */
export function resolveEntityDetailSectionTo(productTo: string): string {
  let best: string | undefined
  for (const section of ENTITY_DETAIL_SECTIONS) {
    if (
      productTo === section.to ||
      productTo.startsWith(`${section.to}/`) ||
      productTo.startsWith(`${section.to}?`)
    ) {
      if (!best || section.to.length > best.length) best = section.to
    }
  }
  return best ?? productTo
}

/**
 * Groups an entity's products into one card per comparison page/tab, keeping
 * section order from ENTITY_DETAIL_SECTIONS.
 */
export function buildEntityDetailSections(products: EntityProduct[]): EntityDetailSection[] {
  const sectionByTo = new Map<string, (typeof ENTITY_DETAIL_SECTIONS)[number]>(
    ENTITY_DETAIL_SECTIONS.map((section) => [section.to, section]),
  )
  const orderByTo = new Map<string, number>(
    ENTITY_DETAIL_SECTIONS.map((section, index) => [section.to, index]),
  )
  const groups = new Map<string, EntityProduct[]>()

  for (const product of products) {
    const sectionTo = resolveEntityDetailSectionTo(product.to)
    groups.set(sectionTo, [...(groups.get(sectionTo) ?? []), product])
  }

  return [...groups.entries()]
    .map(([to, sectionProducts]) => ({
      key: sectionByTo.get(to)?.key ?? to,
      to,
      label: sectionByTo.get(to)?.label ?? sectionProducts[0]?.categoryLabel ?? to,
      products: sectionProducts,
    }))
    .sort(
      (a, b) =>
        (orderByTo.get(a.to) ?? Number.POSITIVE_INFINITY) -
        (orderByTo.get(b.to) ?? Number.POSITIVE_INFINITY),
    )
}

export interface CategoryBest {
  /** Best numeric value for the category direction; undefined if none is numeric. */
  value?: number
  /** Products the entity has in the category. */
  count: number
  /** Page of the best product (first product when none is numeric). */
  to: string
}

/**
 * Best value of one entity in one category (max for `higher`, min for
 * `lower`). Undefined when the entity has no product in the category.
 */
export function getCategoryBest(
  products: EntityProduct[],
  category: EntityCategoryKey,
): CategoryBest | undefined {
  const inCategory = products.filter((product) => product.category === category)
  if (!inCategory.length) return undefined
  const higher = getEntityCategory(category)?.direction === 'higher'
  let best: EntityProduct | undefined
  for (const product of inCategory) {
    if (product.value == null || !Number.isFinite(product.value)) continue
    if (!best || (higher ? product.value > best.value! : product.value < best.value!)) {
      best = product
    }
  }
  return {
    value: best?.value,
    count: inCategory.length,
    to: (best ?? inCategory[0]!).to,
  }
}

/** Compact cell text: `—` (no product), `Sí` (no numeric value) or `32,5%`. */
export function formatCategoryBest(best: CategoryBest | undefined): string {
  if (!best) return '—'
  return best.value == null ? 'Sí' : formatRate(best.value)
}
