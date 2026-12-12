/**
 * Logos and icons for the open analytics dashboard. Provider names come from
 * `scripts/generate-analytics-api.ts` (institution short names, hostnames or
 * friendly-page domains), so resolution goes through the same helpers the rest
 * of the site uses for provider logos, then through the entity registry aliases.
 */
import { categoryIconUrl } from './category-icon-url'
import { resolveProviderLogo } from './charts/provider-logos'
import { getEntityBySlug, getEntityLogo, normalizeEntityName, resolveEntitySlug } from './entities'

/**
 * Names the generator derives from a hostname when the outbound URL is not in
 * the institutions registry (e.g. `arqfinance.com` → `Arqfinance`).
 */
const ANALYTICS_NAME_ALIASES: Record<string, string> = {
  Arqfinance: 'ARQ',
}

const providerLogoCache = new Map<string, string | undefined>()

/** Logo URL for an analytics provider name, or `undefined` when unknown. */
export function resolveOpenDataProviderLogo(name: string): string | undefined {
  if (providerLogoCache.has(name)) return providerLogoCache.get(name)

  const lookup = ANALYTICS_NAME_ALIASES[name] ?? name
  let logo = resolveProviderLogo(lookup)
  if (!logo) {
    const slug = resolveEntitySlug(lookup)
    const entity = slug ? getEntityBySlug(slug) : undefined
    logo = entity ? getEntityLogo(entity) : undefined
  }

  providerLogoCache.set(name, logo)
  return logo
}

const DOMAIN_NAME = /^[\w-]+(\.[\w-]+)+$/

export interface OpenDataProviderAvatar {
  alt: string
  src?: string
  /** Neutral icon for website-like names (friendly pages, unmapped hosts). */
  icon?: string
}

/**
 * Props for `UAvatar`: the logo when known, a globe for domain-like names,
 * otherwise only `alt`, which `UAvatar` renders as initials.
 */
export function openDataProviderAvatar(name: string): OpenDataProviderAvatar {
  const src = resolveOpenDataProviderLogo(name)
  if (src) return { alt: name, src }
  if (DOMAIN_NAME.test(name.trim())) return { alt: name, icon: 'i-lucide-globe' }
  return { alt: name }
}

/** Site logo, used when a category has no matching section icon. */
export const OPEN_DATA_FALLBACK_CATEGORY_ICON = '/assets/logo.png'

/** Section icon for "all categories" selectors. */
export const OPEN_DATA_ALL_CATEGORIES_ICON_FILE = 'graficos.png'

/**
 * Canonical analytics category (see `scripts/analytics-categories.ts`) →
 * section PNG in `public/assets/icons/`, matching the images
 * `useNavigationPages` assigns to the same sections. Keys are normalized with
 * `normalizeEntityName` (case, accents and spacing ignored). Categories that
 * are not a site section (Página Amiga, sponsors, unclassified) use the logo.
 */
const CATEGORY_ICON_FILES: Record<string, string> = {
  cuentaremunerada: 'wallet.png',
  billetera: 'wallet.png',
  frascos: 'wallet.png',
  cuentaremuneradausd: 'dolar.png',
  billeterausd: 'dolar.png',
  plazofijousd: 'dolar.png',
  plazofijo: 'safe.png',
  pfuvaprecancelable: 'safe.png',
  pfuvapagoperiodico: 'safe.png',
  moneymarket: 'fondos.png',
  rentafija: 'fondos.png',
  rentamixta: 'fondos.png',
  rentavariable: 'fondos.png',
  retornototal: 'fondos.png',
  pymes: 'fondos.png',
  infraestructura: 'fondos.png',
  asg: 'fondos.png',
  fondoscerrados: 'fondos.png',
  rg900: 'fondos.png',
  criptomonedas: 'bitcoin.png',
  criptopesos: 'criptopesos.png',
  brokers: 'brokers.png',
  comisionesdecobro: 'cobros.png',
  remesas: 'dolar-baja.png',
  fal: 'fal.png',
  paginadeentidad: 'ahorro.png',
}

export function openDataCategoryIconFile(category: string): string | undefined {
  return CATEGORY_ICON_FILES[normalizeEntityName(category)]
}

/**
 * Section icon URL for a category through `categoryIconUrl` (hash-versioned in
 * production via `runtimeConfig.public.categoryIconVersions`), or the site logo.
 */
export function openDataCategoryIconUrl(
  category: string,
  versions: Readonly<Record<string, string>> = {},
): string {
  const file = openDataCategoryIconFile(category)
  return file ? categoryIconUrl(file, versions[file]) : OPEN_DATA_FALLBACK_CATEGORY_ICON
}
