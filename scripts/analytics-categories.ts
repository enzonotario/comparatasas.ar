/**
 * Category normalization for the public analytics JSON
 * (`scripts/generate-analytics-api.ts`). Applied at read time: the raw rows in
 * Turso keep whatever GA4 reported.
 *
 * Sources of the raw values:
 * - `provider_click` sends `content_type` (badge/typeLabel shown in the app,
 *   `plazo fijo tradicional`, `crypto-<symbol>`, criptopeso token symbols, or
 *   the `button`/`link` defaults) plus a `section`.
 * - Legacy `click` and `sponsor_click` events have no category, so it is
 *   inferred from the provider name and, when synced (`analytics_events_v2`),
 *   the page where the click happened (`pagePath`). Sponsor banners are not
 *   part of the page, so `sponsor_click` only uses the provider.
 */

import { ANALYTICS_CATEGORY, sectionForCategory } from '../app/lib/analytics-categories'
import { sectionForPath } from '../app/lib/traffic-sections'

/** Canonical labels, shared with the tracking calls in the app. */
export const CATEGORY = ANALYTICS_CATEGORY

/** Lowercase, no accents, only `[a-z0-9]`: makes matching case/spacing insensitive. */
export function categoryKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

function keyed(entries: Record<string, readonly string[]>): Map<string, string> {
  const map = new Map<string, string>()
  for (const [canonical, aliases] of Object.entries(entries)) {
    for (const alias of [canonical, ...aliases]) map.set(categoryKey(alias), canonical)
  }
  return map
}

/** Known `content_type` labels (and their historical spellings) → canonical label. */
const CONTENT_TYPE_ALIASES = keyed({
  [CATEGORY.cuentaRemunerada]: ['cuentaremunerada'],
  [CATEGORY.cuentaRemuneradaUsd]: [],
  [CATEGORY.billetera]: [],
  [CATEGORY.billeteraUsd]: [],
  [CATEGORY.frascos]: [],
  [CATEGORY.plazoFijo]: [
    'plazo fijo tradicional',
    'plazo fijo 30 días',
    'plazofijo30d',
    'plazo fijo tradicional (30+ días)',
  ],
  [CATEGORY.pfUvaPrecancelable]: ['plazo fijo uva precancelable', 'uva precancelable'],
  [CATEGORY.pfUvaPagoPeriodico]: ['plazo fijo uva pago periódico', 'uva pago periódico'],
  [CATEGORY.moneyMarket]: ['moneymarket', 'fund', 'fci'],
  [CATEGORY.rentaFija]: [],
  [CATEGORY.rentaMixta]: [],
  [CATEGORY.rentaVariable]: [],
  [CATEGORY.retornoTotal]: [],
  [CATEGORY.fondos]: [],
  // FCI subtypes from app/lib/mappings/funds.ts
  PyMEs: [],
  Infraestructura: [],
  ASG: [],
  'Fondos Cerrados': [],
  RG900: [],
  [CATEGORY.criptomonedas]: ['exchange-card', 'crypto'],
  [CATEGORY.criptopesos]: ['criptopeso'],
  [CATEGORY.contadoCuotas]: [],
  [CATEGORY.prestamosPersonales]: [],
  [CATEGORY.sponsors]: [],
})

/**
 * Criptopeso token symbols. `useCriptopesos` sends the upstream token as the
 * category; the app has no static list, so this mirrors the tokens served by
 * Argentina Datos plus the peso-pegged symbols in `app/lib/crypto-utils.ts`.
 */
export const CRIPTOPESO_TOKENS = ['ARGt', 'wARS', 'nARS', 'nuARS', 'ARS+'] as const
const CRIPTOPESO_TOKEN_KEYS = new Set(CRIPTOPESO_TOKENS.map(categoryKey))

/** Dollar stablecoins: crypto, not criptopesos. */
const USD_STABLECOIN_KEYS = new Set(['dai', 'usdt', 'usdc', 'usd'])

