import {
  getPlazoFijoShortName,
  getPlazoFijoLogo,
  getPlazoFijoUrl,
} from '../lib/mappings/plazo-fijo'
import { formatPlazoPrecancelable } from '../lib/finance/plazo-fijo-precancelable'
import type { PlazoFijoPrecancelable } from '../types/investments'
import { withOutboundUtm } from '~/lib/outbound-url'

export {
  formatPlazoPrecancelable,
  formatPlazoPrecancelableShort,
  matchesPlazoPrecancelableDays,
} from '../lib/finance/plazo-fijo-precancelable'

export interface PlazoFijoPrecancelableItem {
  rowKey: string
  institution: string
  /** Upstream entity name, used to resolve the /entidades page. */
  entidad: string
  logo: string
  displayName: string
  tna: number
  tea: number | null
  tnaPrecancelacion: number | null
  teaPrecancelacion: number | null
  url: string
  type: 'plazoFijoPrecancelable'
  typeLabel: string
  plazoMinDias: number
  plazoMaxDias: number | null
  plazoPrecancelacionDias: number | null
  avisoPrecancelacionDias: number | null
  montoMinimo: number | null
  tope?: number | null
  canal: string | null
  modalidad: string | null
}

export function usePlazosFijosPrecancelables() {
  const {
    data: plazosFijosPrecancelables,
    pending: loading,
    error,
    refresh: fetch,
  } = useAsyncData('plazos-fijos-precancelables', () =>
    $fetch<PlazoFijoPrecancelable[]>(
      'https://api.argentinadatos.com/v1/finanzas/tasas/plazoFijoPrecancelable',
    ),
  )

  const items = computed((): PlazoFijoPrecancelableItem[] => {
    return (plazosFijosPrecancelables.value ?? [])
      .map((plazoFijo) => {
        const institution = getPlazoFijoShortName(plazoFijo.entidad) || plazoFijo.entidad
        const plazoMax = plazoFijo.plazoMaxDias
        const rowKey =
          plazoFijo.id ||
          `${plazoFijo.entidad} [${plazoFijo.plazoMinDias}-${plazoMax ?? '+'}]`

        return {
          rowKey,
          institution,
          entidad: plazoFijo.entidad,
          logo: getPlazoFijoLogo(plazoFijo.entidad) || plazoFijo.logo,
          displayName: formatPlazoPrecancelable(plazoFijo.plazoMinDias, plazoMax),
          tna: (plazoFijo.tna ?? 0) * 100,
          tea: plazoFijo.tea == null ? null : plazoFijo.tea * 100,
          tnaPrecancelacion:
            plazoFijo.tnaPrecancelacion == null ? null : plazoFijo.tnaPrecancelacion * 100,
          teaPrecancelacion:
            plazoFijo.teaPrecancelacion == null ? null : plazoFijo.teaPrecancelacion * 100,
          url: withOutboundUtm(
            plazoFijo.enlace || getPlazoFijoUrl(plazoFijo.entidad) || '#',
            'plazos-fijos-uva-precancelable',
          ),
          type: 'plazoFijoPrecancelable' as const,
          typeLabel: 'PF UVA precancelable',
          plazoMinDias: plazoFijo.plazoMinDias,
          plazoMaxDias: plazoMax,
          plazoPrecancelacionDias: plazoFijo.plazoPrecancelacionDias,
          avisoPrecancelacionDias: plazoFijo.avisoPrecancelacionDias,
          montoMinimo: plazoFijo.montoMinimo,
          tope: plazoFijo.montoMaximo,
          canal: plazoFijo.canal,
          modalidad: plazoFijo.modalidad,
        }
      })
      .filter((item) => item.tna > 0 || (item.tnaPrecancelacion ?? 0) > 0)
      .sort((a, b) => {
        const tnaDiff = b.tna - a.tna
        if (tnaDiff !== 0) return tnaDiff
        return a.plazoMinDias - b.plazoMinDias
      })
  })

  return {
    plazosFijosPrecancelables,
    plazosFijosPrecancelablesItems: items,
    loading,
    error,
    fetch,
  }
}
