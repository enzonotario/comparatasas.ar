/**
 * Open analytics data ("Datos Abiertos"): types, endpoint catalog and pure
 * transforms for the static JSON files generated daily by
 * `scripts/generate-analytics-api.ts` into `public/api/analytics/`.
 *
 * Dates in the source files are `YYYYMMDD` strings.
 */

import { analyticsSectionLabel, sectionForCategory } from './analytics-categories'

export const OPEN_DATA_BASE_PATH = '/api/analytics'
export const OPEN_DATA_SITE_URL = 'https://comparatasas.ar'

export type AnalyticsEventType = 'click' | 'provider_click' | 'sponsor_click' | (string & {})

export interface EventTypeTotal {
  event_type: AnalyticsEventType
  total_clicks: number
}

export interface ProviderTotal {
  provider: string
  total_clicks: number
}

export interface TopProvider extends ProviderTotal {
  days_active: number
}

export interface AnalyticsSummary {
  total_records: number
  /** Outbound clicks deduplicated per day and provider. */
  total_clicks: number
  /** Raw sum of all events (`click` overlaps `provider_click`, which includes sponsor clicks). */
  total_events?: number
  unique_providers: number
  days_tracked: number
  first_date: string
  last_date: string
  by_event_type: EventTypeTotal[]
  top_providers: TopProvider[]
  generated_at: string
}

export interface DailyTrendRow {
  date: string
  event_type: AnalyticsEventType
  clicks: number
}

export interface DailyCategoryRow {
  date: string
  categories: Record<string, number>
  total: number
}

export interface ClicksByDateRow {
  date: string
  total_clicks: number
}

export interface CategoryTotal {
  category: string
  /** Site section (`CATEGORY_SECTION`); present since the section endpoints. */
  section?: string
  total_clicks: number
  provider_count: number
  top_providers: Array<{ provider: string; clicks: number }>
}

export interface EventTypeStatRow {
  event_name: AnalyticsEventType
  has_category: 'con_categoria' | 'sin_categoria'
  total_clicks: number
  unique_providers: number
  days_tracked: number
}

export interface EventTypeStats {
  legacy: EventTypeStatRow[]
  new_events: EventTypeStatRow[]
  summary: {
    total_legacy: number
    total_new: number
    total_events?: number
    deduplicated_total?: number
    with_category: number
    without_category: number
  }
}

export interface ProviderComparisonRow {
  provider: string
  event_type: AnalyticsEventType
  total_clicks: number
  avg_daily_clicks: number
}

export interface ProviderTrendRow {
  date: string
  provider: string
  clicks: number
}

export type TopProvidersByCategory = Record<string, TopProvider[]>

export interface OpenDataEndpoint {
  file: string
  title: string
  description: string
  /** Site traffic file; published after the first production traffic sync. */
  traffic?: boolean
  /** Published from the next production sync on; drop the flag once the file exists. */
  pendingSync?: boolean
}

