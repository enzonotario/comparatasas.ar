import type { PlazoFijoTableRow, TasaPlazoFijo } from '../types/investments'

export interface PlazoFijoPlazoColumn {
  key: string
  label: string
  plazoMinDias: number
  plazoMaxDias: number | null
}

export type PlazoFijoCurrency = 'ARS' | 'USD'

/**
 * Columnas fijas de 30/60/90/365. Las usan lecaps, el comparador y el
 * selector de plazo fijo: no sumar plazos intermedios acá.
 */
export const STANDARD_PLAZO_COLUMNS: PlazoFijoPlazoColumn[] = [
  { key: '30', label: '30d', plazoMinDias: 30, plazoMaxDias: 44 },
  { key: '60', label: '60d', plazoMinDias: 60, plazoMaxDias: 89 },
  { key: '90', label: '90d', plazoMinDias: 90, plazoMaxDias: 119 },
  { key: '365', label: '1 año', plazoMinDias: 365, plazoMaxDias: 365 },
]

const ARS_EXTENDED_PLAZO_COLUMNS: PlazoFijoPlazoColumn[] = [
  { key: '120', label: '120d', plazoMinDias: 120, plazoMaxDias: 179 },
  { key: '150', label: '150d', plazoMinDias: 150, plazoMaxDias: 150 },
  { key: '180', label: '180d', plazoMinDias: 180, plazoMaxDias: 364 },
  { key: '270', label: '270d', plazoMinDias: 270, plazoMaxDias: 270 },
]

/** Tabla en pesos. 120/150/180/270 se muestran solo si alguna fila tiene tasa. */
export const ARS_PLAZO_COLUMNS: PlazoFijoPlazoColumn[] = [
  ...STANDARD_PLAZO_COLUMNS.slice(0, 3),
  ...ARS_EXTENDED_PLAZO_COLUMNS,
  STANDARD_PLAZO_COLUMNS[3]!,
]

export const ARS_OPTIONAL_PLAZO_KEYS = ['120', '150', '180', '270'] as const

/** Columnas de plazos fijos en dólares. 120/150/270 se ocultan si no hay datos. */
export const USD_PLAZO_COLUMNS: PlazoFijoPlazoColumn[] = [
  { key: '30', label: '30d', plazoMinDias: 30, plazoMaxDias: 30 },
  { key: '60', label: '60d', plazoMinDias: 60, plazoMaxDias: 60 },
  { key: '90', label: '90d', plazoMinDias: 90, plazoMaxDias: 90 },
  { key: '120', label: '120d', plazoMinDias: 120, plazoMaxDias: 179 },
  { key: '150', label: '150d', plazoMinDias: 150, plazoMaxDias: 150 },
  { key: '180', label: '180d', plazoMinDias: 180, plazoMaxDias: 180 },
  { key: '270', label: '270d', plazoMinDias: 270, plazoMaxDias: 270 },
  { key: '365', label: '1 año', plazoMinDias: 365, plazoMaxDias: 365 },
]

export const USD_OPTIONAL_PLAZO_KEYS = ['120', '150', '270'] as const

export interface PlazoFijoRateCell {
  tna: number
  label?: string
  montoMinimo?: number | null
  montoMaximo?: number | null
}

export function getPlazoKey(tasa: Pick<TasaPlazoFijo, 'plazoMinDias' | 'plazoMaxDias'>): string {
  if (tasa.plazoMaxDias == null || tasa.plazoMinDias !== tasa.plazoMaxDias) {
    return `${tasa.plazoMinDias}-${tasa.plazoMaxDias ?? '+'}`
  }
  return String(tasa.plazoMinDias)
}

/** Tramos que no se muestran en la tabla (p. ej. Voii 45–59 días). */
export function isExcludedPlazoTasa(
  tasa: Pick<TasaPlazoFijo, 'plazoMinDias' | 'plazoMaxDias'>,
): boolean {
  return tasa.plazoMinDias === 45 && tasa.plazoMaxDias === 59
}

