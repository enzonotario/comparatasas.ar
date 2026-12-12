/**
 * Canonical click categories, shared by the tracking calls in the app
 * (`content_type` of `provider_click`) and the public analytics generator
 * (`scripts/analytics-categories.ts`), so both use the same labels.
 */
import { TRAFFIC_SECTIONS } from './traffic-sections'

export const ANALYTICS_CATEGORY = {
  cuentaRemunerada: 'Cuenta Remunerada',
  cuentaRemuneradaUsd: 'Cuenta Remunerada USD',
  billetera: 'Billetera',
  billeteraUsd: 'Billetera USD',
  frascos: 'Frascos',
  plazoFijo: 'Plazo Fijo',
  plazoFijoUsd: 'Plazo Fijo USD',
  pfUvaPrecancelable: 'PF UVA precancelable',
  pfUvaPagoPeriodico: 'PF UVA pago periódico',
  moneyMarket: 'Money Market',
  rentaFija: 'Renta Fija',
  rentaMixta: 'Renta Mixta',
  rentaVariable: 'Renta Variable',
  retornoTotal: 'Retorno Total',
  /** Fund links without a specific type (fund detail pages, unknown fund types). */
  fondos: 'Fondos (FCI)',
  criptomonedas: 'Criptomonedas',
  criptopesos: 'Criptopesos',
  brokers: 'Brokers',
  comisionesCobro: 'Comisiones de cobro',
  remesas: 'Remesas',
  fal: 'FAL',
  contadoCuotas: 'Contado vs Cuotas',
  prestamosPersonales: 'Préstamos Personales',
  paginaEntidad: 'Página de entidad',
  paginaAmiga: 'Página Amiga',
  sponsors: 'Sponsors y recursos externos',
  otrosEnlaces: 'Otros enlaces',
  sinClasificar: 'Sin clasificar (histórico)',
} as const

export type AnalyticsCategory = (typeof ANALYTICS_CATEGORY)[keyof typeof ANALYTICS_CATEGORY]

/**
 * Site sections that group the categories above, matching the navigation
 * (labels and section PNGs from `traffic-sections.ts`) plus non-product buckets.
 */
export const ANALYTICS_SECTIONS = {
  'cuentas-billeteras': {
    label: TRAFFIC_SECTIONS['cuentas-billeteras'].label,
    icon: TRAFFIC_SECTIONS['cuentas-billeteras'].icon,
  },
  'plazos-fijos': {
    label: TRAFFIC_SECTIONS['plazos-fijos'].label,
    icon: TRAFFIC_SECTIONS['plazos-fijos'].icon,
  },
  fondos: { label: TRAFFIC_SECTIONS.fondos.label, icon: TRAFFIC_SECTIONS.fondos.icon },
  usd: { label: TRAFFIC_SECTIONS.usd.label, icon: TRAFFIC_SECTIONS.usd.icon },
  criptomonedas: {
    label: TRAFFIC_SECTIONS.criptomonedas.label,
    icon: TRAFFIC_SECTIONS.criptomonedas.icon,
  },
  criptopesos: {
    label: TRAFFIC_SECTIONS.criptopesos.label,
    icon: TRAFFIC_SECTIONS.criptopesos.icon,
  },
  'comisiones-brokers': {
    label: TRAFFIC_SECTIONS['comisiones-brokers'].label,
    icon: TRAFFIC_SECTIONS['comisiones-brokers'].icon,
  },
  'comisiones-cobro': {
    label: TRAFFIC_SECTIONS['comisiones-cobro'].label,
    icon: TRAFFIC_SECTIONS['comisiones-cobro'].icon,
  },
  remesas: { label: TRAFFIC_SECTIONS.remesas.label, icon: TRAFFIC_SECTIONS.remesas.icon },
  fal: { label: TRAFFIC_SECTIONS.fal.label, icon: TRAFFIC_SECTIONS.fal.icon },
  'contado-cuotas': {
    label: TRAFFIC_SECTIONS['contado-cuotas'].label,
    icon: TRAFFIC_SECTIONS['contado-cuotas'].icon,
  },
  'prestamos-personales': {
    label: TRAFFIC_SECTIONS['prestamos-personales'].label,
    icon: TRAFFIC_SECTIONS['prestamos-personales'].icon,
  },
  entidades: { label: TRAFFIC_SECTIONS.entidades.label, icon: TRAFFIC_SECTIONS.entidades.icon },
  'paginas-amigas': { label: 'Páginas amigas' },
  sponsors: { label: ANALYTICS_CATEGORY.sponsors },
  'otros-enlaces': { label: ANALYTICS_CATEGORY.otrosEnlaces },
  'sin-clasificar': { label: ANALYTICS_CATEGORY.sinClasificar },
} as const satisfies Record<string, { label: string; icon?: string }>

export type AnalyticsSectionKey = keyof typeof ANALYTICS_SECTIONS

/**
 * Category → section, by the page where each product type is listed:
 * Frascos are on /cuentas-billeteras, USD accounts, wallets and plazos fijos on
 * /usd, PF UVA on /plazos-fijos/uva-*, brokers on /comisiones-brokers.
 * Fund types (Money Market, Renta Fija…) go to "Fondos (FCI)" even though their
 * lists are also embedded in /cuentas-billeteras and /usd: the category does not
 * say which page sent the click.
 */
