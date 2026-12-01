import { getFundTypeInfo } from '../mappings/funds'
import { normalizeCurrencyCode } from '../fci-fund-formatters'

export interface FciComparatasasRendimientos {
  ultimos7Dias: number | null
  unMes: number | null
  noventaDias?: number | null
  /** Variación diaria CNV en %; fallback de TNA si no hay ventana preferida. */
  variacionDiariaPct?: number | null
  /** Días reales del lookback API (ArgentinaDatos); si faltan se usan 7/30/90/1. */
  diasUltimos7Dias?: number | null
  diasUnMes?: number | null
  diasNoventaDias?: number | null
}

export type NominalTnaContext = {
  moneda?: string | null
  tipoRenta?: string | null
}

const DAYS_PER_YEAR = 365

export type NominalTnaPeriod = '90D' | '30D' | '7D' | '1D'

type NominalTnaWindow = {
  period: NominalTnaPeriod
  token: string
  fallbackDays: number
  pick: (rendimientos: FciComparatasasRendimientos) => number | null | undefined
}

const WINDOW_7D: NominalTnaWindow = {
  period: '7D',
  token: 'r7D',
  fallbackDays: 7,
  pick: (r) => r.ultimos7Dias,
}
const WINDOW_30D: NominalTnaWindow = {
  period: '30D',
  token: 'r30D',
  fallbackDays: 30,
  pick: (r) => r.unMes,
}
const WINDOW_90D: NominalTnaWindow = {
  period: '90D',
  token: 'r90D',
  fallbackDays: 90,
  pick: (r) => r.noventaDias ?? null,
}
const WINDOW_1D: NominalTnaWindow = {
  period: '1D',
  token: 'r1D',
  fallbackDays: 1,
  pick: (r) => r.variacionDiariaPct,
}

/**
 * ARS: 7D (Com. A 8497).
 * USD riesgo bajo (money market): 30D.
 * USD moderado/alto: 90D.
 * Cada plan incluye fallbacks más cortos si falta la ventana preferida.
 */
export function nominalTnaWindowsFor(context?: NominalTnaContext): NominalTnaWindow[] {
  if (normalizeCurrencyCode(context?.moneda) === 'USD') {
    if (getFundTypeInfo(context?.tipoRenta)?.type === 'mercadoDinero') {
      return [WINDOW_30D, WINDOW_7D, WINDOW_1D]
    }
    return [WINDOW_90D, WINDOW_30D, WINDOW_7D, WINDOW_1D]
  }

  return [WINDOW_7D, WINDOW_1D]
}

function finiteNumber(value: number | null | undefined): value is number {
  return value != null && Number.isFinite(value)
}

/**
 * CNV manda retorno de período; CAFCI legacy mandaba TNA ya anualizada.
 * Umbrales más holgados en ventanas largas (un 90D de renta variable puede
 * superar el 8% que usábamos para detectar 30D legacy).
 */
function looksLikePeriodReturn(value: number, windowDays: number) {
  const maxAbs =
    windowDays <= 1 ? 5 : windowDays <= 7 ? 10 : windowDays <= 30 ? 25 : 80
  return Math.abs(value) <= maxAbs
}

function annualizePeriodReturn(periodPercent: number, windowDays: number) {
  if (!looksLikePeriodReturn(periodPercent, windowDays)) return periodPercent
  return (periodPercent * DAYS_PER_YEAR) / windowDays
}

export function estimateNominalTnaPercent(periodPercent: number, windowDays: number) {
  if (!Number.isFinite(periodPercent) || !(windowDays > 0)) return null
  return annualizePeriodReturn(periodPercent, windowDays)
}

export type NominalTnaEstimate = {
  value: number
  period: NominalTnaPeriod
  days: number
  formula: string
}