/** `section` values that send the generic `button`/`link` content type. */
const SECTION_CATEGORIES: Record<string, string> = {
  'entidades-detalle': CATEGORY.paginaEntidad,
  fal: CATEGORY.fal,
  'comisiones-cobro': CATEGORY.comisionesCobro,
  'comisiones-brokers': CATEGORY.brokers,
  remesas: CATEGORY.remesas,
  criptomonedas: CATEGORY.criptomonedas,
  'contado-cuotas': CATEGORY.contadoCuotas,
  'prestamos-personales': CATEGORY.prestamosPersonales,
}

/**
 * Canonical category for a `content_type`. Returns `undefined` when the row
 * carries no usable category (empty / `(not set)`).
 */
export function normalizeCategory(contentType: string, section = ''): string | undefined {
  const raw = (contentType ?? '').trim()
  if (!raw || raw === '(not set)') return undefined

  const key = categoryKey(raw)
  const lower = raw.toLowerCase()

  if (key === 'button' || key === 'link') {
    // Generic content type from a section we can't name: let the caller infer
    // the category from the provider (e.g. Carrefour Banco → Cuenta Remunerada).
    return SECTION_CATEGORIES[section.trim()]
  }

  const known = CONTENT_TYPE_ALIASES.get(key)
  if (known) return known

  if (lower.startsWith('crypto-')) return CATEGORY.criptomonedas
  if (CRIPTOPESO_TOKEN_KEYS.has(key) || key.includes('criptopeso')) return CATEGORY.criptopesos
  if (USD_STABLECOIN_KEYS.has(key)) return CATEGORY.criptomonedas

  // `Plazo fijo · 30 días`, `Plazo fijo USD · 60 días` (usePlazosFijos / usePlazosFijosUsd).
  if (key.startsWith('plazofijousd')) return CATEGORY.plazoFijoUsd
  if (key.startsWith('plazofijouva')) {
    return key.includes('pago') ? CATEGORY.pfUvaPagoPeriodico : CATEGORY.pfUvaPrecancelable
  }
  if (key.startsWith('plazofijo')) return CATEGORY.plazoFijo

  return raw
}

const FRIENDLY_PAGES = [
  'comparadolar.ar',
  'comparapix.ar',
  'comparatiendas.com.ar',
  'icons.com.ar',
  'dolarya.info',
  'argentinadatos.com',
  'dolarito.ar',
  'impuestito.org',
  'enqueinvierto.ar',
  'betece.app',
]

/**
 * Provider → category for rows without a category (legacy `click` events).
 * Inferred from the sections where each provider is listed in the app
 * (useAccounts, usePlazosFijos, useCriptopesos, funds, brokers, cobros,
 * remesas) and from the names the generator derives from hostnames.
 */