/** Clave de columna en la UI; null si el tramo no entra en ninguna columna. */
export function getDisplayPlazoKey(
  tasa: Pick<TasaPlazoFijo, 'plazoMinDias' | 'plazoMaxDias'>,
): string | null {
  if (isExcludedPlazoTasa(tasa)) return null

  const { plazoMinDias, plazoMaxDias } = tasa

  // 30d: puntual, Voii 30–44, Macro 30–35
  if (plazoMinDias === 30 && (plazoMaxDias === 30 || plazoMaxDias === 35 || plazoMaxDias === 44)) {
    return '30'
  }
  if (plazoMinDias === 60 && (plazoMaxDias === 60 || plazoMaxDias === 89)) return '60'
  if (plazoMinDias === 90 && (plazoMaxDias === 90 || plazoMaxDias === 119)) return '90'
  // 120d: puntual, o Provincia/Macro 120–179
  if (plazoMinDias === 120 && (plazoMaxDias === 120 || plazoMaxDias === 179)) return '120'
  if (plazoMinDias === 150 && plazoMaxDias === 150) return '150'
  // 180d: puntual, abierto, Macro 180–270, Provincia 180–364
  if (
    plazoMinDias === 180 &&
    (plazoMaxDias === 180 || plazoMaxDias == null || plazoMaxDias === 270 || plazoMaxDias === 364)
  ) {
    return '180'
  }
  if (plazoMinDias === 270 && plazoMaxDias === 270) return '270'
  // 1 año: puntual 365, Macro 271–365, o 360–360 (no hay columna propia de 360)
  if (
    (plazoMinDias === 365 && plazoMaxDias === 365) ||
    (plazoMinDias === 271 && plazoMaxDias === 365) ||
    (plazoMinDias === 360 && plazoMaxDias === 360)
  ) {
    return '365'
  }

  return null
}

export function getPlazoColumnLabel(key: string): string {
  if (key.includes('-')) {
    const [min, max] = key.split('-')
    if (max === '+') return `${min}+ días`
    return `${min}–${max} días`
  }
  return `${key} días`
}

export function parsePlazoKey(key: string): { plazoMinDias: number; plazoMaxDias: number | null } {
  if (key.includes('-')) {
    const [min, max] = key.split('-')
    return {
      plazoMinDias: Number(min),
      plazoMaxDias: max === '+' ? null : Number(max),
    }
  }
  const days = Number(key)
  return { plazoMinDias: days, plazoMaxDias: days }
}

export function comparePlazoKeys(a: string, b: string): number {
  const pa = parsePlazoKey(a)
  const pb = parsePlazoKey(b)
  if (pa.plazoMinDias !== pb.plazoMinDias) return pa.plazoMinDias - pb.plazoMinDias
  const maxA = pa.plazoMaxDias ?? Number.POSITIVE_INFINITY
  const maxB = pb.plazoMaxDias ?? Number.POSITIVE_INFINITY
  return maxA - maxB
}

export function formatMontoCompact(value: number, currency: PlazoFijoCurrency = 'ARS'): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency,
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value)
}

export function formatMontoRange(
  montoMinimo: number | null,
  montoMaximo: number | null,
  currency: PlazoFijoCurrency = 'ARS',
): string {
  if (montoMinimo == null && montoMaximo == null) return ''
  if (montoMinimo == null && montoMaximo != null) {
    return `Hasta ${formatMontoCompact(montoMaximo, currency)}`
  }
  if (montoMinimo != null && montoMaximo == null) {
    return `Desde ${formatMontoCompact(montoMinimo, currency)}`
  }
  if (montoMinimo != null && montoMaximo != null) {
    return `${formatMontoCompact(montoMinimo, currency)}-${formatMontoCompact(montoMaximo, currency)}`
  }
  return ''
}

export function buildTierLabel(
  tasa: TasaPlazoFijo,
  currency: PlazoFijoCurrency = 'ARS',
): string | undefined {
  const monto = formatMontoRange(tasa.montoMinimo, tasa.montoMaximo, currency)
  const etiqueta = tasa.etiqueta?.trim() || undefined
  if (etiqueta && monto) return `${etiqueta} · ${monto}`
  if (etiqueta) return etiqueta
  return monto || undefined
}

