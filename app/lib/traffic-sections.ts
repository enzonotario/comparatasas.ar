/**
 * Site sections used to aggregate GA4 `pagePath` rows in the public traffic
 * data. Shared by the generator (`scripts/sync-traffic.ts`) and the
 * "Datos Abiertos" dashboard (labels and section icons).
 */

export interface TrafficSection {
  label: string
  /** Section PNG in `public/assets/icons/`, as used by the navigation. */
  icon?: string
}

export const TRAFFIC_SECTIONS = {
  // The home page shows the same accounts/wallets table as /cuentas-billeteras.
  'cuentas-billeteras': { label: 'Cuentas y Billeteras', icon: 'wallet.png' },
  'plazos-fijos': { label: 'Plazos Fijos', icon: 'safe.png' },
  criptopesos: { label: 'Criptopesos', icon: 'criptopesos.png' },
  fondos: { label: 'Fondos (FCI)', icon: 'fondos.png' },
  fal: { label: 'FAL', icon: 'fal.png' },
  cauciones: { label: 'Cauciones', icon: 'cauciones.png' },
  lecaps: { label: 'LECAPs y BONCAPs', icon: 'letras.png' },
  'bonos-cer': { label: 'Bonos CER', icon: 'bonos-cer.png' },
  'creditos-hipotecarios-uva': {
    label: 'Créditos Hipotecarios UVA',
    icon: 'credito-hipotecario.png',
  },
  'prestamos-personales': { label: 'Préstamos Personales', icon: 'credito-personal.png' },
  'comisiones-cobro': { label: 'Comisiones de cobro', icon: 'cobros.png' },
  'comisiones-bancarias': { label: 'Comisiones bancarias', icon: 'costos.png' },
  'comisiones-brokers': { label: 'Comisiones de brokers', icon: 'brokers.png' },
  'contado-cuotas': { label: 'Contado vs Cuotas', icon: 'cuotas.png' },
  usd: { label: 'Inversiones en USD', icon: 'dolar.png' },
  remesas: { label: 'Remesas', icon: 'dolar-baja.png' },
  criptomonedas: { label: 'Criptomonedas', icon: 'bitcoin.png' },
  entidades: { label: 'Entidades', icon: 'ahorro.png' },
  metodologia: { label: 'Metodología', icon: 'libro.png' },
  'datos-abiertos': { label: 'Datos abiertos', icon: 'graficos.png' },
  sumarse: { label: 'Sumarse' },
  institucional: { label: 'Acerca de, contacto, privacidad y uso de datos' },
  otras: { label: 'Otras páginas' },
} as const satisfies Record<string, TrafficSection>

export type TrafficSectionKey = keyof typeof TRAFFIC_SECTIONS

const INSTITUTIONAL = new Set(['about', 'contact', 'privacy', 'uso'])

/**
 * `/plazos-fijos/uva-precancelable/` → `plazos-fijos`; `/` → `cuentas-billeteras`
 * (same table as the home page); unknown paths → `otras`.
 */
export function sectionForPath(path: string): TrafficSectionKey {
  const clean = (path || '/').split(/[?#]/)[0]!.trim().toLowerCase()
  const first = clean.split('/').filter(Boolean)[0]
  if (!first) return 'cuentas-billeteras'
  if (INSTITUTIONAL.has(first)) return 'institucional'
  if (first in TRAFFIC_SECTIONS) return first as TrafficSectionKey
  return 'otras'
}

export function trafficSectionLabel(key: string): string {
  return (TRAFFIC_SECTIONS as Record<string, TrafficSection>)[key]?.label ?? key
}

export function trafficSectionIcon(key: string): string | undefined {
  return (TRAFFIC_SECTIONS as Record<string, TrafficSection>)[key]?.icon
}
