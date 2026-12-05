import {
  getMaxTnaForPlazoKey,
  groupRatesByPlazoKey,
  resolvePlazoFijoRateAtDays,
  USD_PLAZO_COLUMNS,
} from '../lib/plazo-fijo-rates'
import {
  getPlazoFijoShortName,
  getPlazoFijoLogo,
  getPlazoFijoUrl,
} from '../lib/mappings/plazo-fijo'
import type { PlazoFijoTableRow, PlazoFijoUsd } from '../types/investments'
import { withOutboundUtm } from '~/lib/outbound-url'

export { resolvePlazoFijoRateAtDays }

function mapEntityToTableRow(item: PlazoFijoUsd): PlazoFijoTableRow | null {
  if (typeof item?.entidad !== 'string' || item.entidad.trim() === '') return null

  const tasas = item.tasas ?? []
  if (!tasas.length && !(item.tna && item.tna > 0)) return null

  const ratesByPlazo = groupRatesByPlazoKey(tasas)
  if (item.tna && item.tna > 0 && !ratesByPlazo['30']?.length) {
    ratesByPlazo['30'] = [{ tna: item.tna * 100 }]
  }

  if (Object.keys(ratesByPlazo).length === 0) return null

  const sortTnaByPlazo = Object.fromEntries(
    USD_PLAZO_COLUMNS.map((column) => [
      column.key,
      getMaxTnaForPlazoKey(ratesByPlazo, column.key),
    ]),
  )

  const sortTna = Math.max(
    ...Object.values(ratesByPlazo).flatMap((cells) => cells.map((cell) => cell.tna)),
    0,
  )

  return {
    rowKey: item.entidad,
    institution: getPlazoFijoShortName(item.entidad),
    logo: getPlazoFijoLogo(item.entidad) || item.logo || '',
    url: withOutboundUtm(
      item.enlace || getPlazoFijoUrl(item.entidad, 'plazos-fijos-dolares') || '#',
      'plazos-fijos-dolares',
    ),
    condicionesCorto:
      item.condicionesCorto && item.condicionesCorto !== 'null'
        ? item.condicionesCorto
        : undefined,
    tasas,
    rootTna: item.tna && item.tna > 0 ? item.tna * 100 : undefined,
    ratesByPlazo,
    sortTna,
    sortTnaByPlazo,
    sortTna30d: sortTnaByPlazo['30'] ?? 0,
  }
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
      .map(mapEntityToTableRow)
      .filter((row): row is PlazoFijoTableRow => row != null)
      .sort((a, b) => b.sortTna30d - a.sortTna30d || b.sortTna - a.sortTna)
  })

  const plazosFijosUsdPlazoColumns = computed(() => USD_PLAZO_COLUMNS)

  function chartItemsForDays(days: number) {
    return plazosFijosUsdTableRows.value
      .map((row) => {
        const match = resolvePlazoFijoRateAtDays(row, days)
        if (!match) return null
        return {
          institution: row.institution,
          tna: match.tna,
          logo: row.logo,
          typeLabel: `Plazo fijo USD · ${days} días`,
        }
      })
      .filter((item): item is NonNullable<typeof item> => item != null)
      .sort((a, b) => b.tna - a.tna)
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
