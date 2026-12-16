/**
 * Resolución de URLs de clics salientes (`provider_name` en Turso) a nombres de
 * proveedor para los JSON públicos de analytics.
 */
import { institutions } from '../app/lib/mappings/institutions'
import { SHORT_LINKS } from './data/short-links'

/** Hosts of the URL shortener the site used before linking providers directly. */
const SHORT_LINK_HOSTS = new Set(['dub.link', 'dub.sh', 'dub.co'])

/** Neutral bucket for short links missing from `SHORT_LINKS`; never shown as "Dub.link". */
export const UNRESOLVED_SHORT_LINK_PROVIDER = 'Enlace acortado (histórico)'

/**
 * Provider behind a historical short link, `UNRESOLVED_SHORT_LINK_PROVIDER` for unknown
 * codes, or `null` when the URL is not a short link. Ignores scheme, `www.`, query string,
 * hash and trailing slashes.
 */
export function resolveShortLink(url: string): string | null {
  let parsed: URL
  try {
    parsed = new URL(url.trim())
  } catch {
    return null
  }
  const host = parsed.hostname.toLowerCase().replace(/^www\./, '')
  if (!SHORT_LINK_HOSTS.has(host)) return null
  const code = parsed.pathname.replace(/^\/+|\/+$/g, '')
  return SHORT_LINKS[`${host}/${code}`]?.provider ?? UNRESOLVED_SHORT_LINK_PROVIDER
}

// Construir el mapa URL -> shortName desde institutions
// Solo toma el primer valor encontrado para cada URL (evita sobrescribir con variantes como "Ualá Plus")
const URL_TO_PROVIDER_FROM_INSTITUTIONS: Record<string, string> = {}
for (const inst of institutions) {
  if (inst.url && inst.url !== '#' && !URL_TO_PROVIDER_FROM_INSTITUTIONS[inst.url]) {
    URL_TO_PROVIDER_FROM_INSTITUTIONS[inst.url] = inst.shortName
  }
}

// URLs adicionales que no están en institutions.ts
// (sitios externos, variantes de URLs, o providers específicos)
const EXTRA_URL_TO_PROVIDER: Record<string, string> = {
  // Variantes de DolarApp (hoy ARQ)
  'https://www.dolarapp.com/es-AR?utm_source=comparatasas&utm_medium=banner&utm_campaign=comparatasas_a':
    'ARQ',
  'https://www.dolarapp.com/es-AR?utm_source=comparatasas&utm_medium=banner&utm_campaign=comparatasas_ad':
    'ARQ',
  // Providers con URLs directos (no dub.link)
  'https://bancodecomercio.com.ar/plazo-fijo-web': 'Banco de Comercio',
  'https://www.creditoregional.com.ar/solplazofijoweb.html': 'Crédito Regional',
  'https://plazofijo.bancobica.com.ar/': 'Banco BICA',
  'https://www.reba.com.ar/plazo-fijo/?utm_source=web&utm_medium=bcra&utm_campaign=cantidad-visitas-bcr':
    'Reba',
  'https://www.btf.com.ar/contacto/solicitud_pf_web/': 'BTF',
  // Páginas Amigas (friendlyPages)
  'https://comparadolar.ar/': 'comparadolar.ar',
  'https://comparadolar.ar': 'comparadolar.ar',
  'https://comparapix.ar/': 'comparapix.ar',
  'https://comparapix.ar': 'comparapix.ar',
  'https://www.comparatiendas.com.ar/': 'comparatiendas.com.ar',
  'https://www.comparatiendas.com.ar': 'comparatiendas.com.ar',
  'https://icons.com.ar/': 'icons.com.ar',
  'https://icons.com.ar': 'icons.com.ar',
  'https://enqueinvierto.ar/': 'enqueinvierto.ar',
  'https://enqueinvierto.ar': 'enqueinvierto.ar',
  'https://betece.app/': 'betece.app',
  'https://betece.app': 'betece.app',
  'https://www.dolarya.info/?utm_source=comparatasas&utm_medium=friendly&ref=comparatasas':
    'dolarya.info',
  'https://argentinadatos.com/?utm_source=comparatasas&utm_medium=friendly&ref=comparatasas':
    'argentinadatos.com',
  'https://www.dolarito.ar/?utm_source=comparatasas&utm_medium=friendly&ref=comparatasas':
    'dolarito.ar',
  'https://www.impuestito.org/?utm_source=comparatasas&utm_medium=friendly&ref=comparatasas':
    'impuestito.org',
  'https://comparadolar.ar/?utm_source=comparatasas&utm_medium=friendly&ref=comparatasas':
    'comparadolar.ar',
  'https://comparapix.ar/?utm_source=comparatasas&utm_medium=friendly&ref=comparatasas':
    'comparapix.ar',
  'https://www.comparatiendas.com.ar/?utm_source=comparatasas&utm_medium=friendly&ref=comparatasas':
    'comparatiendas.com.ar',
  'https://icons.com.ar/?utm_source=comparatasas&utm_medium=friendly&ref=comparatasas':
    'icons.com.ar',
  'https://enqueinvierto.ar/?utm_source=comparatasas&utm_medium=friendly&ref=comparatasas':
    'enqueinvierto.ar',
  'https://betece.app/?utm_source=comparatasas&utm_medium=friendly&ref=comparatasas': 'betece.app',
  // Legacy ref-only (eventos históricos)
  'https://www.dolarya.info/?ref=comparatasas': 'dolarya.info',
  'https://argentinadatos.com/?ref=comparatasas': 'argentinadatos.com',
  'https://www.dolarito.ar/?ref=comparatasas': 'dolarito.ar',
  'https://www.impuestito.org/?ref=comparatasas': 'impuestito.org',
  // Recursos externos (no páginas amigas)
  'https://www.cafci.org.ar/': 'CAFCI',
  'https://github.com/enzonotario/comparatasas.ar': 'GitHub',
  'https://cafecito.app/enzonotario': 'Cafecito',
  'https://cafecito.app/salinaseconomia1': 'Cafecito Salinas',
  'https://x.com/SalinasAndres': 'X Salinas',
}

