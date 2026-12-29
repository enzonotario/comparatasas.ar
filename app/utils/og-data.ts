import { dedupePlazoFijoEntities, getPlazoFijoShortName } from '../lib/mappings/plazo-fijo'

export interface OgTopItem {
  name: string
  rate: string
}

const ACCOUNT_NAMES = ['CARREFOUR BANCO', 'FIWIND', 'NARANJA X', 'UALA']
const ACCOUNT_BLACKLIST: string[] = []

function isBlacklisted(name: string): boolean {
  return ACCOUNT_BLACKLIST.some((b) => b.toLowerCase() === name.toLowerCase())
}

export function formatTna(pct: number): string {
  return `${pct.toFixed(1)}% TNA`
}

export function formatApy(pct: number): string {
  return `${pct.toFixed(1)}% APY`
}

/** Fecha formateada para updatedAt de las imágenes OG (timezone Argentina, mes largo). */
export function ogUpdatedAtDate(date: Date = new Date()): string {
  return date.toLocaleDateString('es-AR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Argentina/Buenos_Aires',
  })
}

export function calcFundTna(newerVcp: number, olderVcp: number, days: number): number {
  if (days <= 0 || olderVcp <= 0) return 0
  return ((newerVcp - olderVcp) / olderVcp / days) * 365
}

export function top3Accounts(data: Array<{ fondo: string; tna: number }>): OgTopItem[] {
  return data
    .filter((a) => ACCOUNT_NAMES.includes(a.fondo) && !isBlacklisted(a.fondo))
    .sort((a, b) => b.tna - a.tna)
    .slice(0, 3)
    .map((a) => ({ name: a.fondo, rate: formatTna(a.tna * 100) }))
}

export function top3PlazosFijos(
  data: Array<{
    entidad: string
    tnaClientes: number
    tasas?: Array<{ tna: number }>
  }>,
): OgTopItem[] {
  const flat = dedupePlazoFijoEntities(data).flatMap((item) => {
    if (item.tasas?.length) {
      return item.tasas.map((tasa) => ({ entidad: item.entidad, tnaClientes: tasa.tna }))
    }
    return [{ entidad: item.entidad, tnaClientes: item.tnaClientes }]
  })

  return flat
    .filter((a) => a.tnaClientes > 0)
    .sort((a, b) => b.tnaClientes - a.tnaClientes)
    .slice(0, 3)
    .map((a) => ({
      name: getPlazoFijoShortName(a.entidad),
      rate: formatTna(a.tnaClientes * 100),
    }))
}

/** Fondos procesados como en la sección Rendimiento variable de cuentas-billeteras */
export interface ProcessedFundForOg {
  fondo: string
  displayName?: string
  tna: number
  meta?: { showInAccounts?: boolean; showInFunds?: boolean }
}

/**
 * Top 3 fondos a partir de la misma lista que la sección "Rendimiento variable"
 * en cuentas-billeteras (resolvedFundsAccounts: showInAccounts + showInFunds).
 */
export function top3Funds(funds: ProcessedFundForOg[]): OgTopItem[] {
  return funds
    .sort((a, b) => b.tna - a.tna)
    .slice(0, 3)
    .map((f) => ({
      name: f.displayName ?? f.fondo,
      rate: formatTna(f.tna * 100),
    }))
}

export function top3Crypto(
  data: Array<{ entidad: string; rendimientos: Array<{ moneda: string; apy: number }> }>,
): OgTopItem[] {
  return data
    .map((entity) => ({
      name: entity.entidad,
      maxApy: Math.max(0, ...entity.rendimientos.map((r) => r.apy)),
    }))
    .filter((e) => e.maxApy > 0)
    .sort((a, b) => b.maxApy - a.maxApy)
    .slice(0, 3)
    .map((e) => ({ name: e.name, rate: formatApy(e.maxApy) }))
}

export function top3Hipotecarios(
  data: Array<{ nombreComercial: string; tna: number }>,
): OgTopItem[] {
  return data
    .sort((a, b) => a.tna - b.tna)
    .slice(0, 3)
    .map((a) => ({ name: a.nombreComercial, rate: formatTna(a.tna) }))
}

/** Minimal shape of a `traffic-summary.json` window used by the Datos Abiertos OG card. */
export interface OgTrafficWindowInput {
  key: string
  start_date: string
  end_date: string
  sessions: number
  active_users: number
  previous?: { sessions: number; active_users: number } | null
}

