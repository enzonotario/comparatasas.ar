import {
  ARS_OPTIONAL_PLAZO_KEYS,
  ARS_PLAZO_COLUMNS,
  collapsePlazoFijoChartItems,
  comparePlazoFijoTableRows,
  getRootTnaDecimal,
  mapPlazoFijoEntityToRows,
  plazoColumnsWithData,
  resolvePlazoFijoRateAtDays,
  resolvePlazoFijoRateForHorizon,
  resolvePlazoFijoRatesByStandardPlazo,
} from '../lib/plazo-fijo-rates'
import {
  dedupePlazoFijoEntities,
  getPlazoFijoShortName,
  getPlazoFijoLogo,
  getPlazoFijoUrl,
} from '../lib/mappings/plazo-fijo'
import type { PlazoFijo, PlazoFijoTableRow } from '../types/investments'
import { withOutboundUtm } from '~/lib/outbound-url'

export {
  resolvePlazoFijoRateAtDays,
  resolvePlazoFijoRateForHorizon,
  resolvePlazoFijoRatesByStandardPlazo,
}

function mapEntityToTableRows(plazoFijo: PlazoFijo): PlazoFijoTableRow[] {
  if (typeof plazoFijo?.entidad !== 'string' || plazoFijo.entidad.trim() === '') return []

  const rootTnaDecimal = getRootTnaDecimal(plazoFijo)
  const hasTieredRates = (plazoFijo.tasas?.length ?? 0) > 0
  if (!hasTieredRates && rootTnaDecimal <= 0) return []

  return mapPlazoFijoEntityToRows({
    entidad: plazoFijo.entidad,
    institution: getPlazoFijoShortName(plazoFijo.entidad),
    logo: getPlazoFijoLogo(plazoFijo.entidad) || plazoFijo.logo || '',
    url: withOutboundUtm(
      plazoFijo.enlace || getPlazoFijoUrl(plazoFijo.entidad) || '#',
      'plazos-fijos',
    ),
    fecha: plazoFijo.fecha,
    fechaAnterior: plazoFijo.fechaAnterior,
    condicionesCorto:
      plazoFijo.condicionesCorto && plazoFijo.condicionesCorto !== 'null'
        ? plazoFijo.condicionesCorto
        : undefined,
    tasas: plazoFijo.tasas,
    rootTnaDecimal,
    currency: 'ARS',
  })
}

export function usePlazosFijos() {
  const {
    data: plazosFijos,
    pending: loading,
    error,
    refresh: fetch,
  } = useAsyncData('plazos-fijos', () =>
    $fetch<PlazoFijo[]>('https://api.argentinadatos.com/v1/finanzas/tasas/plazoFijo'),
  )

  const plazosFijosTableRows = computed((): PlazoFijoTableRow[] => {
    return dedupePlazoFijoEntities(plazosFijos.value ?? [])
      .flatMap(mapEntityToTableRows)
      .sort(comparePlazoFijoTableRows)
  })

  const plazosFijosPlazoColumns = computed(() =>
    plazoColumnsWithData(ARS_PLAZO_COLUMNS, plazosFijosTableRows.value, ARS_OPTIONAL_PLAZO_KEYS),
  )

  const plazosFijosChartItems = computed(() =>
    collapsePlazoFijoChartItems(plazosFijosTableRows.value, {
      typeLabel: 'Plazo fijo tradicional',
    }),
  )

  function chartItemsForDays(days: number) {
    return collapsePlazoFijoChartItems(plazosFijosTableRows.value, {
      days,
      typeLabel: `Plazo fijo · ${days} días`,
    })
  }

  return {
    plazosFijos,
    plazosFijosTableRows,
    plazosFijosPlazoColumns,
    plazosFijosChartItems,
    chartItemsForDays,
    loading,
    error,
    fetch,
  }
}
