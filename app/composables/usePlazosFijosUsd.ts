import {
  collapsePlazoFijoChartItems,
  comparePlazoFijoTableRows,
  mapPlazoFijoEntityToRows,
  plazoColumnsWithData,
  USD_OPTIONAL_PLAZO_KEYS,
  USD_PLAZO_COLUMNS,
} from '../lib/plazo-fijo-rates'
import {
  getPlazoFijoShortName,
  getPlazoFijoLogo,
  getPlazoFijoUrl,
} from '../lib/mappings/plazo-fijo'
import type { PlazoFijoTableRow, PlazoFijoUsd } from '../types/investments'
import { withOutboundUtm } from '~/lib/outbound-url'

function mapEntityToTableRows(item: PlazoFijoUsd): PlazoFijoTableRow[] {
  if (typeof item?.entidad !== 'string' || item.entidad.trim() === '') return []

  const tasas = item.tasas ?? []
  const rootTnaDecimal = item.tna && item.tna > 0 ? item.tna : 0
  if (!tasas.length && !(rootTnaDecimal > 0)) return []

  return mapPlazoFijoEntityToRows({
    entidad: item.entidad,
    institution: getPlazoFijoShortName(item.entidad),
    logo: getPlazoFijoLogo(item.entidad) || item.logo || '',
    url: withOutboundUtm(
      item.enlace || getPlazoFijoUrl(item.entidad, 'usd-plazos-fijos') || '#',
      'usd-plazos-fijos',
    ),
    condicionesCorto:
      item.condicionesCorto && item.condicionesCorto !== 'null' ? item.condicionesCorto : undefined,
    tasas,
    rootTnaDecimal,
    currency: 'USD',
  })
}

export function usePlazosFijosUsd() {
  const {
    data: plazosFijosUsd,
    pending: loading,
    error,
    refresh: fetch,
  } = useAsyncData('plazos-fijos-usd', () =>
    $fetch<PlazoFijoUsd[]>('https://api.argentinadatos.com/v1/finanzas/tasas/plazoFijoUsd'),
  )

  const plazosFijosUsdTableRows = computed((): PlazoFijoTableRow[] => {
    return (plazosFijosUsd.value ?? [])
      .flatMap(mapEntityToTableRows)
      .sort(comparePlazoFijoTableRows)
  })

  const plazosFijosUsdPlazoColumns = computed(() =>
    plazoColumnsWithData(USD_PLAZO_COLUMNS, plazosFijosUsdTableRows.value, USD_OPTIONAL_PLAZO_KEYS),
  )

  function chartItemsForDays(days: number) {
    return collapsePlazoFijoChartItems(plazosFijosUsdTableRows.value, {
      days,
      typeLabel: `Plazo fijo USD · ${days} días`,
    })
  }

  return {
    plazosFijosUsd,
    plazosFijosUsdTableRows,
    plazosFijosUsdPlazoColumns,
    chartItemsForDays,
    loading,
    error,
    fetch,
  }
}