export function getRootTnaDecimal(entity: {
  tnaClientes: number
  tnaNoClientes?: number | null
}): number {
  return entity.tnaClientes || entity.tnaNoClientes || 0
}

/** Prioriza la TNA publicada en el root para la columna de 30 días. */
export function mergeRootTnaFor30d(
  ratesByPlazo: Record<string, PlazoFijoRateCell[]>,
  rootTnaDecimal: number,
): Record<string, PlazoFijoRateCell[]> {
  if (rootTnaDecimal <= 0) return ratesByPlazo

  const rootTna = rootTnaDecimal * 100
  const existing = ratesByPlazo['30'] ?? []
  const matchingTier = existing.find((cell) => Math.abs(cell.tna - rootTna) < 0.001)
  const rootCell: PlazoFijoRateCell = matchingTier ?? { tna: rootTna }
  // Conserva otros canales/tramos (p. ej. Web vs Electrónico) aunque no tengan monto.
  const tieredExtras = existing.filter((cell) => Math.abs(cell.tna - rootTna) > 0.001)

  return {
    ...ratesByPlazo,
    '30': [rootCell, ...tieredExtras].sort(compareRateCells),
  }
}

function compareRateCells(a: PlazoFijoRateCell, b: PlazoFijoRateCell): number {
  // Menor monto primero (p. ej. Macro: Desde $0 arriba, luego Desde $20M)
  const minA = a.montoMinimo ?? 0
  const minB = b.montoMinimo ?? 0
  if (minA !== minB) return minA - minB
  const maxA = a.montoMaximo ?? Number.POSITIVE_INFINITY
  const maxB = b.montoMaximo ?? Number.POSITIVE_INFINITY
  if (maxA !== maxB) return maxA - maxB
  return b.tna - a.tna
}

export function getPlazoColumnSortId(plazoKey: string): string {
  return `plazo-${plazoKey}`
}

export function getMaxTnaForPlazoKey(
  ratesByPlazo: Record<string, PlazoFijoRateCell[]>,
  plazoKey: string,
): number {
  const cells = ratesByPlazo[plazoKey]
  if (!cells?.length) return 0
  return Math.max(...cells.map((cell) => cell.tna))
}

export function tasaMatchesDays(tasa: TasaPlazoFijo, days: number, amount?: number): boolean {
  const withinPlazo =
    days >= tasa.plazoMinDias && (tasa.plazoMaxDias == null || days <= tasa.plazoMaxDias)
  if (!withinPlazo) return false
  if (amount == null) return true
  if (tasa.montoMinimo != null && amount < tasa.montoMinimo) return false
  if (tasa.montoMaximo != null && amount > tasa.montoMaximo) return false
  return true
}

function amountFitsTier(
  tier: { montoMinimo?: number | null; montoMaximo?: number | null },
  amount?: number,
): boolean {
  if (amount == null) return true
  if (tier.montoMinimo != null && amount < tier.montoMinimo) return false
  if (tier.montoMaximo != null && amount > tier.montoMaximo) return false
  return true
}

/** 360–360 no cubre 365, pero se usa como 1 año cuando ningún tramo llega a ese día. */
function isYearAliasTasa(tasa: TasaPlazoFijo, days: number): boolean {
  return days === 365 && tasa.plazoMinDias === 360 && tasa.plazoMaxDias === 360
}

export function findMatchingTasa(
  tasas: TasaPlazoFijo[] | undefined,
  days: number,
  amount?: number,
): TasaPlazoFijo | undefined {
  if (!tasas?.length) return undefined
  const direct = tasas.find(
    (tasa) => tasa.tna > 0 && !isExcludedPlazoTasa(tasa) && tasaMatchesDays(tasa, days, amount),
  )
  if (direct) return direct
  if (days !== 365) return undefined
  return tasas.find(
    (tasa) =>
      tasa.tna > 0 &&
      !isExcludedPlazoTasa(tasa) &&
      isYearAliasTasa(tasa, days) &&
      amountFitsTier(tasa, amount),
  )
}