export const OPEN_DATA_ENDPOINTS: readonly OpenDataEndpoint[] = [
  {
    file: 'summary.json',
    title: 'Resumen',
    description:
      'Totales generales: clics salientes sin duplicar (total_clicks), suma bruta de eventos (total_events), proveedores únicos, días registrados, rango de fechas, eventos por tipo y top 5 de proveedores.',
  },
  {
    file: 'daily-trend.json',
    title: 'Tendencia diaria por tipo de evento',
    description:
      'Clics sin duplicar por día (últimos 30 días), separados según su origen: clic a proveedor (incluye sponsors) o solo el clic automático de GA. Las partes suman el total diario.',
  },
  {
    file: 'daily-trend-by-category.json',
    title: 'Tendencia diaria por categoría',
    description:
      'Clics sin duplicar por día (últimos 30 días) desglosados por categoría de producto.',
  },
  {
    file: 'clicks-by-date.json',
    title: 'Clics por fecha',
    description: 'Total de clics sin duplicar por día (últimos 30 días).',
  },
  {
    file: 'clicks-by-category.json',
    title: 'Clics por categoría',
    description:
      'Total de clics sin duplicar por categoría, cantidad de proveedores y los 5 proveedores con más clics de cada una.',
  },
  {
    file: 'clicks-by-section.json',
    title: 'Clics por sección',
    description:
      'Clics sin duplicar por sección del sitio (Cuentas y Billeteras, Plazos Fijos…), con el desglose por categoría y los 5 proveedores con más clics, sin repetir proveedores entre categorías.',
    pendingSync: true,
  },
  {
    file: 'daily-trend-by-section.json',
    title: 'Tendencia diaria por sección',
    description: 'Clics sin duplicar por día (últimos 30 días) desglosados por sección del sitio.',
    pendingSync: true,
  },
  {
    file: 'top-providers-by-section.json',
    title: 'Top proveedores por sección',
    description:
      'Ranking completo de proveedores dentro de cada sección; un proveedor presente en varias categorías de la sección aparece una sola vez.',
    pendingSync: true,
  },
  {
    file: 'clicks-by-window.json',
    title: 'Clics por período',
    description:
      'Totales sin duplicar de los últimos 7, 30 y 90 días y desde el inicio (hasta el último día completo): eventos por tipo, categorías, top proveedores (también por categoría) y comparación por origen. Incluye clics diarios de los últimos 90 días y mensuales desde el inicio.',
    pendingSync: true,
  },
  {
    file: 'clicks-by-event-type.json',
    title: 'Eventos por tipo',
    description:
      'Cantidad bruta de cada evento de GA. El clic automático (click) se superpone con provider_click (que incluye los clics a sponsors), así que no se deben sumar.',
  },
  {
    file: 'clicks-by-provider.json',
    title: 'Clics por proveedor',
    description: 'Total de clics sin duplicar para cada proveedor desde el inicio del registro.',
  },
  {
    file: 'event-type-stats.json',
    title: 'Estadísticas por tipo de evento',
    description:
      'Eventos brutos por tipo, con y sin categoría: legacy es el clic automático de GA (click) y new_events, los eventos propios del sitio. Incluye el total sin duplicar (summary.deduplicated_total).',
  },
  {
    file: 'provider-comparison.json',
    title: 'Comparación de proveedores',
    description:
      'Clics sin duplicar de cada proveedor según su origen (provider_click, que incluye los clics a sponsors, o solo el clic automático de GA) y promedio por día con clics.',
  },
  {
    file: 'provider-trend.json',
    title: 'Tendencia por proveedor',
    description: 'Clics sin duplicar por día y proveedor para todo el período registrado.',
  },
  {
    file: 'top-providers.json',
    title: 'Top proveedores',
    description:
      'Los 10 proveedores con más clics sin duplicar y la cantidad de días con actividad.',
  },
  {
    file: 'top-providers-by-category.json',
    title: 'Top proveedores por categoría',
    description: 'Ranking completo de proveedores dentro de cada categoría.',
  },
  {
    file: 'traffic-summary.json',
    title: 'Visitas: resumen por período',
    description:
      'Usuarios únicos, sesiones y páginas vistas de los últimos 7, 30 y 90 días y desde el inicio, calculados por Google Analytics para cada período.',
    traffic: true,
  },
  {
    file: 'traffic-daily.json',
    title: 'Visitas por día',
    description:
      'Usuarios, usuarios nuevos, sesiones, páginas vistas y engagement de cada día. Los usuarios son únicos solo dentro del día.',
    traffic: true,
  },
  {
    file: 'traffic-monthly.json',
    title: 'Visitas por mes',
    description: 'Las mismas métricas por mes; los usuarios son únicos dentro de cada mes.',
    traffic: true,
  },
  {
    file: 'traffic-sections.json',
    title: 'Páginas vistas por sección',
    description:
      'Páginas vistas agrupadas por sección del sitio. En la raíz, los últimos 30 días; en windows, los últimos 7, 30 y 90 días y desde el inicio.',
    traffic: true,
  },
  {
    file: 'traffic-pages.json',
    title: 'Páginas más vistas',
    description:
      'Las 50 páginas con más vistas y sus usuarios. En la raíz, los últimos 30 días; en windows, cada período (7, 30, 90 días y desde el inicio).',
    traffic: true,
  },
  {
    file: 'traffic-devices.json',
    title: 'Visitas por dispositivo',
    description:
      'Usuarios, sesiones y páginas vistas por tipo de dispositivo. En la raíz, los últimos 30 días; en windows, cada período.',
    traffic: true,
  },
  {
    file: 'traffic-channels.json',
    title: 'Visitas por canal',
    description:
      'Usuarios, sesiones y páginas vistas por canal de adquisición. En la raíz, los últimos 30 días; en windows, cada período.',
    traffic: true,
  },
  {
    file: 'traffic-geo.json',
    title: 'Visitas por país y provincia',
    description:
      'Usuarios, sesiones y páginas vistas por país (código ISO en countries) y por provincia de Argentina (regions, como las informa Google Analytics). En la raíz, los últimos 30 días; en windows, cada período.',
    traffic: true,
    pendingSync: true,
  },
  {
    file: 'traffic-new-returning.json',
    title: 'Usuarios nuevos y recurrentes',
    description:
      'Usuarios, sesiones y páginas vistas de visitantes nuevos y recurrentes. En la raíz, los últimos 30 días; en windows, cada período.',
    traffic: true,
    pendingSync: true,
  },
  {
    file: 'traffic-landing-pages.json',
    title: 'Páginas de entrada',
    description:
      'Las 20 páginas por las que más sesiones empiezan, con rutas normalizadas (sin parámetros ni barra final). En la raíz, los últimos 30 días; en windows, cada período.',
    traffic: true,
    pendingSync: true,
  },
  {
    file: 'traffic-hours.json',
    title: 'Actividad por hora',
    description:
      'Usuarios, sesiones y páginas vistas por hora del día (0 a 23, hora de Argentina). En la raíz, los últimos 30 días; en windows, cada período.',
    traffic: true,
    pendingSync: true,
  },
  {
    file: 'traffic-os.json',
    title: 'Visitas por sistema operativo',
    description:
      'Usuarios, sesiones y páginas vistas por sistema operativo. En la raíz, los últimos 30 días; en windows, cada período.',
    traffic: true,
    pendingSync: true,
  },
]

