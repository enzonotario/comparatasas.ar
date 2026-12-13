/** Copy corto para filas de billetera sin retiro a cuenta bancaria USD. */
export const USD_SIN_RETIRO_BANCARIO_CORTO =
  'El saldo rinde en la app; no se puede transferir a una cuenta bancaria en dólares.'

/** Badge en FundsList (condiciones especiales). */
export const USD_SIN_RETIRO_BANCARIO_BADGE = 'Sin retiro bancario USD'

/**
 * Aviso de sección en /usd: aplica a billeteras/apps, no a cuentas bancarias.
 */
export const USD_SIN_RETIRO_BANCARIO_ALERT =
  'En billeteras y apps, el rendimiento en dólares suele aplicar al saldo dentro de la plataforma. En muchos casos no se puede retirar a una cuenta bancaria en USD; verificá las condiciones de cada entidad.'

export function mapRetiroUsdBancarioFlags(retiroUsdBancario: boolean | undefined): {
  condicionesEspeciales?: true
  condicionesEspecialesLabel?: string
  condicionesCorto?: string
} {
  if (retiroUsdBancario !== false) return {}
  return {
    condicionesEspeciales: true,
    condicionesEspecialesLabel: USD_SIN_RETIRO_BANCARIO_BADGE,
    condicionesCorto: USD_SIN_RETIRO_BANCARIO_CORTO,
  }
}
