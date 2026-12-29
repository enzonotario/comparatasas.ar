import { withOutboundUtm } from '../outbound-url'

export interface PlazoFijoInfo {
  logo: string
  url?: string
}

export const plazoFijoInstitutions: Array<{
  names: string[]
  logo?: string
  shortName: string
  url: string
}> = [
  {
    names: [
      'BANCO DE LA NACION ARGENTINA',
      'banco nacion',
      'Banco de la Nación Argentina',
      'Banco Nación',
    ],
    logo: 'https://api.argentinadatos.com/static/logos/banco-nacion.png',
    shortName: 'Banco Nación',
    url: 'https://bna.com.ar/Personas?ref=comparatasas',
  },
  {
    names: ['BANCO SANTANDER ARGENTINA S.A.', 'Banco Santander'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-santander.png',
    shortName: 'Banco Santander',
    url: 'https://www.santander.com.ar/personas?ref=comparatasas',
  },
  {
    names: [
      'BANCO DE GALICIA Y BUENOS AIRES S.A.',
      'BANCO DE GALICIA Y BUENOS AIRES S.A.U.',
      'Banco Galicia',
      'Galicia+',
    ],
    logo: 'https://api.argentinadatos.com/static/logos/banco-galicia.png',
    shortName: 'Banco Galicia',
    url: 'https://www.galicia.ar/personas?ref=comparatasas',
  },
  {
    names: ['BANCO DE LA PROVINCIA DE BUENOS AIRES', 'Banco Provincia'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-provincia.png',
    shortName: 'Banco Provincia',
    url: 'https://www.bancoprovincia.com.ar/home/?ref=comparatasas',
  },
  {
    names: ['BANCO BBVA ARGENTINA S.A.', 'BBVA BANCO FRANCES S.A.', 'BBVA', 'BBVA BANCO ARGENTINA'],
    logo: 'https://api.argentinadatos.com/static/logos/bbva.png',
    shortName: 'BBVA',
    url: 'https://www.bbva.com.ar/?ref=comparatasas',
  },
  {
    names: ['BANCO MACRO S.A.', 'Banco Macro', 'Macro'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-macro.png',
    shortName: 'Banco Macro',
    url: 'https://www.macro.com.ar/home-page?ref=comparatasas',
  },
  {
    names: ['HSBC BANK ARGENTINA S.A.', 'HSBC'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-hsbc.svg',
    shortName: 'HSBC',
    url: 'https://www.hsbc.com.ar/?ref=comparatasas',
  },
  {
    names: ['BANCO CREDICOOP COOPERATIVO LIMITADO', 'Banco Credicoop'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-credicoop.png',
    shortName: 'Banco Credicoop',
    url: 'https://bancocredicoop.coop/?ref=comparatasas',
  },
  {
    names: ['INDUSTRIAL AND COMMERCIAL BANK OF CHINA (ARGENTINA) S.A.U.', 'ICBC'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-icbc.png',
    shortName: 'ICBC',
    url: 'https://www.icbc.com.ar/personas?ref=comparatasas',
  },
  {
    names: ['BANCO DE LA CIUDAD DE BUENOS AIRES', 'Banco Ciudad'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-ciudad.png',
    shortName: 'Banco Ciudad',
    url: 'https://bancociudad.com.ar/institucional/?ref=comparatasas',
  },
  {
    names: ['BANCO DE FORMOSA S.A.', 'Banco de Formosa'],
    shortName: 'Banco de Formosa',
    url: 'https://www.bancoformosa.com.ar/simulador-plazo-fijo.aspx',
  },
  {
    names: ['BANCO DE COMERCIO S.A.', 'Banco de Comercio'],
    logo: '/assets/logos/banco-de-comercio.png',
    shortName: 'Banco de Comercio',
    url: 'https://www.bancodecomercio.com.ar/',
  },
  {
    names: ['BANCO BICA S.A.', 'Banco BICA', 'BANCO BICA'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-bica.svg',
    shortName: 'Banco BICA',
    url: 'https://bancobica.com.ar/?ref=comparatasas',
  },
  {
    names: ['BANCO CMF S.A.', 'Banco CMF', 'BANCO CMF'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-cmf.jpg',
    shortName: 'Banco CMF',
    url: 'https://bancocmf.com.ar/?ref=comparatasas',
  },
  {
    names: ['BANCO COMAFI S.A.', 'Banco Comafi', 'COMAFI', 'BANCO COMAFI SOCIEDAD ANONIMA'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-comafi.svg',
    shortName: 'Banco Comafi',
    url: 'https://www.comafi.com.ar/?ref=comparatasas',
  },
  {
    names: ['BANCO DE CORRIENTES S.A.', 'Banco de Corrientes', 'BANCO DE CORRIENTES'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-corrientes.svg',
    shortName: 'Banco de Corrientes',
    url: 'https://www.bancodecorrientes.com.ar/inicio/ref/comparatasas?ref=comparatasas',
  },
  {
    names: ['BANCO DE LA PROVINCIA DE CORDOBA S.A.', 'Banco de Córdoba', 'BANCOR', 'Bancor'],
    logo: 'https://api.argentinadatos.com/static/logos/bancor.svg',
    shortName: 'Bancor',
    url: 'https://www.bancor.com.ar/?ref=comparatasas',
  },
  {
    names: ['BANCO DEL CHUBUT S.A.', 'Banco del Chubut', 'BANCO DEL CHUBUT'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-chubut.png',
    shortName: 'Banco del Chubut',
    url: 'https://bancochubut.com.ar/?ref=comparatasas',
  },
  {
    names: ['BANCO DEL SOL S.A.', 'Banco del Sol', 'BANCO DEL SOL'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-del-sol.svg',
    shortName: 'Banco del Sol',
    url: 'https://www.bancodelsol.com/?ref=comparatasas',
  },
  {
    names: ['BANCO DINO S.A.', 'Banco Dino', 'BANCO DINO'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-dino.png',
    shortName: 'Banco Dino',
    url: 'https://bancodino.com/?ref=comparatasas',
  },
  {
    names: ['BANCO HIPOTECARIO S.A.', 'Banco Hipotecario', 'BHIP'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-hipotecario.svg',
    shortName: 'Banco Hipotecario',
    url: 'https://www.hipotecario.com.ar/?ref=comparatasas',
  },
  {
    names: ['BANCO JULIO SOCIEDAD ANONIMA', 'Banco Julio', 'BANCO JULIO'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-julio.jpeg',
    shortName: 'Banco Julio',
    url: 'https://www.bancojulio.com.ar/?ref=comparatasas',
  },
  {
    names: ['BANCO MASVENTAS S.A.', 'Banco Masventas', 'BANCO MASVENTAS', 'BMV'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-masventas.jpeg',
    shortName: 'Banco Masventas',
    url: 'https://masventas.com.ar/?ref=comparatasas',
  },
  {
    names: ['BANCO MERIDIAN S.A.', 'Banco Meridian', 'BANCO MERIDIAN'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-meridian.jpg',
    shortName: 'Banco Meridian',
    url: 'https://bancomeridian.com.ar/?ref=comparatasas',
  },
  {
    names: [
      'BANCO PROVINCIA DE TIERRA DEL FUEGO',
      'BANCO DE LA PROVINCIA DE TIERRA DEL FUEGO',
      'BANCO TIERRA DEL FUEGO',
      'Banco Tierra del Fuego',
      'BTF',
    ],
    logo: '/assets/logos/banco-tierra-del-fuego.png',
    shortName: 'Banco Tierra del Fuego',
    url: 'https://www.btf.com.ar/?ref=comparatasas',
  },
  {
    names: ['BANCO VOII S.A.', 'Banco Voii', 'BANCO VOII'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-voii.jpg',
    shortName: 'Banco Voii',
    url: 'https://www.voii.com.ar/?ref=comparatasas',
  },
  {
    names: ['BIBANK S.A.', 'Bibank', 'BIBANK'],
    logo: 'https://api.argentinadatos.com/static/logos/bibank.jpeg',
    shortName: 'Bibank',
    url: 'https://bibank.com.ar/?ref=comparatasas',
  },
  {
    names: ['CRÉDITO REGIONAL COMPAÑÍA FINANCIERA S.A.U.', 'Crédito Regional', 'CREDITO REGIONAL'],
    logo: 'https://api.argentinadatos.com/static/logos/credito-regional.jpg',
    shortName: 'Crédito Regional',
    url: 'https://creditoregional.com.ar/?ref=comparatasas',
  },
  {
    names: ['Banco Mariva', 'Banco Mariva S.A.'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-mariva.png',
    shortName: 'Banco Mariva',
    url: 'https://mariva.com.ar/?ref=comparatasas',
  },
  {
    names: ['REBA COMPAÑIA FINANCIERA S.A.', 'Reba'],
    logo: 'https://api.argentinadatos.com/static/logos/reba.png',
    shortName: 'Reba',
    url: 'https://reba.com.ar/?ref=comparatasas',
  },
  {
    names: ['BANCO PATAGONIA S.A.', 'Banco Patagonia'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-patagonia.svg',
    shortName: 'Banco Patagonia',
    url: 'https://www.bancopatagonia.com.ar/?ref=comparatasas',
  },
  {
    names: ['BANCO PIANO S.A.', 'Banco Piano'],
    shortName: 'Banco Piano',
    url: 'https://www.bancopiano.com.ar/?ref=comparatasas',
  },
  {
    names: ['UALA', 'Ualá', 'UALÁ'],
    logo: 'https://api.argentinadatos.com/static/logos/uala.png',
    shortName: 'Ualá',
    url: 'https://www.uala.com.ar/?ref=comparatasas',
  },
  {
    names: ['Brubank', 'BRUBANK', 'BRUBANK S.A.U.'],
    logo: 'https://api.argentinadatos.com/static/logos/brubank.png',
    shortName: 'Brubank',
    url: 'https://www.brubank.com/?ref=comparatasas',
  },
  {
    names: ['Cocos', 'cocos', 'COCOS'],
    logo: 'https://api.argentinadatos.com/static/logos/cocos.png',
    shortName: 'Cocos',
    url: 'https://cocos.capital/?ref=comparatasas',
  },
]

function plazoFijoNameKey(name: string): string | undefined {
  if (typeof name !== 'string') return undefined

  const key = name.trim().toLowerCase()

  return key || undefined
}

export function getPlazoFijoLogo(name: string): string | undefined {
  const key = plazoFijoNameKey(name)

  if (!key) return undefined

  for (const inst of plazoFijoInstitutions) {
    if (inst.names.map((n) => n.toLowerCase()).includes(key)) {
      return inst.logo
    }
  }

  return undefined
}

export function getPlazoFijoShortName(name: string): string {
  const key = plazoFijoNameKey(name)

  if (!key) return typeof name === 'string' ? name : ''

  for (const inst of plazoFijoInstitutions) {
    if (inst.names.map((n) => n.toLowerCase()).includes(key)) {
      return inst.shortName
    }
  }

  return name
}

export function getPlazoFijoUrl(name: string, medium = 'plazos-fijos'): string | undefined {
  const key = plazoFijoNameKey(name)

  if (!key) return undefined

  for (const inst of plazoFijoInstitutions) {
    if (inst.names.map((n) => n.toLowerCase()).includes(key)) {
      if (!inst.url || inst.url === '#') return inst.url
      return withOutboundUtm(inst.url, medium)
    }
  }

  return undefined
}

/**
 * Keeps one entry per institution. ArgentinaDatos lists BCRA entities first and
 * appends extra sources after them, so the first entry is the canonical one.
 */
export function dedupePlazoFijoEntities<T extends { entidad: string }>(items: T[]): T[] {
  const seen = new Set<string>()

  return items.filter((item) => {
    const key = plazoFijoNameKey(getPlazoFijoShortName(item?.entidad))
    if (!key) return true
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