function mergePlazoBounds(
  current: { plazoMinDias: number; plazoMaxDias: number | null } | undefined,
  tasa: TasaPlazoFijo,
): { plazoMinDias: number; plazoMaxDias: number | null } {
  if (!current) {
    return { plazoMinDias: tasa.plazoMinDias, plazoMaxDias: tasa.plazoMaxDias }
  }

  return {
    plazoMinDias: Math.min(current.plazoMinDias, tasa.plazoMinDias),
    plazoMaxDias:
      current.plazoMaxDias == null || tasa.plazoMaxDias == null
        ? (current.plazoMaxDias ?? tasa.plazoMaxDias)
        : Math.max(current.plazoMaxDias, tasa.plazoMaxDias),
  }
}

export function buildPlazoColumns(tasas: TasaPlazoFijo[]): PlazoFijoPlazoColumn[] {
  const boundsByKey = new Map<string, { plazoMinDias: number; plazoMaxDias: number | null }>()

  for (const tasa of tasas) {
    if (tasa.tna <= 0) continue
    const key = getDisplayPlazoKey(tasa)
    if (!key) continue
    boundsByKey.set(key, mergePlazoBounds(boundsByKey.get(key), tasa))
  }

  return [...boundsByKey.keys()].sort(comparePlazoKeys).map((key) => {
    const bounds = boundsByKey.get(key)!
    return {
      key,
      label: getPlazoColumnLabel(key),
      plazoMinDias: bounds.plazoMinDias,
      plazoMaxDias: bounds.plazoMaxDias,
    }
  })
}

export function groupRatesByPlazoKey(
  tasas: TasaPlazoFijo[],
  options?: { currency?: PlazoFijoCurrency; includeLabels?: boolean },
): Record<string, PlazoFijoRateCell[]> {
  const currency = options?.currency ?? 'ARS'
  const includeLabels = options?.includeLabels !== false
  const grouped: Record<string, PlazoFijoRateCell[]> = {}

  for (const tasa of tasas) {
    if (tasa.tna <= 0) continue
    const key = getDisplayPlazoKey(tasa)
    if (!key) continue
    const cells = grouped[key] ?? []
    const label = includeLabels ? buildTierLabel(tasa, currency) : undefined
    cells.push({
      tna: tasa.tna * 100,
      ...(label ? { label } : {}),
      montoMinimo: tasa.montoMinimo,
      montoMaximo: tasa.montoMaximo,
    })
    grouped[key] = cells
  }

  for (const key of Object.keys(grouped)) {
    grouped[key]!.sort(compareRateCells)
  }

  return grouped
}

/** Fila mínima para resolver TNA de PF por días / horizonte. */
export type PlazoFijoRateSource = {
  tasas?: TasaPlazoFijo[]
  rootTna?: number
  /** Tramo de monto al que aplica `rootTna`; sin límites si no están. */
  montoMinimo?: number | null
  montoMaximo?: number | null
}

export function resolvePlazoFijoRateAtDays(
  row: PlazoFijoRateSource,
  days: number,
  amount?: number,
): { tna: number; plazoKey?: string } | null {
  if (amount != null) {
    const matchingTasa = findMatchingTasa(row.tasas, days, amount)
    if (matchingTasa) {
      return {
        tna: matchingTasa.tna * 100,
        plazoKey: getDisplayPlazoKey(matchingTasa) ?? undefined,
      }
    }
  }

  if (row.rootTna && row.rootTna > 0 && days >= 30 && days <= 44 && amountFitsTier(row, amount)) {
    return { tna: row.rootTna, plazoKey: '30' }
  }

  const matchingTasa = findMatchingTasa(row.tasas, days, amount)
  if (matchingTasa) {
    return {
      tna: matchingTasa.tna * 100,
      plazoKey: getDisplayPlazoKey(matchingTasa) ?? undefined,
    }
  }

  return null
}