export function openDataEndpointPath(file: string): string {
  return `${OPEN_DATA_BASE_PATH}/${file}`
}

export function openDataEndpointUrl(file: string): string {
  return `${OPEN_DATA_SITE_URL}${openDataEndpointPath(file)}`
}

const EVENT_TYPE_LABELS: Record<string, string> = {
  click: 'Clic saliente (automático de GA)',
  provider_click: 'Clic a proveedor',
}

/**
 * Sponsors are providers: `sponsor_click` (in JSON generated before the merge) counts as
 * `provider_click`. Other event types are unchanged.
 */
export function reportedEventType(eventType: string): string {
  return eventType === 'sponsor_click' ? 'provider_click' : eventType
}

/** Sums rows of the same reported event type (`sponsor_click` into `provider_click`). */
export function mergeEventTypeTotals(rows: readonly EventTypeTotal[]): EventTypeTotal[] {
  const totals = new Map<string, number>()
  for (const row of rows) {
    const type = reportedEventType(row.event_type)
    totals.set(type, (totals.get(type) ?? 0) + Number(row.total_clicks || 0))
  }
  return [...totals.entries()].map(([event_type, total_clicks]) => ({ event_type, total_clicks }))
}

/**
 * Labels for deduplicated click sources (daily trend, provider comparison): there `click`
 * only holds the automatic clicks in excess of the site's own events.
 */
const CLICK_SOURCE_LABELS: Record<string, string> = {
  ...EVENT_TYPE_LABELS,
  click: 'Solo automático de GA',
}