/** Minimal shape of a `clicks-by-window.json` window used by the Datos Abiertos OG card. */
export interface OgClicksWindowInput {
  start_date: string
  end_date: string
  total_clicks: number
  previous?: { total_clicks: number } | null
  top_providers: Array<{ provider: string; total_clicks: number }>
}

export interface OgOpenDataKpi {
  label: string
  value: string
  /** Signed change vs the previous period (e.g. `+4,1%`), absent without history. */
  delta?: string
  trend?: 'up' | 'down' | 'flat'
}

export interface OgOpenDataProvider {
  name: string
  clicks: string
}

export interface OgOpenDataSnapshot {
  /** `DD/MM/YYYY al DD/MM/YYYY`. */
  range: string
  kpis: OgOpenDataKpi[]
  providers: OgOpenDataProvider[]
}

const ogIntegerFormat = new Intl.NumberFormat('es-AR')
const ogPercentFormat = new Intl.NumberFormat('es-AR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

function ymdToDisplay(ymd: string): string | null {
  const match = /^(\d{4})(\d{2})(\d{2})$/.exec(ymd)
  return match ? `${match[3]}/${match[2]}/${match[1]}` : null
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

/** Change vs the previous period as a signed percentage, or nothing without a valid baseline. */
export function formatOgDelta(
  current: number,
  previous: number | null | undefined,
): Pick<OgOpenDataKpi, 'delta' | 'trend'> {
  if (!isCount(previous) || previous === 0 || !isCount(current)) return {}
  const pct = (current / previous - 1) * 100
  const rounded = Math.round(pct * 10) / 10
  if (rounded === 0) return { delta: '0,0%', trend: 'flat' }
  const sign = rounded > 0 ? '+' : '-'
  return {
    delta: `${sign}${ogPercentFormat.format(Math.abs(rounded))}%`,
    trend: rounded > 0 ? 'up' : 'down',
  }
}

/**
 * Data for the Datos Abiertos OG card: last-`windowKey` traffic and click KPIs plus
 * the top providers by outbound clicks. Returns null when either source is missing
 * or malformed, so the page falls back to the static branded card.
 */
export function buildOpenDataOgSnapshot(
  traffic: { windows?: OgTrafficWindowInput[] } | null | undefined,
  clicks: { windows?: Partial<Record<string, OgClicksWindowInput>> } | null | undefined,
  { windowKey = '30d', maxProviders = 5 }: { windowKey?: string; maxProviders?: number } = {},
): OgOpenDataSnapshot | null {
  const visits = traffic?.windows?.find((window) => window?.key === windowKey)
  const outbound = clicks?.windows?.[windowKey]
  if (!visits || !outbound) return null
  if (!isCount(visits.sessions) || !isCount(visits.active_users)) return null
  if (!isCount(outbound.total_clicks)) return null

  const start = ymdToDisplay(visits.start_date)
  const end = ymdToDisplay(visits.end_date)
  if (!start || !end) return null

  const kpis: OgOpenDataKpi[] = [
    {
      label: 'Sesiones',
      value: ogIntegerFormat.format(visits.sessions),
      ...formatOgDelta(visits.sessions, visits.previous?.sessions),
    },
    {
      label: 'Usuarios únicos',
      value: ogIntegerFormat.format(visits.active_users),
      ...formatOgDelta(visits.active_users, visits.previous?.active_users),
    },
    {
      label: 'Clics salientes',
      value: ogIntegerFormat.format(outbound.total_clicks),
      ...formatOgDelta(outbound.total_clicks, outbound.previous?.total_clicks),
    },
  ]

  const providers = (Array.isArray(outbound.top_providers) ? outbound.top_providers : [])
    .filter(
      (row) =>
        typeof row?.provider === 'string' && row.provider.trim() && isCount(row.total_clicks),
    )
    .filter((row) => row.total_clicks > 0)
    .sort((a, b) => b.total_clicks - a.total_clicks || a.provider.localeCompare(b.provider))
    .slice(0, maxProviders)
    .map((row) => ({ name: row.provider, clicks: ogIntegerFormat.format(row.total_clicks) }))

  return { range: `${start} al ${end}`, kpis, providers }
}