// Combinar ambos mapas
const URL_TO_PROVIDER: Record<string, string> = {
  ...URL_TO_PROVIDER_FROM_INSTITUTIONS,
  ...EXTRA_URL_TO_PROVIDER,
}

// Mapeo de hostnames a nombres de providers (para URLs no mapeadas directamente)
const HOSTNAME_TO_PROVIDER: Record<string, string> = {
  'cocos.capital': 'Cocos',
  'share.global66.com': 'Global66',
  'global66.com': 'Global66',
  'help.bullmarketbrokers.com': 'Bull Market',
  'bullmarketbrokers.com': 'Bull Market',
  'app.doctacapital.com.ar': 'Docta Capital',
  'doctacapital.com.ar': 'Docta Capital',
  'uala.com.ar': 'Ualá',
  'uala.ar': 'Ualá',
  'mercadopago.com.ar': 'Mercado Pago',
  'mercadopago.com': 'Mercado Pago',
  'naranjax.com': 'Naranja X',
  'personalpay.com.ar': 'Personal Pay',
  'modo.com.ar': 'Modo',
  'claropay.com.ar': 'Claro Pay',
  'cencopay.ar': 'CencoPay',
  'prex.com': 'Prex',
  'fiwind.io': 'Fiwind',
  'bfrbank.com': 'Brubank',
  'brubank.com.ar': 'Brubank',
  'galicia.ar': 'Banco Galicia',
  'santander.com.ar': 'Banco Santander',
  'bbva.com.ar': 'BBVA',
  'macro.com.ar': 'Banco Macro',
  'icbc.com.ar': 'ICBC',
  'bancoprovincia.com.ar': 'Banco Provincia',
  'bancociudad.com.ar': 'Banco Ciudad',
  'hipotecario.com.ar': 'Banco Hipotecario',
  'lemon.me': 'Lemon',
  'buenbit.com': 'Buenbit',
  'ripio.com': 'Ripio',
  'capyfi.com': 'Capyfi',
  'satoshitango.com': 'SatoshiTango',
  'astropay.com': 'AstroPay',
  'balanz.com': 'Balanz',
  'invertironline.com': 'IOL',
  'adcap.com.ar': 'Adcap',
  'cocos.com.ar': 'Cocos',
  'belo.app': 'Belo',
  'dolarya.info': 'dolarya.info',
  'comparadolar.ar': 'comparadolar.ar',
  'comparapix.ar': 'comparapix.ar',
  'comparatiendas.com.ar': 'comparatiendas.com.ar',
  'icons.com.ar': 'icons.com.ar',
  'enqueinvierto.ar': 'enqueinvierto.ar',
  'betece.app': 'betece.app',
  'dolarito.ar': 'dolarito.ar',
  'impuestito.org': 'impuestito.org',
  'argentinadatos.com': 'argentinadatos.com',
  // ARQ se llamaba DolarApp: los clics históricos se unifican bajo ARQ.
  'dolarapp.com': 'ARQ',
  'arqfinance.com': 'ARQ',
  'bit.ly': 'Bit.ly (redirect)',
  'github.com': 'GitHub',
  'cafecito.app': 'Cafecito',
  'x.com': 'X (Twitter)',
  'twitter.com': 'X (Twitter)',
  'cafci.org.ar': 'CAFCI',
  'decrypto.la': 'Decrypto',
  'lucamoney.com': 'LucaMoney',
  'vesseo.com': 'Vesseo',
  'bancodelsol.com': 'Banco del Sol',
  'btf.com.ar': 'BTF',
  'rs710.app.link': 'Cocos',
  // Dominios propios de entidades conocidas que no coinciden con la URL de institutions.ts
  // (antes aparecían con el nombre derivado del hostname, p. ej. "Bna").
  'bna.com.ar': 'Banco Nación',
  'bancomeridian.com.ar': 'Banco Meridian',
  'bancocmf.com.ar': 'Banco CMF',
  'bancocredicoop.coop': 'Banco Credicoop',
  'bancodecomercio.com.ar': 'Banco de Comercio',
  'bancochubut.com.ar': 'Banco del Chubut',
  'bancomasventas.com.ar': 'Banco Masventas',
  'masventas.com.ar': 'Banco Masventas',
  'bancojulio.com.ar': 'Banco Julio',
  'mariva.com.ar': 'Banco Mariva',
  'brubank.com': 'Brubank',
  'ad-cap.com.ar': 'Adcap',
  'doctacapital.com': 'Docta Capital',
  'bezzapay.com.ar': 'Bezza Pay',
  'sipago.coop': 'Sipago',
}