/** Fixed order so each event type keeps its color across charts. */
export const EVENT_TYPE_ORDER = ['click', 'provider_click'] as const

/** Label for raw event counts. */
export function eventTypeLabel(eventType: string): string {
  return EVENT_TYPE_LABELS[eventType] ?? eventType
}

/** Label for a deduplicated click source. */
export function clickSourceLabel(source: string): string {
  return CLICK_SOURCE_LABELS[source] ?? source
}

/** `20261212` → `2026-12-12`. Returns the input unchanged when it is not `YYYYMMDD`. */
export function ymdToIso(ymd: string): string {
  const match = /^(\d{4})(\d{2})(\d{2})$/.exec(ymd)
  if (!match) return ymd
  return `${match[1]}-${match[2]}-${match[3]}`
}

/** `20261212` → `12/12/2026` (es-AR numeric). */
export function formatYmd(ymd: string | null | undefined): string {
  if (!ymd) return '—'
  const match = /^(\d{4})(\d{2})(\d{2})$/.exec(ymd)
  if (!match) return ymd
  return `${match[3]}/${match[2]}/${match[1]}`
}

/** `2026-12-12` → `12/12`, for compact axis ticks. */
export function formatIsoDayMonth(iso: string): string {
  const match = /^\d{4}-(\d{2})-(\d{2})$/.exec(iso)
  if (!match) return iso
  return `${match[2]}/${match[1]}`
}

/** One row per (date, series), with ISO dates, sorted by date ascending. */
export interface SeriesPoint {
  date: string
  series: string
  value: number
}

function addIsoDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export function buildDailyEventSeries(rows: DailyTrendRow[]): {
  points: SeriesPoint[]
  series: string[]
} {
  const totals = new Map<string, number>()
  for (const row of rows) {
    const key = `${row.date}|${reportedEventType(row.event_type)}`
    totals.set(key, (totals.get(key) ?? 0) + Number(row.clicks || 0))
  }

  const present = new Set(rows.map((row) => reportedEventType(String(row.event_type))))
  const ordered = [
    ...EVENT_TYPE_ORDER.filter((type) => present.has(type)),
    ...[...present].filter((type) => !(EVENT_TYPE_ORDER as readonly string[]).includes(type)),
  ]

  const points: SeriesPoint[] = [...totals.entries()].map(([key, value]) => {
    const [date, eventType] = key.split('|') as [string, string]
    return { date: ymdToIso(date), series: clickSourceLabel(eventType), value }
  })

  return {
    points: points.sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        ordered.findIndex((t) => clickSourceLabel(t) === a.series) -
          ordered.findIndex((t) => clickSourceLabel(t) === b.series),
    ),
    series: ordered.map(clickSourceLabel),
  }
}

export const OTHER_CATEGORIES_LABEL = 'Resto de categorías'

/**
 * Stacks the `maxSeries` categories with the most clicks in the window and
 * folds the remainder into {@link OTHER_CATEGORIES_LABEL}.
 */
export function buildDailyCategorySeries(
  rows: DailyCategoryRow[],
  maxSeries = 5,
): { points: SeriesPoint[]; series: string[] } {
  const totals = new Map<string, number>()
  for (const row of rows) {
    for (const [category, clicks] of Object.entries(row.categories)) {
      totals.set(category, (totals.get(category) ?? 0) + clicks)
    }
  }

  const ranked = [...totals.entries()].sort((a, b) => b[1] - a[1]).map(([category]) => category)
  const top = ranked.slice(0, maxSeries)
  const topSet = new Set(top)
  const hasRest = ranked.length > top.length
  const series = hasRest ? [...top, OTHER_CATEGORIES_LABEL] : top

  const points: SeriesPoint[] = []
  const sortedRows = [...rows].sort((a, b) => a.date.localeCompare(b.date))
  for (const row of sortedRows) {
    let rest = 0
    const byCategory = new Map<string, number>()
    for (const [category, clicks] of Object.entries(row.categories)) {
      if (topSet.has(category)) byCategory.set(category, clicks)
      else rest += clicks
    }
    const date = ymdToIso(row.date)
    for (const category of top) {
      const value = byCategory.get(category)
      if (value) points.push({ date, series: category, value })
    }
    if (hasRest && rest > 0) points.push({ date, series: OTHER_CATEGORIES_LABEL, value: rest })
  }

  return { points, series }
}

