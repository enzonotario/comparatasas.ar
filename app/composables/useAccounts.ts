import {
  getInstitutionLogo,
  getInstitutionShortName,
  getInstitutionUrl,
} from '~/lib/mappings/institutions'
import { getLogoForEntity } from '~/lib/mappings/logos'
import { isBlacklisted } from '~/lib/blacklist'
import {
  extractFrascosTiers,
  isFrascosFondo,
  type AccountPlazoTier,
} from '~/lib/account-plazo-tiers'
import { normalizeTope } from '~/lib/finance/tope'

export type { AccountPlazoTier }

export interface ApiAccount {
  fondo: string
  tna: number
  tea?: number
  tope: number | null
  fecha?: string
  condiciones?: string
  condicionesCorto?: string
  plazoMinDias?: number | null
  plazoMaxDias?: number | null
}

export interface AccountItem {
  fondo: string
  /** Upstream name (e.g. `UALA PLUS 1`), used to resolve the entity and history slug. */
  entidad?: string
  tna: number
  tea: number
  tope: number | null
  fecha?: string
  fechaAnterior?: string
  logo?: string
  condiciones?: string
  condicionesCorto?: string
  /** Productos con requisitos particulares para acceder a la tasa. */
  condicionesEspeciales?: boolean
  type?: string
  typeLabel?: string
  url?: string
  plazoMinDias?: number
  plazoMaxDias?: number | null
  plazoTiers?: AccountPlazoTier[]
}

const GUARANTEED_FUNDS = [
  'CARREFOUR BANCO',
  'NARANJA X',
  'UALA',
  'FIWIND',
  'BICA CUENTA POSITIVA 1',
  'BICA CUENTA POSITIVA 2',
  'BICA CUENTA POSITIVA 3',
  'BICA CUENTA POSITIVA 4',
  'VOII',
  'REBA',
  'BRUBANK CUENTA MAX',
] as const

const SPECIAL_FUNDS = [
  'CRESIUM',
  'SUPERVIELLE',
  'UALA PLUS',
  'UALA PLUS 1',
  'UALA PLUS 2',
  'BNA',
  'SUPERVIELLE HIT IOL',
  'BRUBANK CUENTA MAX SELECCIONADA',
] as const

function buildFrascosAccountItem(frascosRaw: ApiAccount[]): AccountItem | null {
  const tiers = extractFrascosTiers(frascosRaw)
  if (!tiers.length) return null

  const first = frascosRaw[0]!
  const maxTna = Math.max(...tiers.map((t) => t.tna))
  const bestTier = tiers.find((t) => t.tna === maxTna) ?? tiers[tiers.length - 1]!

  return {
    fondo: 'Frascos Naranja X',
    entidad: 'NARANJA X',
    tna: maxTna,
    tea: bestTier.tea,
    tope: normalizeTope(first.tope),
    fecha: first.fecha,
    logo: getLogoForEntity('NARANJA X') || getInstitutionLogo('NARANJA X'),
    type: 'cuentaRemunerada',
    typeLabel: 'Frascos',
    condiciones: first.condiciones,
    condicionesCorto: 'Rendimiento según plazo elegido (7, 14 o 28 días)',
    url: getInstitutionUrl('NARANJA X', 'cuentas-billeteras'),
    plazoTiers: tiers,
  }
}

export function useAccounts() {
  const {
    data,
    pending: loading,
    error,
    refresh: fetch,
  } = useAsyncData('accounts', () =>
    $fetch<ApiAccount[]>('https://api.argentinadatos.com/v1/finanzas/fci/otros/ultimo'),
  )

  function mapApiAccountToAccountItem(a: ApiAccount): AccountItem {
    return {
      fondo: getInstitutionShortName(a.fondo) || a.fondo,
      entidad: a.fondo,
      tna: a.tna,
      tea: a.tea ?? 0,
      tope: normalizeTope(a.tope),
      fecha: a.fecha,
      logo: getLogoForEntity(a.fondo) || getInstitutionLogo(a.fondo),
      type: a.fondo.toUpperCase() === 'FIWIND' ? 'billetera' : 'cuentaRemunerada',
      typeLabel: a.fondo.toUpperCase() === 'FIWIND' ? 'Billetera' : 'Cuenta Remunerada',
      condiciones: a.condiciones,
      condicionesCorto: a.condicionesCorto,
      url: getInstitutionUrl(a.fondo, 'cuentas-billeteras'),
      plazoMinDias: a.plazoMinDias ?? undefined,
      plazoMaxDias: a.plazoMaxDias ?? undefined,
    }
  }

  function filterAndMapAccounts(
    fundNames: readonly string[],
    opciones: { condicionesEspeciales?: boolean } = {},
  ): AccountItem[] {
    return (data.value ?? [])
      .filter((a) => fundNames.includes(a.fondo) && !isBlacklisted(a.fondo) && a.tna > 0)
      .map((a) => ({
        ...mapApiAccountToAccountItem(a),
        ...(opciones.condicionesEspeciales ? { condicionesEspeciales: true } : {}),
      }))
      .sort((a, b) => b.tna - a.tna)
  }

  const allAccounts = computed<AccountItem[]>((): AccountItem[] => {
    const apiData = data.value ?? []
    const frascosRaw = apiData.filter(
      (a) => isFrascosFondo(a.fondo) && !isBlacklisted(a.fondo) && a.tna > 0,
    )
    const frascosItem = buildFrascosAccountItem(frascosRaw)

    const guaranteed = filterAndMapAccounts(GUARANTEED_FUNDS)
    const special = filterAndMapAccounts(SPECIAL_FUNDS, { condicionesEspeciales: true })
    const result = frascosItem
      ? [...guaranteed, frascosItem, ...special]
      : [...guaranteed, ...special]

    return result.sort((a, b) => b.tna - a.tna)
  })

  const accounts = computed<AccountItem[]>(() =>
    allAccounts.value.filter((a) => !a.condicionesEspeciales),
  )

  const specialAccounts = computed<AccountItem[]>(() =>
    allAccounts.value.filter((a) => a.condicionesEspeciales),
  )

  /** Every rate of the API, including accounts that no listing shows. */
  const latestRates = computed<ApiAccount[]>(() => data.value ?? [])

  return { accounts, specialAccounts, allAccounts, latestRates, loading, error, fetch }
}