const PROVIDER_CATEGORY_ALIASES = keyed({
  [CATEGORY.cuentaRemunerada]: [
    'Ualá',
    'Carrefour Banco',
    'Naranja X',
    'Supervielle',
    'Cresium',
    'Openbank',
    'Reba',
    'Banco Nación',
    'Banco BICA Cuenta Positiva 1',
  ],
  [CATEGORY.billetera]: [
    'Fiwind',
    'Belo',
    'Mercado Pago',
    'Personal Pay',
    'Cuenta DNI',
    'Modo',
    'Claro Pay',
    'CencoPay',
    'Prex',
    'Lemon',
    'Buenbit',
    'Ripio',
    'Capyfi',
    'SatoshiTango',
    'AstroPay',
    'Plus Pagos',
    // uilo.com.ar: app to invest daily balances (FCI, plazo fijo).
    'Uilo',
  ],
  [CATEGORY.plazoFijo]: [
    'Banco Galicia',
    'Banco Santander',
    'BBVA',
    'Banco Macro',
    'ICBC',
    'Banco Provincia',
    'Banco Ciudad',
    'Banco Hipotecario',
    'Bancor',
    'Banco Credicoop',
    'Banco Comafi',
    'HSBC',
    'Banco del Sol',
    'Banco Voii',
    'Banco Meridian',
    'Banco CMF',
    'Banco Mariva',
    'Bibank',
    'Banco Dino',
    'Banco Masventas',
    'Brubank',
    'Banco de Comercio',
    // buhobank.com: listed in the Plazo Fijo table.
    'Buhobank',
    // grupost.com.ar: Grupo ST, the financial group of Banco de Comercio.
    'Grupost',
    'Crédito Regional',
    'Banco BICA',
    'BTF',
    'Toronto',
    'Banco Patagonia',
    'Banco de Corrientes',
    'Banco del Chubut',
    'Bancoformosa',
    'Banco Julio',
    'Tuplazofijo',
    'Plazofijodigitalafi',
  ],
  [CATEGORY.moneyMarket]: [
    'Cocos',
    'Balanz',
    'IOL',
    'IEB+',
    'Adcap',
    'Fondociclonova',
    'Fondosfima',
    'Ualá Fondos',
    'Banza',
    'Consultatio',
  ],
  [CATEGORY.brokers]: [
    // Listed in the Brokers table.
    'Fivesa',
    'PPI',
    'Allaria',
    'Eco Valores',
    'Bull Market',
    'StoneX',
    'Galicia Securities',
    'SBS',
    'Gruposbs',
    'Rava',
    'Puente',
  ],
  [CATEGORY.criptomonedas]: [
    'Berry',
    'Decrypto',
    'LucaMoney',
    'Vesseo',
    'Nexo',
    'Lune.fi',
    'LB Finanzas',
  ],
  [CATEGORY.criptopesos]: ['ARGt Prime · Arbitrum', 'KPK · Arc', 'KPK · Ethereum'],
  [CATEGORY.comisionesCobro]: [
    'Viumi',
    'Getnet',
    'Payway',
    'Sipago',
    '+Pagos Nación',
    'Bezza Pay',
    'Ualá Bis',
    'Nave',
  ],
  [CATEGORY.remesas]: [
    // ARQ was called DolarApp; its site is arqfinance.com. Also unified by name in
    // `canonicalProviderName` (analytics-providers.ts).
    'ARQ',
    'DolarApp',
    'DolarApi',
    'Arqfinance',
    'Global66',
    'Wallbit',
    'Airtm',
    'Takenos',
    'Wise',
    'Payoneer',
    'GrabrFi',
  ],
  [CATEGORY.paginaAmiga]: FRIENDLY_PAGES,
  // Banners, donations, social profiles and data sources linked from the site.
  [CATEGORY.sponsors]: [
    'Cafecito',
    'Cafecito Salinas',
    'X Salinas',
    'X (Twitter)',
    'GitHub',
    'CAFCI',
    'Docta Capital',
    'Estadisticas.cafci.org',
    'Docs.google',
    'Google',
    'Bcra.gob',
    'Cnv.gov',
    'Data912.apidocs',
    'Apigentinadatos',
    'Meli.la',
    'Bit.ly (redirect)',
    'Offramp',
    'MiraPrecios',
  ],
})

export function getCategoryForProvider(providerName: string): string {
  return PROVIDER_CATEGORY_ALIASES.get(categoryKey(providerName)) ?? CATEGORY.sinClasificar
}

/** Single-product pages: any outbound click there belongs to that product. */
const PAGE_SECTION_CATEGORY: Partial<Record<ReturnType<typeof sectionForPath>, string>> = {
  criptomonedas: CATEGORY.criptomonedas,
  criptopesos: CATEGORY.criptopesos,
  'comisiones-brokers': CATEGORY.brokers,
  'comisiones-cobro': CATEGORY.comisionesCobro,
  remesas: CATEGORY.remesas,
  fal: CATEGORY.fal,
  entidades: CATEGORY.paginaEntidad,
  'contado-cuotas': CATEGORY.contadoCuotas,
  'prestamos-personales': CATEGORY.prestamosPersonales,
}