export interface ProviderComparisonEntry {
  provider: string
  total: number
  byEventType: Record<string, number>
}

/**
 * Merges rows that map to the same provider name (several URLs can resolve
 * to one provider) and sorts by total clicks.
 */
export function aggregateProviderComparison(
  rows: ProviderComparisonRow[],
  limit = 15,
): ProviderComparisonEntry[] {
  const byProvider = new Map<string, ProviderComparisonEntry>()
  for (const row of rows) {
    const entry = byProvider.get(row.provider) ?? {
      provider: row.provider,
      total: 0,
      byEventType: {},
    }
    const clicks = Number(row.total_clicks || 0)
    entry.total += clicks
    const type = reportedEventType(row.event_type)
    entry.byEventType[type] = (entry.byEventType[type] ?? 0) + clicks
    byProvider.set(row.provider, entry)
  }
  return [...byProvider.values()].sort((a, b) => b.total - a.total).slice(0, limit)
}

/**
 * Daily clicks for one provider over the last `days` days of the dataset,
 * merging duplicate rows and filling days without clicks with zero.
 */
export function buildProviderTrend(
  rows: ProviderTrendRow[],
  provider: string,
  days = 90,
): SeriesPoint[] {
  if (!rows.length) return []

  let lastDate = ''
  const byDate = new Map<string, number>()
  for (const row of rows) {
    if (row.date > lastDate) lastDate = row.date
    if (row.provider !== provider) continue
    byDate.set(row.date, (byDate.get(row.date) ?? 0) + Number(row.clicks || 0))
  }
  if (!lastDate) return []

  const end = ymdToIso(lastDate)
  const start = addIsoDays(end, -(days - 1))
  const points: SeriesPoint[] = []
  for (let iso = start; iso <= end; iso = addIsoDays(iso, 1)) {
    points.push({
      date: iso,
      series: provider,
      value: byDate.get(iso.replaceAll('-', '')) ?? 0,
    })
  }
  return points
}

export const PROVIDER_COMPARISON_MAX = 6
export const PROVIDER_COMPARISON_DEFAULT_COUNT = 3

/**
 * Categorical palette for provider comparison lines. Validated for CVD
 * separation and lightness on both the light and dark chart surfaces.
 */
export const PROVIDER_COMPARISON_COLORS = [
  '#3b82f6',
  '#d97706',
  '#10b981',
  '#8b5cf6',
  '#ef4444',
  '#0891b2',
] as const

export interface ProviderTrendSeries {
  provider: string
  total: number
  points: SeriesPoint[]
}

/** One zero-filled daily series per provider, sharing the same date window. */
export function buildProviderTrendComparison(
  rows: ProviderTrendRow[],
  providers: readonly string[],
  days = 90,
): ProviderTrendSeries[] {
  return [...new Set(providers)].map((provider) => {
    const points = buildProviderTrend(rows, provider, days)
    return {
      provider,
      total: points.reduce((sum, point) => sum + point.value, 0),
      points,
    }
  })
}

/**
 * Default comparison: the providers with the most clicks inside the same
 * window the chart shows, so inactive all-time leaders are not preselected.
 */
export function defaultComparisonProviders(
  rows: readonly ProviderTrendRow[],
  count = PROVIDER_COMPARISON_DEFAULT_COUNT,
  days = 90,
): string[] {
  let lastDate = ''
  for (const row of rows) if (row.date > lastDate) lastDate = row.date
  if (!lastDate) return []

  const start = addIsoDays(ymdToIso(lastDate), -(days - 1)).replaceAll('-', '')
  const totals = new Map<string, number>()
  for (const row of rows) {
    if (row.date < start) continue
    totals.set(row.provider, (totals.get(row.provider) ?? 0) + Number(row.clicks || 0))
  }
  return [...totals.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, count)
    .map(([provider]) => provider)
}