export const CATEGORY_SECTION: Readonly<Record<AnalyticsCategory, AnalyticsSectionKey>> = {
  [ANALYTICS_CATEGORY.cuentaRemunerada]: 'cuentas-billeteras',
  [ANALYTICS_CATEGORY.billetera]: 'cuentas-billeteras',
  [ANALYTICS_CATEGORY.frascos]: 'cuentas-billeteras',
  [ANALYTICS_CATEGORY.cuentaRemuneradaUsd]: 'usd',
  [ANALYTICS_CATEGORY.billeteraUsd]: 'usd',
  [ANALYTICS_CATEGORY.plazoFijoUsd]: 'usd',
  [ANALYTICS_CATEGORY.plazoFijo]: 'plazos-fijos',
  [ANALYTICS_CATEGORY.pfUvaPrecancelable]: 'plazos-fijos',
  [ANALYTICS_CATEGORY.pfUvaPagoPeriodico]: 'plazos-fijos',
  [ANALYTICS_CATEGORY.moneyMarket]: 'fondos',
  [ANALYTICS_CATEGORY.rentaFija]: 'fondos',
  [ANALYTICS_CATEGORY.rentaMixta]: 'fondos',
  [ANALYTICS_CATEGORY.rentaVariable]: 'fondos',
  [ANALYTICS_CATEGORY.retornoTotal]: 'fondos',
  [ANALYTICS_CATEGORY.fondos]: 'fondos',
  [ANALYTICS_CATEGORY.criptomonedas]: 'criptomonedas',
  [ANALYTICS_CATEGORY.criptopesos]: 'criptopesos',
  [ANALYTICS_CATEGORY.brokers]: 'comisiones-brokers',
  [ANALYTICS_CATEGORY.comisionesCobro]: 'comisiones-cobro',
  [ANALYTICS_CATEGORY.remesas]: 'remesas',
  [ANALYTICS_CATEGORY.fal]: 'fal',
  [ANALYTICS_CATEGORY.contadoCuotas]: 'contado-cuotas',
  [ANALYTICS_CATEGORY.prestamosPersonales]: 'prestamos-personales',
  [ANALYTICS_CATEGORY.paginaEntidad]: 'entidades',
  [ANALYTICS_CATEGORY.paginaAmiga]: 'paginas-amigas',
  [ANALYTICS_CATEGORY.sponsors]: 'sponsors',
  [ANALYTICS_CATEGORY.otrosEnlaces]: 'otros-enlaces',
  [ANALYTICS_CATEGORY.sinClasificar]: 'sin-clasificar',
}

/** Raw content types that are fund subtypes (`FundsList` sends the fund type as category). */
const FUND_SUBTYPE_KEYS = new Set(['pymes', 'infraestructura', 'asg', 'fondoscerrados', 'rg900'])

function sectionLookupKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

const SECTION_BY_KEY = new Map<string, AnalyticsSectionKey>(
  Object.entries(CATEGORY_SECTION).map(([category, section]) => [
    sectionLookupKey(category),
    section,
  ]),
)

/** Section of a category; non-canonical categories fall back to "Otros enlaces". */
export function sectionForCategory(category: string): AnalyticsSectionKey {
  const key = sectionLookupKey(category)
  return SECTION_BY_KEY.get(key) ?? (FUND_SUBTYPE_KEYS.has(key) ? 'fondos' : 'otros-enlaces')
}

export function analyticsSectionLabel(section: string): string {
  return (ANALYTICS_SECTIONS as Record<string, { label: string }>)[section]?.label ?? section
}

export function analyticsSectionIcon(section: string): string | undefined {
  return (ANALYTICS_SECTIONS as Record<string, { icon?: string }>)[section]?.icon
}

const CATEGORY_BY_KEY = new Map<string, AnalyticsCategory>(
  Object.values(ANALYTICS_CATEGORY).map((category) => [sectionLookupKey(category), category]),
)

/**
 * Canonical category for a product list item (`FundsList`), from its display `typeLabel`.
 * Labels that are already categories (`Cuenta Remunerada`, `Money Market`…) are sent as is;
 * `Plazo fijo · 30 días` / `Plazo fijo USD · 60 días` become the fixed-term categories; any other
 * label (fund subtypes such as PyMEs) is a fund. The original label goes to `detail`
 * (`content_detail`) whenever it is not the category itself.
 */
export function analyticsForTypeLabel(typeLabel?: string | null): {
  category: AnalyticsCategory
  detail?: string
} {
  const label = (typeLabel ?? '').trim()
  if (!label) return { category: ANALYTICS_CATEGORY.fondos }
  const key = sectionLookupKey(label)
  const exact = CATEGORY_BY_KEY.get(key)
  if (exact) return { category: exact }
  if (key.startsWith('plazofijousd'))
    return { category: ANALYTICS_CATEGORY.plazoFijoUsd, detail: label }
  if (key.startsWith('plazofijo')) return { category: ANALYTICS_CATEGORY.plazoFijo, detail: label }
  return { category: ANALYTICS_CATEGORY.fondos, detail: label }
}
