import type { ComisionesBancariasResponse } from '~/lib/finance/comisiones-bancarias'

const API_URL = 'https://api.argentinadatos.com/v1/finanzas/bancos/comisiones/'

export function useComisionesBancarias() {
  const {
    data,
    pending: loading,
    error,
    refresh: fetch,
  } = useAsyncData('comisiones-bancarias', () => $fetch<ComisionesBancariasResponse>(API_URL))

  const comisiones = computed(() => data.value?.comisiones ?? [])
  const periodo = computed(() => data.value?.periodo ?? null)

  return { comisiones, periodo, loading, error, fetch }
}