/**
 * Colors follow the provider, not its position: providers that stay selected
 * keep their color and new ones take the first free palette slot.
 */
export function assignSeriesColors(
  providers: readonly string[],
  previous: Readonly<Record<string, string>> = {},
  palette: readonly string[] = PROVIDER_COMPARISON_COLORS,
): Record<string, string> {
  const result: Record<string, string> = {}
  const used = new Set<string>()
  for (const provider of providers) {
    const color = previous[provider]
    if (color && !used.has(color)) {
      result[provider] = color
      used.add(color)
    }
  }
  for (const provider of providers) {
    if (result[provider]) continue
    const free = palette.find((color) => !used.has(color)) ?? palette[0]!
    result[provider] = free
    used.add(free)
  }
  return result
}

// ---------------------------------------------------------------------------
// Site sections: categories grouped as in the navigation (Cuentas y Billeteras…).
// Derived from the category files, so they add up exactly to the category totals.
// ---------------------------------------------------------------------------

export interface SectionCategoryTotal {
  category: string
  total: number
}

export interface SectionTotal {
  section: string
  label: string
  total: number
  /** Distinct providers across the section's categories. */
  providerCount: number
  categories: SectionCategoryTotal[]
}

export function buildSectionTotals(
  categories: readonly CategoryTotal[],
  providersByCategory: Readonly<TopProvidersByCategory> = {},
): SectionTotal[] {
  const sections = new Map<string, { categories: SectionCategoryTotal[]; providers: Set<string> }>()
  for (const row of categories) {
    const section = sectionForCategory(row.category)
    const entry = sections.get(section) ?? { categories: [], providers: new Set<string>() }
    entry.categories.push({ category: row.category, total: Number(row.total_clicks || 0) })
    const providers = providersByCategory[row.category] ?? row.top_providers
    for (const provider of providers) entry.providers.add(provider.provider)
    sections.set(section, entry)
  }
  return [...sections.entries()]
    .map(([section, entry]) => ({
      section,
      label: analyticsSectionLabel(section),
      total: entry.categories.reduce((sum, item) => sum + item.total, 0),
      providerCount: entry.providers.size,
      categories: entry.categories.sort((a, b) => b.total - a.total),
    }))
    .sort((a, b) => b.total - a.total)
}

/** Daily category rows regrouped by section label (input for `buildDailyCategorySeries`). */
export function toDailySectionRows(rows: readonly DailyCategoryRow[]): DailyCategoryRow[] {
  return rows.map((row) => {
    const sections: Record<string, number> = {}
    for (const [category, clicks] of Object.entries(row.categories)) {
      const label = analyticsSectionLabel(sectionForCategory(category))
      sections[label] = (sections[label] ?? 0) + clicks
    }
    return { date: row.date, categories: sections, total: row.total }
  })
}

/**
 * Providers of a section with their clicks summed across its categories, so a provider
 * listed in both Cuenta Remunerada and Billetera appears once. `days_active` is the
 * largest per-category value (a lower bound of the section's active days).
 */
export function mergeSectionProviders(
  providersByCategory: Readonly<TopProvidersByCategory>,
  section: string,
): TopProvider[] {
  const merged = new Map<string, TopProvider>()
  for (const [category, providers] of Object.entries(providersByCategory)) {
    if (sectionForCategory(category) !== section) continue
    for (const row of providers) {
      const entry = merged.get(row.provider) ?? {
        provider: row.provider,
        total_clicks: 0,
        days_active: 0,
      }
      entry.total_clicks += Number(row.total_clicks || 0)
      entry.days_active = Math.max(entry.days_active, Number(row.days_active || 0))
      merged.set(row.provider, entry)
    }
  }
  return [...merged.values()].sort(
    (a, b) => b.total_clicks - a.total_clicks || a.provider.localeCompare(b.provider),
  )
}