/**
 * TNA de PF para comparar un instrumento con `horizonDays` al vencimiento.
 * - Menos de 30 días: sin comparación (el PF mínimo típico es 30d).
 * - 30 o más: usa el tramo estándar más largo ≤ horizonte que publique el proveedor
 *   (30 → 60 → 90 → 365), respetando tramos por monto.
 *   A 365 días, un tramo 360–360 cuenta como 1 año si nadie cubre 365.
 */
export function resolvePlazoFijoRateForHorizon(
  row: PlazoFijoRateSource,
  horizonDays: number,
  amount?: number,
): { tna: number; plazoKey: string } | null {
  if (!(horizonDays >= 30)) return null

  const columns = [...STANDARD_PLAZO_COLUMNS]
    .filter((column) => column.plazoMinDias <= horizonDays)
    .sort((a, b) => b.plazoMinDias - a.plazoMinDias)

  for (const column of columns) {
    const match = resolvePlazoFijoRateAtDays(row, column.plazoMinDias, amount)
    if (match && match.tna > 0) {
      return { tna: match.tna, plazoKey: match.plazoKey ?? column.key }
    }
  }

  return null
}

/** TNA por columna estándar (30/60/90/365) para el monto dado; null si no aplica. */
export function resolvePlazoFijoRatesByStandardPlazo(
  row: PlazoFijoRateSource,
  amount?: number,
): Record<string, number | null> {
  return Object.fromEntries(
    STANDARD_PLAZO_COLUMNS.map((column) => {
      const match = resolvePlazoFijoRateAtDays(row, column.plazoMinDias, amount)
      return [column.key, match && match.tna > 0 ? match.tna : null]
    }),
  )
}

function normalizeEtiqueta(etiqueta: string | null | undefined): string {
  return etiqueta?.trim() ?? ''
}

function isGenericTasa(tasa: TasaPlazoFijo): boolean {
  return (
    normalizeEtiqueta(tasa.etiqueta) === '' && tasa.montoMinimo == null && tasa.montoMaximo == null
  )
}

interface PlazoFijoProductGroup {
  etiqueta: string
  montoMinimo: number | null
  montoMaximo: number | null
  tasas: TasaPlazoFijo[]
  displayKeys: Set<string>
}

function compareProductGroups(a: PlazoFijoProductGroup, b: PlazoFijoProductGroup): number {
  const minA = a.montoMinimo ?? Number.NEGATIVE_INFINITY
  const minB = b.montoMinimo ?? Number.NEGATIVE_INFINITY
  if (minA !== minB) return minA - minB
  const maxA = a.montoMaximo ?? Number.POSITIVE_INFINITY
  const maxB = b.montoMaximo ?? Number.POSITIVE_INFINITY
  if (maxA !== maxB) return maxA - maxB
  return a.etiqueta.localeCompare(b.etiqueta, 'es')
}

export interface PlazoFijoProductSlice {
  etiqueta: string
  montoMinimo: number | null
  montoMaximo: number | null
  tasas: TasaPlazoFijo[]
  productLabel?: string
  omitCellLabels: boolean
  /** Ningún producto publica 30 días: la TNA raíz queda en la primera fila. */
  showRootTnaAt30d: boolean
}

export interface PlazoFijoProductSplit {
  split: boolean
  groups: PlazoFijoProductSlice[]
}

/**
 * Parte las tasas de una entidad en un producto por (etiqueta, monto).
 * Con un solo grupo, o ninguno, devuelve una fila con todas las tasas.
 * Las tasas genéricas (sin etiqueta ni montos) se copian a cada producto
 * en los plazos que ese producto no publica.
 */
