/**
 * Canonical click categories, shared by the tracking calls in the app
 * (`content_type` of `provider_click`) and the public analytics generator
 * (`scripts/analytics-categories.ts`), so both use the same labels.
 */
export const ANALYTICS_CATEGORY = {
  cuentaRemunerada: 'Cuenta Remunerada',
  cuentaRemuneradaUsd: 'Cuenta Remunerada USD',
  billetera: 'Billetera',
  billeteraUsd: 'Billetera USD',
  frascos: 'Frascos',
  plazoFijo: 'Plazo Fijo',
  plazoFijoUsd: 'Plazo Fijo USD',
  pfUvaPrecancelable: 'PF UVA precancelable',
  pfUvaPagoPeriodico: 'PF UVA pago periódico',
  moneyMarket: 'Money Market',
  rentaFija: 'Renta Fija',
  rentaMixta: 'Renta Mixta',
  rentaVariable: 'Renta Variable',
  retornoTotal: 'Retorno Total',
  criptomonedas: 'Criptomonedas',
  criptopesos: 'Criptopesos',
  brokers: 'Brokers',
  comisionesCobro: 'Comisiones de cobro',
  remesas: 'Remesas',
  fal: 'FAL',
  paginaEntidad: 'Página de entidad',
  paginaAmiga: 'Página Amiga',
  sponsors: 'Sponsors y recursos externos',
  otrosEnlaces: 'Otros enlaces',
  sinClasificar: 'Sin clasificar (histórico)',
} as const

export type AnalyticsCategory = (typeof ANALYTICS_CATEGORY)[keyof typeof ANALYTICS_CATEGORY]
