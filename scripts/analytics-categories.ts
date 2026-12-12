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
 *   inferred from the provider name.
 */

export const CATEGORY = {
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
  criptomonedas: 'Criptomonedas',
  criptopesos: 'Criptopesos',
  brokers: 'Brokers',
  comisionesCobro: 'Comisiones de cobro',
  remesas: 'Remesas',
  fal: 'FAL',
  paginaEntidad: 'Página de entidad',
  paginaAmiga: 'Página Amiga',
  sponsors: 'Sponsors y recursos externos',
  otrosEnlaces: 'Otros enlaces',
  sinClasificar: 'Sin clasificar (histórico)',
} as const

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
  // FCI subtypes from app/lib/mappings/funds.ts
  PyMEs: [],
  Infraestructura: [],
  ASG: [],
  'Fondos Cerrados': [],
  RG900: [],
  [CATEGORY.criptomonedas]: ['exchange-card', 'crypto'],
  [CATEGORY.criptopesos]: ['criptopeso'],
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
    return SECTION_CATEGORIES[section.trim()] ?? CATEGORY.otrosEnlaces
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
    'Bancocredicoop.coop',
    'Banco Comafi',
    'Banco del Sol',
    'Bancodelsol',
    'Banco Voii',
    'Banco Meridian',
    'Bancomeridian',
    'Banco CMF',
    'Bancocmf',
    'Banco Mariva',
    'Pfweb.mariva',
    'Bibank',
    'Banco Dino',
    'Banco Masventas',
    'Bancomasventas',
    'Brubank',
    'Banco de Comercio',
    'Bancodecomercio',
    'Crédito Regional',
    'Banco BICA',
    'BTF',
    'Toronto',
    'Bna',
    'Banco Patagonia',
    'Banco de Corrientes',
    'Banco del Chubut',
    'Bancochubut',
    'Bancoformosa',
    'Banco Julio',
    'Plazofijo.bancojulio',
    'Tuplazofijo',
    'Plazofijodigitalafi',
  ],
  [CATEGORY.moneyMarket]: [
    'Cocos',
    'Balanz',
    'IOL',
    'IEB+',
    'Adcap',
    'Ad-cap',
    'Fondociclonova',
    'Fondosfima',
    'Ualá Fondos',
  ],
  [CATEGORY.brokers]: [
    'PPI',
    'Allaria',
    'Eco Valores',
    'Bull Market',
    'Help.bullmarketbrokers',
    'StoneX',
    'Galicia Securities',
    'SBS',
    'Gruposbs',
    'Doctacapital',
    'App.doctacapital',
    'Rava',
    'Puente',
  ],
  [CATEGORY.criptomonedas]: ['Decrypto', 'LucaMoney', 'Vesseo', 'Nexo', 'Lune.fi', 'LB Finanzas'],
  [CATEGORY.criptopesos]: ['ARGt Prime · Arbitrum', 'KPK · Arc', 'KPK · Ethereum'],
  [CATEGORY.comisionesCobro]: [
    'Viumi',
    'Getnet',
    'Payway',
    'Sipago',
    'Sipago.coop',
    '+Pagos Nación',
    'Bezza Pay',
    'Bezzapay',
    'Ualá Bis',
    'Nave',
  ],
  [CATEGORY.remesas]: [
    'ARQ',
    'Global66',
    'Share.global66',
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
    'DolarApp',
    'Arqfinance',
    'Cafecito',
    'Cafecito Salinas',
    'X Salinas',
    'X (Twitter)',
    'GitHub',
    'CAFCI',
    'Estadisticas.cafci.org',
    'Docs.google',
    'Google',
    'Bcra.gob',
    'Cnv.gov',
    'Data912.apidocs',
    'Apigentinadatos',
    'Meli.la',
    'Cdn.prod.website-files',
    'Bit.ly (redirect)',
  ],
})

export function getCategoryForProvider(providerName: string): string {
  return PROVIDER_CATEGORY_ALIASES.get(categoryKey(providerName)) ?? CATEGORY.sinClasificar
}

export interface CategoryInput {
  eventName: string
  contentType?: string | null
  section?: string | null
  providerName: string
}

/** Category for an analytics row: explicit content type first, then provider inference. */
export function resolveCategory(row: CategoryInput): string {
  if (row.eventName === 'sponsor_click') return CATEGORY.sponsors
  if (row.eventName === 'provider_click') {
    const category = normalizeCategory(row.contentType ?? '', row.section ?? '')
    if (category) return category
  }
  return getCategoryForProvider(row.providerName)
}
