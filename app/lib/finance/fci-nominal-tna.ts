import type { FciFundDetail, FciFundHistory } from '../../composables/useFciFundDetails'
import { computeRendimientosFromHistory } from './fci-history-returns'
import {
  getComparatasasTnaAndTea,
  getNominalTnaEstimateFromRendimientos,
  type NominalTnaContext,
  type NominalTnaEstimate,
} from './fci-comparatasas-returns'

export function resolveFundNominalTnaEstimate(
  fund: Pick<FciFundDetail, 'fecha' | 'rendimientos'> &
    Partial<Pick<FciFundDetail, 'moneda' | 'monedaInversion' | 'tipoRenta'>>,
  history?: FciFundHistory | null,
): NominalTnaEstimate | null {
  const rendimientos = fund.rendimientos
  if (!rendimientos) return null

  const context: NominalTnaContext = {
    moneda: fund.moneda ?? fund.monedaInversion,
    tipoRenta: fund.tipoRenta,
  }

  if (fund.fecha && rendimientos.valorCuotaparte != null && history?.historico?.length) {
    const rolling = computeRendimientosFromHistory({
      fecha: fund.fecha,
      valorCuotaparte: rendimientos.valorCuotaparte,
      variacionDiariaPct: rendimientos.variacionDiariaPct,
      history: history.historico,
    })

    return getNominalTnaEstimateFromRendimientos(
      {
        noventaDias: rolling.noventaDias,
        unMes: rolling.unMes,
        ultimos7Dias: rolling.ultimos7Dias,
        variacionDiariaPct: rendimientos.variacionDiariaPct ?? null,
      },
      {
        '90D': rolling.ninetyDays,
        '30D': rolling.thirtyDays,
        '7D': rolling.sevenDays,
        '1D': 1,
      },
      context,
    )
  }

  return getNominalTnaEstimateFromRendimientos(rendimientos, undefined, context)
}

export function nominalTnaRatesFromEstimate(estimate: NominalTnaEstimate | null | undefined) {
  if (!estimate) {
    return { tna: null as number | null, tea: null as number | null }
  }

  const rates = getComparatasasTnaAndTea(estimate.value)
  return { tna: rates.tna, tea: rates.tea }
}