/**
 * Category from the page where a click happened. Pages listing several product types keep
 * the provider's category when the page lists it (e.g. Belo on `/` stays Billetera, a fund
 * embedded in `/usd` stays Money Market); otherwise the page's main product is used.
 * Returns `undefined` for pages without a product (LECAPs, metodología…).
 */
export function categoryForPage(pagePath: string, providerCategory: string): string | undefined {
  const path = (pagePath || '').split(/[?#]/)[0]!.trim().toLowerCase()
  const section = sectionForPath(path)
  const providerSection = sectionForCategory(providerCategory)
  switch (section) {
    case 'cuentas-billeteras':
      if (providerSection === 'cuentas-billeteras' || providerSection === 'fondos') {
        return providerCategory
      }
      return CATEGORY.cuentaRemunerada
    case 'usd':
      if (path.startsWith('/usd/plazos-fijos')) return CATEGORY.plazoFijoUsd
      if (providerSection === 'usd' || providerSection === 'fondos') return providerCategory
      return providerCategory === CATEGORY.billetera
        ? CATEGORY.billeteraUsd
        : CATEGORY.cuentaRemuneradaUsd
    case 'plazos-fijos':
      if (path.includes('uva-precancelable')) return CATEGORY.pfUvaPrecancelable
      if (path.includes('uva-pago-periodico')) return CATEGORY.pfUvaPagoPeriodico
      return CATEGORY.plazoFijo
    case 'fondos':
      return providerSection === 'fondos' ? providerCategory : CATEGORY.fondos
    default:
      return PAGE_SECTION_CATEGORY[section]
  }
}

/** Destinations that are not products: their bucket wins over the page. */
const NON_PRODUCT_CATEGORIES = new Set<string>([CATEGORY.paginaAmiga, CATEGORY.sponsors])

/**
 * Providers also linked from the site-wide sponsor banner: their automatic clicks come from
 * any page, so the page does not tell their product (ARQ on a plazo fijo page is still Remesas).
 */
const PAGE_INDEPENDENT_PROVIDERS = new Set<string>(['ARQ'].map(categoryKey))

/**
 * Category of a click without an explicit one: the page where it happened when known (the
 * GA4 `pagePath` synced into `analytics_events_v2`), else the provider inference. A click from
 * a known page without a product is "Otros enlaces" rather than "Sin clasificar".
 */
export function inferCategory(providerName: string, pagePath?: string | null): string {
  const providerCategory = getCategoryForProvider(providerName)
  const path = (pagePath ?? '').trim()
  if (
    !path ||
    path === '(not set)' ||
    NON_PRODUCT_CATEGORIES.has(providerCategory) ||
    PAGE_INDEPENDENT_PROVIDERS.has(categoryKey(providerName))
  ) {
    return providerCategory
  }
  const pageCategory = categoryForPage(path, providerCategory)
  if (pageCategory) return pageCategory
  return providerCategory === CATEGORY.sinClasificar ? CATEGORY.otrosEnlaces : providerCategory
}

export interface CategoryInput {
  eventName: string
  contentType?: string | null
  section?: string | null
  providerName: string
  /** Page where the event happened; empty for rows synced before `analytics_events_v2`. */
  pagePath?: string | null
}

/** Category for an analytics row: explicit content type first, then page/provider inference. */
export function resolveCategory(row: CategoryInput): string {
  if (row.eventName === 'sponsor_click') {
    // Counted as a provider click: the provider's own category, else the sponsors bucket.
    const category = getCategoryForProvider(row.providerName)
    return category === CATEGORY.sinClasificar ? CATEGORY.sponsors : category
  }
  if (row.eventName === 'provider_click') {
    const category = normalizeCategory(row.contentType ?? '', row.section ?? '')
    if (category) return category
  }
  return inferCategory(row.providerName, row.pagePath)
}