export function splitPlazoFijoProducts(
  tasas: TasaPlazoFijo[] | undefined,
  currency: PlazoFijoCurrency = 'ARS',
): PlazoFijoProductSplit {
  const all = tasas ?? []
  const single: PlazoFijoProductSplit = {
    split: false,
    groups: [
      {
        etiqueta: '',
        montoMinimo: null,
        montoMaximo: null,
        tasas: all,
        omitCellLabels: false,
        showRootTnaAt30d: false,
      },
    ],
  }

  const groups = new Map<string, PlazoFijoProductGroup>()
  for (const tasa of all) {
    if (!(tasa.tna > 0)) continue
    const displayKey = getDisplayPlazoKey(tasa)
    if (!displayKey) continue
    const etiqueta = normalizeEtiqueta(tasa.etiqueta)
    const id = `${etiqueta}\0${tasa.montoMinimo ?? ''}\0${tasa.montoMaximo ?? ''}`
    let group = groups.get(id)
    if (!group) {
      group = {
        etiqueta,
        montoMinimo: tasa.montoMinimo,
        montoMaximo: tasa.montoMaximo,
        tasas: [],
        displayKeys: new Set(),
      }
      groups.set(id, group)
    }
    group.displayKeys.add(displayKey)
    group.tasas.push(tasa)
  }

  const products = [...groups.values()].filter((group) => !isGenericGroup(group))
  if (products.length <= 1) return single

  products.sort(compareProductGroups)
  const genericDisplayed = all.filter(
    (tasa) => tasa.tna > 0 && isGenericTasa(tasa) && getDisplayPlazoKey(tasa),
  )
  const someGroupHas30 =
    products.some((group) => group.displayKeys.has('30')) ||
    genericDisplayed.some((tasa) => getDisplayPlazoKey(tasa) === '30')

  return {
    split: true,
    groups: products.map((group, index) => {
      const own = all.filter(
        (tasa) =>
          tasa.tna > 0 &&
          normalizeEtiqueta(tasa.etiqueta) === group.etiqueta &&
          tasa.montoMinimo === group.montoMinimo &&
          tasa.montoMaximo === group.montoMaximo,
      )
      for (const genericTasa of genericDisplayed) {
        const key = getDisplayPlazoKey(genericTasa)
        if (!key || group.displayKeys.has(key)) continue
        own.push(genericTasa)
      }
      return {
        etiqueta: group.etiqueta,
        montoMinimo: group.montoMinimo,
        montoMaximo: group.montoMaximo,
        tasas: own,
        productLabel: buildTierLabel(
          {
            etiqueta: group.etiqueta || undefined,
            montoMinimo: group.montoMinimo,
            montoMaximo: group.montoMaximo,
            plazoMinDias: 0,
            plazoMaxDias: null,
            tna: 0,
          },
          currency,
        ),
        omitCellLabels: true,
        showRootTnaAt30d: index === 0 && !someGroupHas30,
      }
    }),
  }
}

function isGenericGroup(group: PlazoFijoProductGroup): boolean {
  return group.etiqueta === '' && group.montoMinimo == null && group.montoMaximo == null
}

/** `rowKey` estable de un producto. La fila única de la entidad no usa este sufijo. */
export function plazoFijoProductRowKey(
  entidad: string,
  etiqueta: string,
  montoMinimo: number | null,
  montoMaximo: number | null,
): string {
  return [entidad, etiqueta, montoMinimo ?? '', montoMaximo ?? ''].join('|')
}

export interface PlazoFijoEntitySource {
  entidad: string
  institution: string
  logo: string
  url: string
  fecha?: string
  fechaAnterior?: string
  condicionesCorto?: string
  tasas?: TasaPlazoFijo[]
  /** TNA raíz en decimal (0,23 = 23%). */
  rootTnaDecimal: number
  currency?: PlazoFijoCurrency
}

function applySingleRowRoot(
  ratesByPlazo: Record<string, PlazoFijoRateCell[]>,
  rootTnaDecimal: number,
  currency: PlazoFijoCurrency,
): Record<string, PlazoFijoRateCell[]> {
  if (!(rootTnaDecimal > 0)) return ratesByPlazo
  if (currency === 'USD') {
    if (ratesByPlazo['30']?.length) return ratesByPlazo
    return { ...ratesByPlazo, '30': [{ tna: rootTnaDecimal * 100 }] }
  }
  return mergeRootTnaFor30d(ratesByPlazo, rootTnaDecimal)
}

