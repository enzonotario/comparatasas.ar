import type { AlternativaFal, RegistroCnvFal } from '~/lib/finance/fal'

interface AlternativasFalResponse {
  fechaActualizacion: string
  alternativas: AlternativaFal[]
  registroCnv?: RegistroCnvFal
}

const API_URL = 'https://api.argentinadatos.com/v1/finanzas/fal/'

export function useFal() {
  const {
    data,
    pending: loading,
    error,
    refresh: fetch,
  } = useAsyncData('fal-alternativas', async () => {
    const response = await $fetch<AlternativasFalResponse>(API_URL)

    return {
      alternativas: response.alternativas ?? [],
      registroCnv: response.registroCnv ?? null,
      fechaActualizacion: response.fechaActualizacion ?? null,
    }
  })

  const alternativas = computed(() => data.value?.alternativas ?? [])
  const registroCnv = computed(() => data.value?.registroCnv ?? null)
  const fechaActualizacion = computed(() => data.value?.fechaActualizacion ?? null)

  return {
    alternativas,
    registroCnv,
    fechaActualizacion,
    loading,
    error,
    fetch,
  }
}