function apiEffectiveDays(
  rendimientos: FciComparatasasRendimientos,
  period: NominalTnaPeriod,
): number | null {
  if (period === '90D') {
    return finiteNumber(rendimientos.diasNoventaDias) ? rendimientos.diasNoventaDias : null
  }
  if (period === '30D') {
    return finiteNumber(rendimientos.diasUnMes) ? rendimientos.diasUnMes : null
  }
  if (period === '7D') {
    return finiteNumber(rendimientos.diasUltimos7Dias) ? rendimientos.diasUltimos7Dias : null
  }
  return 1
}

export function getNominalTnaEstimateFromRendimientos(
  rendimientos: FciComparatasasRendimientos,
  effectiveDays?: Partial<Record<NominalTnaPeriod, number | null>>,
  context?: NominalTnaContext,
): NominalTnaEstimate | null {
  for (const window of nominalTnaWindowsFor(context)) {
    const raw = window.pick(rendimientos)
    if (!finiteNumber(raw)) continue

    const override = effectiveDays?.[window.period]
    const fromApi = apiEffectiveDays(rendimientos, window.period)
    const days =
      override && override > 0 ? override : fromApi && fromApi > 0 ? fromApi : window.fallbackDays
    const value = annualizePeriodReturn(raw, days)
    if (!Number.isFinite(value)) continue

    return {
      value,
      period: window.period,
      days,
      formula: `Nominal ${window.period}: ${window.token} × 365/${days}`,
    }
  }

  return null
}

export function estimateNominalTnaFromReturnRows(
  rows: Array<{ period: string; value: number | null | undefined; effectiveDays: number | null }>,
  context?: NominalTnaContext,
): NominalTnaEstimate | null {
  const rendimientos: FciComparatasasRendimientos = {
    unMes: null,
    noventaDias: null,
    ultimos7Dias: null,
    variacionDiariaPct: null,
  }
  const effectiveDays: Partial<Record<NominalTnaPeriod, number | null>> = {}

  for (const row of rows) {
    if (row.period === '90D') {
      rendimientos.noventaDias = row.value ?? null
      effectiveDays['90D'] = row.effectiveDays
    } else if (row.period === '30D') {
      rendimientos.unMes = row.value ?? null
      effectiveDays['30D'] = row.effectiveDays
    } else if (row.period === '7D') {
      rendimientos.ultimos7Dias = row.value ?? null
      effectiveDays['7D'] = row.effectiveDays
    } else if (row.period === '1D') {
      rendimientos.variacionDiariaPct = row.value ?? null
      effectiveDays['1D'] = row.effectiveDays
    }
  }

  return getNominalTnaEstimateFromRendimientos(rendimientos, effectiveDays, context)
}

/** TNA nominal estimada (%) desde retornos CNV; ventana según moneda/riesgo. */
export function getComparatasasReturnPercent(
  rendimientos: FciComparatasasRendimientos,
  tipoRenta?: string,
  moneda?: string | null,
) {
  return (
    getNominalTnaEstimateFromRendimientos(rendimientos, undefined, {
      tipoRenta,
      moneda,
    })?.value ?? 0
  )
}

/** Convierte la TNA nominal estimada (%) a decimal TNA/TEA. */
export function getComparatasasTnaAndTea(returnPercent: number, _tipoRenta?: string) {
  const returnRate = returnPercent / 100
  const tna = returnRate
  const tea = Math.pow(1 + returnRate / DAYS_PER_YEAR, DAYS_PER_YEAR) - 1

  return {
    tna: Number.isFinite(tna) ? tna : 0,
    tea: Number.isFinite(tea) ? tea : 0,
  }
}

export function hasComparatasasRendimientos(
  rendimientos: FciComparatasasRendimientos | null | undefined,
) {
  if (!rendimientos) return false

  return (
    rendimientos.variacionDiariaPct != null ||
    rendimientos.unMes != null ||
    rendimientos.ultimos7Dias != null ||
    rendimientos.noventaDias != null
  )
}