function ratesLookEmpty(ratesByPlazo: Record<string, PlazoFijoRateCell[]>): boolean {
  return Object.keys(ratesByPlazo).length === 0
}

function sortTnaFromRates(ratesByPlazo: Record<string, PlazoFijoRateCell[]>): number {
  return Math.max(
    ...Object.values(ratesByPlazo).flatMap((cells) => cells.map((cell) => cell.tna)),
    0,
  )
}

function withRootTnaAt30d(
  tasas: TasaPlazoFijo[],
  group: PlazoFijoProductSlice,
  rootTnaDecimal: number,
): TasaPlazoFijo[] {
  if (!group.showRootTnaAt30d || !(rootTnaDecimal > 0)) return tasas
  if (tasas.some((tasa) => getDisplayPlazoKey(tasa) === '30')) return tasas
  return [
    ...tasas,
    {
      montoMinimo: group.montoMinimo,
      montoMaximo: group.montoMaximo,
      plazoMinDias: 30,
      plazoMaxDias: 30,
      tna: rootTnaDecimal,
      etiqueta: group.etiqueta || undefined,
    },
  ]
}

/** Filas de tabla de una entidad. Una fila si hay un solo producto; si no, una por producto. */
export function mapPlazoFijoEntityToRows(source: PlazoFijoEntitySource): PlazoFijoTableRow[] {
  const currency = source.currency ?? 'ARS'
  const columns = currency === 'USD' ? USD_PLAZO_COLUMNS : ARS_PLAZO_COLUMNS
  const split = splitPlazoFijoProducts(source.tasas, currency)
  const rows: PlazoFijoTableRow[] = []

  for (const group of split.groups) {
    const tasas = split.split
      ? withRootTnaAt30d(group.tasas, group, source.rootTnaDecimal)
      : (source.tasas ?? [])
    let ratesByPlazo = groupRatesByPlazoKey(tasas, {
      currency,
      includeLabels: !group.omitCellLabels,
    })
    if (!split.split) {
      ratesByPlazo = applySingleRowRoot(ratesByPlazo, source.rootTnaDecimal, currency)
    }
    if (ratesLookEmpty(ratesByPlazo)) continue

    const sortTnaByPlazo = Object.fromEntries(
      columns.map((column) => [column.key, getMaxTnaForPlazoKey(ratesByPlazo, column.key)]),
    )
    const sortTna = sortTnaFromRates(ratesByPlazo)
    // La TNA de 30 días cubre 30–44 días; en un producto es la suya, no la de la entidad.
    const rootTna = split.split ? (sortTnaByPlazo['30'] ?? 0) : source.rootTnaDecimal * 100
    rows.push({
      rowKey: split.split
        ? plazoFijoProductRowKey(
            source.entidad,
            group.etiqueta,
            group.montoMinimo,
            group.montoMaximo,
          )
        : source.entidad,
      entidad: source.entidad,
      institution: source.institution,
      logo: source.logo,
      url: source.url,
      fecha: source.fecha,
      fechaAnterior: source.fechaAnterior,
      condicionesCorto: split.split ? group.productLabel : source.condicionesCorto,
      tasas,
      rootTna: rootTna > 0 ? rootTna : undefined,
      montoMinimo: split.split ? group.montoMinimo : undefined,
      montoMaximo: split.split ? group.montoMaximo : undefined,
      ratesByPlazo,
      sortTna,
      sortTnaByPlazo,
      sortTna30d: sortTnaByPlazo['30'] ?? 0,
    })
  }

  return rows
}

