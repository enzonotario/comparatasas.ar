/**
 * Helpers for schema.org JSON-LD in Nuxt head.
 * Prefer `innerHTML` over legacy `children` — modern Unhead treats unknown
 * keys as HTML attributes, which breaks JSON-LD parsers.
 */

export function jsonLdScript(data: object) {
  return {
    type: 'application/ld+json' as const,
    innerHTML: JSON.stringify(data).replace(/</g, '\\u003c'),
  }
}

export const siteOrganization = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'Compara Tasas',
  alternateName: ['comparatasas.ar', 'ComparaTasas.ar'],
  description:
    'Comparador de tasas de interés en Argentina: plazos fijos, fondos comunes de inversión, cuentas remuneradas, crypto y más.',
  url: 'https://comparatasas.ar',
  logo: 'https://comparatasas.ar/icons/icon-512x512.png',
  email: 'hi@enzonotario.me',
  sameAs: ['https://x.com/comparatasas', 'https://github.com/enzonotario/comparatasas.ar'],
  contactPoint: {
    '@type': 'ContactPoint',
    email: 'hi@enzonotario.me',
    contactType: 'customer support',
    availableLanguage: ['Spanish', 'es-AR'],
  },
  address: {
    '@type': 'PostalAddress',
    addressCountry: 'AR',
    addressLocality: 'Argentina',
  },
} as const

export const sitePublisher = {
  '@type': 'Organization',
  name: 'Compara Tasas',
  url: 'https://comparatasas.ar',
  logo: 'https://comparatasas.ar/icons/icon-512x512.png',
} as const

/** Creador del conjunto de datos publicado en schema.org. */
export const siteCreator = {
  '@type': 'Organization',
  name: 'Compara Tasas',
  url: 'https://comparatasas.ar',
  logo: 'https://comparatasas.ar/icons/icon-512x512.png',
  email: 'hi@enzonotario.me',
} as const

/** URL que identifica las condiciones de uso de los datos abiertos. */
export const OPEN_DATA_LICENSE_URL = 'https://comparatasas.ar/uso'

export const OPEN_DATA_PAGE_URL = 'https://comparatasas.ar/datos-abiertos'

export const OPEN_DATA_DESCRIPTION =
  'Estadísticas públicas de Compara Tasas: visitas al sitio y clics hacia bancos, billeteras, brokers y otros proveedores, por día, sección y proveedor. Se actualizan todos los días.'

type OpenDataEndpointRef = {
  title: string
  file: string
}

export function openDataDatasetJsonLd(
  endpoints: readonly OpenDataEndpointRef[],
  endpointUrl: (file: string) => string,
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: 'Estadísticas públicas de Compara Tasas: visitas y clics salientes',
    alternateName: ['Datos abiertos de Compara Tasas', 'comparatasas-open-data'],
    description: OPEN_DATA_DESCRIPTION,
    url: OPEN_DATA_PAGE_URL,
    identifier: OPEN_DATA_PAGE_URL,
    isAccessibleForFree: true,
    inLanguage: 'es-AR',
    license: OPEN_DATA_LICENSE_URL,
    creator: siteCreator,
    publisher: sitePublisher,
    keywords: [
      'datos abiertos',
      'analytics',
      'clics salientes',
      'visitas',
      'bancos',
      'billeteras',
      'brokers',
      'Argentina',
    ],
    spatialCoverage: {
      '@type': 'Place',
      name: 'Argentina',
    },
    variableMeasured: [
      'visitas',
      'sesiones',
      'páginas vistas',
      'clics salientes',
      'proveedores',
    ],
    distribution: endpoints.map((endpoint) => ({
      '@type': 'DataDownload',
      name: endpoint.title,
      encodingFormat: 'application/json',
      contentUrl: endpointUrl(endpoint.file),
    })),
  }
}
