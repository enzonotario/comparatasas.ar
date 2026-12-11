import { DIAS_BASE_TNA } from './comision-caucion-broker'

export interface CaucionSimulacion {
  /** Ganancia neta en la moneda de la caución al vencimiento. */
  ganancia: number
  /** Monto invertido + ganancia neta. */
  montoFinal: number
  /** Ganancia neta promedio por día de plazo. */
  gananciaPorDia: number
}

/**
 * Simula una caución colocadora con interés simple sobre la TNA neta.
 * `tnaNetaPorcentaje` en puntos porcentuales (30 = 30%), como la devuelve
 * `calcularTasaNetaCaucion`. Devuelve null si los datos no son válidos.
 */
export function simularCaucion(
  monto: number,
  tnaNetaPorcentaje: number | null | undefined,
  plazoDias: number,
): CaucionSimulacion | null {
  if (
    !Number.isFinite(monto) ||
    monto <= 0 ||
    tnaNetaPorcentaje == null ||
    !Number.isFinite(tnaNetaPorcentaje) ||
    !Number.isFinite(plazoDias) ||
    plazoDias <= 0
  ) {
    return null
  }

  const ganancia = monto * (tnaNetaPorcentaje / 100) * (plazoDias / DIAS_BASE_TNA)
  return {
    ganancia,
    montoFinal: monto + ganancia,
    gananciaPorDia: ganancia / plazoDias,
  }
}
