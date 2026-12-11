import { ACCOUNT_HISTORY_PROVIDER_SLUGS } from '../composables/useAccountHistory'
import { resolveEntitySlug } from './entities'
import { ENTITY_DETAIL_SECTIONS, type EntityDetailSectionKey } from './entities-products'

/** Query param of `/entidades/:slug` with the section to expand (`?seccion=cuentas`). */
export const ENTITY_SECTION_QUERY = 'seccion'

/** Query param with the account history slug to chart in the cuentas section. */
export const ENTITY_ACCOUNT_QUERY = 'cuenta'

const SECTION_KEYS = new Set<string>(ENTITY_DETAIL_SECTIONS.map((section) => section.key))

export function isEntityDetailSectionKey(value: unknown): value is EntityDetailSectionKey {
  return typeof value === 'string' && SECTION_KEYS.has(value)
}

type NameCandidates = string | null | undefined | Array<string | null | undefined>

/** First candidate name (commercial name, legal name, API code…) that resolves to an entity. */
export function resolveEntitySlugFromNames(names: NameCandidates): string | undefined {
  const candidates = Array.isArray(names) ? names : [names]
  for (const name of candidates) {
    const slug = resolveEntitySlug(name)
    if (slug) return slug
  }
  return undefined
}

/**
 * Entity detail page for a provider shown in a product listing, with the
 * listing's section expanded. Undefined when no name resolves to an entity, so
 * callers can keep their previous link.
 */
export function getEntityDetailPath(
  names: NameCandidates,
  section?: EntityDetailSectionKey,
  extraQuery: Record<string, string | null | undefined> = {},
): string | undefined {
  const slug = resolveEntitySlugFromNames(names)
  if (!slug) return undefined

  const params = new URLSearchParams()
  if (section) params.set(ENTITY_SECTION_QUERY, section)
  for (const [key, value] of Object.entries(extraQuery)) {
    if (value) params.set(key, value)
  }
  const query = params.toString()
  return query ? `/entidades/${slug}?${query}` : `/entidades/${slug}`
}

const ACCOUNT_HISTORY_SLUGS = new Set<string>(ACCOUNT_HISTORY_PROVIDER_SLUGS)

/**
 * Target of the old `/cuentas-billeteras/:provider` history pages: the entity
 * with the cuentas section open and that account's charts. Unknown providers go
 * to the cuentas listing (home).
 */
export function getLegacyAccountHistoryRedirect(providerSlug: string): string {
  const slug = providerSlug.trim().toLowerCase()
  const account = ACCOUNT_HISTORY_SLUGS.has(slug) ? slug : undefined
  return getEntityDetailPath(slug, 'cuentas', { [ENTITY_ACCOUNT_QUERY]: account }) ?? '/'
}

/**
 * Nitro route rules with a real 301 for every old account history page, so the
 * redirect happens at the edge/server instead of rendering the page.
 */
export function getLegacyAccountHistoryRouteRules(): Record<
  string,
  { redirect: { to: string; statusCode: 301 } }
> {
  return Object.fromEntries(
    ACCOUNT_HISTORY_PROVIDER_SLUGS.map((slug) => [
      `/cuentas-billeteras/${slug}`,
      { redirect: { to: getLegacyAccountHistoryRedirect(slug), statusCode: 301 } },
    ]),
  )
}

export type ProviderLinkProps =
  { to: string } | { to: string; external: true; target: '_blank'; rel: 'noopener noreferrer' }

/**
 * NuxtLink props for a provider in a listing: its entity page when known, else
 * its external site (`#`/empty = no link).
 */
export function getProviderLinkProps(
  entityPath: string | undefined,
  externalUrl: string | null | undefined,
): ProviderLinkProps | undefined {
  if (entityPath) return { to: entityPath }
  if (externalUrl && externalUrl !== '#') {
    return { to: externalUrl, external: true, target: '_blank', rel: 'noopener noreferrer' }
  }
  return undefined
}
