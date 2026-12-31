import { ACCOUNT_HISTORY_PROVIDER_SLUGS } from '../composables/useAccountHistory'
import { comisionesBrokersPrerenderRoutes } from './comisiones-brokers-nav'
import { ENTITIES } from './entities'
import { comparatasasFondos } from './mappings/funds'
import { metodologiaNavTabs } from './metodologia-nav'
import { sumarseNavTabs } from './sumarse-nav'

/** URLs con una representación Markdown curada que deben llegar siempre al Worker. */
export const AGENT_NEGOTIATED_ROUTES = [
  '/',
  '/about',
  '/contact',
  '/privacy',
  '/uso',
  '/metodologia',
  '/sumarse',
] as const

const CATALOG_ROUTES = [
  '/cuentas-billeteras',
  '/cuentas-billeteras/graficos',
  '/plazos-fijos',
  '/plazos-fijos/uva-precancelable',
  '/plazos-fijos/uva-pago-periodico',
  '/fondos',
  '/fondos/mercado',
  '/fondos/comparar',
  '/usd',
  '/usd/plazos-fijos',
  '/criptomonedas',
  '/criptopesos',
  '/creditos-hipotecarios-uva',
  '/creditos-hipotecarios-uva/uva-dolar',
  '/creditos-hipotecarios-uva/simulador',
  '/prestamos-personales',
  '/prestamos-personales/bcra',
  '/comisiones-cobro',
  '/comisiones-bancarias',
  '/fal',
  '/comisiones-brokers',
  ...comisionesBrokersPrerenderRoutes,
  '/contado-cuotas',
  '/remesas',
  '/lecaps',
  '/cauciones',
  '/bonos-cer',
  '/entidades',
  '/datos-abiertos',
] as const

const PUBLIC_ROUTES = new Set<string>([
  ...AGENT_NEGOTIATED_ROUTES,
  ...CATALOG_ROUTES,
  ...metodologiaNavTabs.map((tab) => tab.to),
  ...sumarseNavTabs.map((tab) => tab.to),
  ...comparatasasFondos.flatMap((slug) => [`/fondos/${slug}`, `/fondos/${slug}/historico`]),
  ...ENTITIES.map((entity) => `/entidades/${entity.slug}`),
])

export function getPublicRoutes(): string[] {
  return [...PUBLIC_ROUTES]
}

export function getStaticPrerenderRoutes(): string[] {
  const negotiated = new Set<string>(AGENT_NEGOTIATED_ROUTES)
  return getPublicRoutes().filter((route) => !negotiated.has(route))
}

/** Rutas viejas que redirigen (301): válidas, pero fuera del sitemap y del prerender. */
const LEGACY_REDIRECT_ROUTES = new Set<string>(
  ACCOUNT_HISTORY_PROVIDER_SLUGS.map((provider) => `/cuentas-billeteras/${provider}`),
)

export function isPublicRoute(path: string): boolean {
  return PUBLIC_ROUTES.has(path) || LEGACY_REDIRECT_ROUTES.has(path)
}
