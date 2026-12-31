import { toValue, type MaybeRefOrGetter } from 'vue'

export interface AccountHistoryItem {
  tna: number
  tea: number
  tope: number | null
  fecha: string
  condiciones: string | null
  condicionesCorto: string | null
}

export function getProviderApiName(displayName: string): string | null {
  const mapping: Record<string, string> = {
    Ualá: 'UALA',
    'Ualá Plus': 'UALA PLUS',
    'Ualá Plus 1': 'UALA PLUS 1',
    'Ualá Plus 2': 'UALA PLUS 2',
    'Banco BICA Cuenta Positiva 1': 'BICA CUENTA POSITIVA 1',
    'Banco BICA Cuenta Positiva 2': 'BICA CUENTA POSITIVA 2',
    'Banco BICA Cuenta Positiva 3': 'BICA CUENTA POSITIVA 3',
    'Banco BICA Cuenta Positiva 4': 'BICA CUENTA POSITIVA 4',
    Fiwind: 'FIWIND',
    Belo: 'BELO',
    'Carrefour Banco': 'CARREFOUR BANCO',
    'Naranja X': 'NARANJA X',
    Cresium: 'CRESIUM',
    Supervielle: 'SUPERVIELLE',
    'Supervielle Hit IOL': 'SUPERVIELLE HIT IOL',
    'Banco Nación': 'BNA',
    Brubank: 'BRUBANK',
    'Montemar Pay': 'MONTEMAR PAY',
    'Brubank Cuenta Max': 'BRUBANK CUENTA MAX',
    'Brubank Cuenta Max (cartera seleccionada)': 'BRUBANK CUENTA MAX SELECCIONADA',
    Reba: 'REBA',
  }

  return mapping[displayName] || null
}

/**
 * Verifica si un provider tiene historial disponible
 * Todos los providers de "Rendimiento garantizado" y "Con condiciones especiales" tienen historial
 */
export function hasHistory(displayName: string): boolean {
  return getProviderApiName(displayName) !== null
}

export function getProviderSlug(providerName: string): string {
  const normalized = providerName.trim().toUpperCase()

  const mapping: Record<string, string> = {
    UALA: 'uala',
    'UALA PLUS': 'uala-plus',
    'UALA PLUS 1': 'uala-plus-1',
    'UALA PLUS 2': 'uala-plus-2',
    'BICA CUENTA POSITIVA 1': 'bica-cuenta-positiva-1',
    'BICA CUENTA POSITIVA 2': 'bica-cuenta-positiva-2',
    'BICA CUENTA POSITIVA 3': 'bica-cuenta-positiva-3',
    'BICA CUENTA POSITIVA 4': 'bica-cuenta-positiva-4',
    FIWIND: 'fiwind',
    BELO: 'belo',
    'CARREFOUR BANCO': 'carrefour-banco',
    CARREFOUR: 'carrefour-banco',
    'NARANJA X': 'naranja-x',
    NARANJA: 'naranja-x',
    CRESIUM: 'cresium',
    SUPERVIELLE: 'supervielle',
    'SUPERVIELLE HIT IOL': 'supervielle-hit-iol',
    BNA: 'bna',
    'BANCO NACIÓN ARGENTINA': 'bna',
    'BANCO NACION': 'bna',
    'BANCO DE LA NACION ARGENTINA': 'bna',
    BRUBANK: 'brubank',
    'MONTEMAR PAY': 'montemar-pay',
    MONTEMAR: 'montemar-pay',
    'BRUBANK CUENTA MAX': 'brubank-cuenta-max',
    'BRUBANK CUENTA MAX SELECCIONADA': 'brubank-cuenta-max-seleccionada',
    REBA: 'reba',
  }

  return mapping[normalized] || normalized.toLowerCase()
}

export const ACCOUNT_HISTORY_PROVIDER_SLUGS = [
  'uala',
  'uala-plus',
  'uala-plus-1',
  'uala-plus-2',
  'bica-cuenta-positiva-1',
  'bica-cuenta-positiva-2',
  'bica-cuenta-positiva-3',
  'bica-cuenta-positiva-4',
  'fiwind',
  'belo',
  'carrefour-banco',
  'naranja-x',
  'cresium',
  'supervielle',
  'supervielle-hit-iol',
  'bna',
  'brubank',
  'montemar-pay',
  'brubank-cuenta-max',
  'brubank-cuenta-max-seleccionada',
  'reba',
] as const

export interface AccountHistories {
  histories: Record<string, AccountHistoryItem[]>
  /** Slugs whose request failed. The others are still usable. */
  failed: string[]
}

/** Requests every history in parallel. A failed one does not discard the rest. */
export async function fetchAccountHistories(
  slugs: readonly string[],
  fetchHistory: (slug: string) => Promise<AccountHistoryItem[]>,
): Promise<AccountHistories> {
  const results = await Promise.allSettled(slugs.map((slug) => fetchHistory(slug)))
  const histories: Record<string, AccountHistoryItem[]> = {}
  const failed: string[] = []
  results.forEach((result, index) => {
    const slug = slugs[index]!
    if (result.status === 'fulfilled') histories[slug] = result.value
    else failed.push(slug)
  })
  return { histories, failed }
}

/**
 * Histories of one or more accounts. Client only: just the chart uses them and
 * they would add thousands of records to the server-rendered page.
 */
export function useAccountHistories(accountSlugs: MaybeRefOrGetter<readonly string[]>) {
  const slugs = computed(() => toValue(accountSlugs))

  const { data, status } = useAsyncData(
    () => `account-histories:${slugs.value.join(',')}`,
    () =>
      fetchAccountHistories(slugs.value, (slug) =>
        $fetch<AccountHistoryItem[]>(
          `https://api.argentinadatos.com/v1/finanzas/fci/otros/${slug}/`,
        ),
      ),
    { server: false, lazy: true },
  )

  const loading = computed(() => status.value === 'idle' || status.value === 'pending')

  return { data, loading }
}