/** Orden de la tabla: mejor TNA a 30 días, luego TNA, entidad y monto más bajo. */
export function comparePlazoFijoTableRows(a: PlazoFijoTableRow, b: PlazoFijoTableRow): number {
  if (b.sortTna30d !== a.sortTna30d) return b.sortTna30d - a.sortTna30d
  if (b.sortTna !== a.sortTna) return b.sortTna - a.sortTna
  const byEntity = a.entidad.localeCompare(b.entidad, 'es')
  if (byEntity) return byEntity
  const minA = a.montoMinimo ?? Number.NEGATIVE_INFINITY
  const minB = b.montoMinimo ?? Number.NEGATIVE_INFINITY
  if (minA !== minB) return minA - minB
  const maxA = a.montoMaximo ?? Number.POSITIVE_INFINITY
  const maxB = b.montoMaximo ?? Number.POSITIVE_INFINITY
  if (maxA !== maxB) return maxA - maxB
  return (a.condicionesCorto ?? '').localeCompare(b.condicionesCorto ?? '', 'es')
}

/** Oculta columnas opcionales que ninguna fila publica. */
export function plazoColumnsWithData(
  columns: PlazoFijoPlazoColumn[],
  rows: Array<{ ratesByPlazo: Record<string, Array<{ tna: number }> | undefined> }>,
  optionalKeys: readonly string[],
): PlazoFijoPlazoColumn[] {
  const optional = new Set(optionalKeys)
  return columns.filter((column) => {
    if (!optional.has(column.key)) return true
    return rows.some((row) => row.ratesByPlazo[column.key]?.some((cell) => cell.tna > 0))
  })
}

export interface PlazoFijoChartItem {
  institution: string
  tna: number
  logo: string
  typeLabel: string
}

function bestDisplayedTnaAtDays(row: PlazoFijoRateSource, days: number): number {
  let best = 0
  for (const tasa of row.tasas ?? []) {
    if (!(tasa.tna > 0) || isExcludedPlazoTasa(tasa)) continue
    const alias365 = isYearAliasTasa(tasa, days)
    if (!getDisplayPlazoKey(tasa) && !alias365) continue
    if (!tasaMatchesDays(tasa, days) && !alias365) continue
    best = Math.max(best, tasa.tna * 100)
  }
  if (!(best > 0) && row.rootTna && row.rootTna > 0 && days >= 30 && days <= 44) return row.rootTna
  return best
}

/** Una barra por entidad: la mejor TNA en los días pedidos, o `sortTna` si no hay días. */
export function collapsePlazoFijoChartItems(
  rows: PlazoFijoTableRow[],
  options: { typeLabel: string; days?: number },
): PlazoFijoChartItem[] {
  const best = new Map<string, PlazoFijoChartItem>()
  for (const row of rows) {
    const tna = options.days == null ? row.sortTna : bestDisplayedTnaAtDays(row, options.days)
    if (!(tna > 0)) continue
    const current = best.get(row.institution)
    if (current && current.tna >= tna) continue
    best.set(row.institution, {
      institution: row.institution,
      tna,
      logo: row.logo,
      typeLabel: options.typeLabel,
    })
  }
  return [...best.values()].sort(
    (a, b) => b.tna - a.tna || a.institution.localeCompare(b.institution, 'es'),
  )
}

/**
 * `?pf=` guardado con el nombre de la entidad sigue eligiendo el primer
 * producto de esa entidad que tenga tasa para el monto.
 */
export function resolveSavedPlazoFijoOption<T extends { value: string }>(
  query: string,
  options: T[],
  rows: Array<{ rowKey: string; entidad: string }>,
): T | undefined {
  const trimmed = query.trim()
  if (!trimmed) return undefined
  const exact = options.find((option) => option.value === trimmed)
  if (exact) return exact
  const known = rows.find((row) => row.rowKey === trimmed || row.entidad === trimmed)
  const entidad = known?.entidad ?? trimmed
  return options.find((option) =>
    rows.some((row) => row.rowKey === option.value && row.entidad === entidad),
  )
}

/** En el comparador, el producto entra al nombre solo si la entidad tiene varias filas. */
export function plazoFijoCompararLabel(
  row: { institution: string; entidad: string; condicionesCorto?: string },
  rows: Array<{ entidad: string }>,
): string {
  const several = rows.filter((item) => item.entidad === row.entidad).length > 1
  const product = row.condicionesCorto?.trim()
  if (several && product) return `${row.institution} · ${product}`
  return row.institution
}
