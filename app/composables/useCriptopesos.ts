import { ANALYTICS_CATEGORY } from '~/lib/analytics-categories'
import {
  getInstitutionLogo,
  getInstitutionShortName,
  getInstitutionUrl,
} from '~/lib/mappings/institutions'
import { getLogoForEntity } from '~/lib/mappings/logos'
import { isBlacklisted } from '~/lib/blacklist'

export interface ApiCriptopeso {
  token: string
  entidad: string
  tna: number
}

export interface CriptopesoItem {
  fondo: string
  /** Upstream entity name, used to resolve the /entidades page. */
  entidad?: string
  tna: number
  tea: number
  tope: number | null
  fecha?: string
  logo?: string
  type?: string
  typeLabel?: string
  /** Category sent to analytics; `typeLabel` keeps the token for display. */
  analyticsCategory?: string
  /** Extra analytics detail (the token symbol). */
  analyticsDetail?: string
  url?: string
}

export function useCriptopesos() {
  const {
    data,
    pending: loading,
    error,
    refresh: fetch,
  } = useAsyncData('criptopesos', () =>
    $fetch<ApiCriptopeso[]>('https://api.argentinadatos.com/v1/finanzas/criptopesos/'),
  )

  function mapApiCriptopesoToItem(a: ApiCriptopeso): CriptopesoItem {
    return {
      fondo: getInstitutionShortName(a.entidad) || a.entidad,
      entidad: a.entidad,
      tna: a.tna,
      tea: 0,
      tope: null,
      logo: getLogoForEntity(a.entidad) || getInstitutionLogo(a.entidad),
      type: 'criptopeso',
      typeLabel: a.token,
      analyticsCategory: ANALYTICS_CATEGORY.criptopesos,
      analyticsDetail: a.token,
      url: getInstitutionUrl(a.entidad, 'criptopesos'),
    }
  }

  const criptopesos = computed<CriptopesoItem[]>((): CriptopesoItem[] => {
    return (data.value ?? [])
      .filter((a) => !isBlacklisted(a.entidad))
      .map((a) => mapApiCriptopesoToItem(a))
      .sort((a, b) => b.tna - a.tna)
  })

  return { criptopesos, loading, error, fetch }
}