/**
 * URLs on shared hosts (CDNs) that belong to one provider, matched by host + path prefix.
 * ArgentinaDatos links Banco del Sol's plazo fijo rate sheet to its Webflow site
 * (`69133e8918ffcd96da9873de`).
 */
const PATH_PREFIX_TO_PROVIDER: ReadonlyArray<[prefix: string, provider: string]> = [
  ['cdn.prod.website-files.com/69133e8918ffcd96da9873de/', 'Banco del Sol'],
]

/** Host and parent domains, most specific first: `pfweb.mariva.com.ar` → … → `mariva.com.ar`. */
function hostCandidates(hostname: string): string[] {
  const labels = hostname.split('.')
  const candidates: string[] = []
  for (let i = 0; i <= labels.length - 2; i++) candidates.push(labels.slice(i).join('.'))
  return candidates
}

/**
 * Former or alternate names of a provider → current name, matched ignoring case, accents and
 * punctuation. Applied to every resolved name, so historical rows stored in Turso are unified
 * too. ARQ was called DolarApp (`dolarapp.com`) and its site is `arqfinance.com`.
 */
const PROVIDER_NAME_ALIASES: Record<string, readonly string[]> = {
  ARQ: ['DolarApp', 'DolarApi', 'Arqfinance', 'Arq Finance'],
}

function aliasKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

const CANONICAL_PROVIDER_NAME = new Map<string, string>()
for (const [canonical, aliases] of Object.entries(PROVIDER_NAME_ALIASES)) {
  for (const alias of [canonical, ...aliases])
    CANONICAL_PROVIDER_NAME.set(aliasKey(alias), canonical)
}

/** Current name for a provider, unifying former names (e.g. DolarApp → ARQ). */
export function canonicalProviderName(name: string): string {
  return CANONICAL_PROVIDER_NAME.get(aliasKey(name)) ?? name
}

export function getProviderName(url: string): string {
  return canonicalProviderName(resolveProviderName(url))
}

function resolveProviderName(url: string): string {
  const shortLinkProvider = resolveShortLink(url)
  if (shortLinkProvider) return shortLinkProvider

  const withoutScheme = url.trim().replace(/^https?:\/\/(www\.)?/i, '')
  for (const [prefix, provider] of PATH_PREFIX_TO_PROVIDER) {
    if (withoutScheme.startsWith(prefix)) return provider
  }

  // Primero intentar match exacto
  if (URL_TO_PROVIDER[url]) {
    return URL_TO_PROVIDER[url]
  }

  // Luego intentar match por prefijo (sin query params)
  for (const [key, value] of Object.entries(URL_TO_PROVIDER)) {
    if (url.startsWith(key.split('?')[0])) {
      return value
    }
  }

  // Intentar extraer el hostname y buscar en el mapeo
  try {
    const hostname = new URL(url).hostname.replace('www.', '')

    // Buscar en el mapeo de hostnames (subdominios incluidos)
    for (const candidate of hostCandidates(hostname)) {
      const provider = HOSTNAME_TO_PROVIDER[candidate]
      if (provider) return provider
    }

    // Si no está en el mapeo, formatear el hostname
    const cleanHostname = hostname.replace('.com.ar', '').replace('.com', '').replace('.ar', '')
    return cleanHostname.charAt(0).toUpperCase() + cleanHostname.slice(1)
  } catch {
    return url
  }
}
