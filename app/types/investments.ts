export interface ProcessedFund {
  fondo: string
  institution: string
  displayName: string
  tna: number
  tea: number
  fecha: string
  fechaAnterior?: string
  dias?: number
  patrimonio?: number
  logo?: string
  type?: string
  typeLabel?: string
  url?: string
  valorCuotaparte?: number
  /** Ventana usada para la TNA estimada (7D / 30D / 90D). */
  tnaEstimatePeriod?: '90D' | '30D' | '7D' | '1D'
  /** Tope de monto remunerado/invertible (ARS). Ausente = no declarado. */
  tope?: number | null
  /** Nota corta de requisitos o acceso (p. ej. solo clientes seleccionados). */
  condicionesCorto?: string
  /** Producto con requisitos particulares; muestra la insignia «Condiciones especiales». */
  condicionesEspeciales?: boolean
  /** Texto del badge de condiciones especiales; default «Condiciones especiales». */
  condicionesEspecialesLabel?: string
  meta?: {
    showInFunds?: boolean
    showInAccounts?: boolean
    showInUsdFunds?: boolean
    showInStockFunds?: boolean
    showInUsdMoneyMarket?: boolean
    showInUsdHighRisk?: boolean
  }
}

/** Tramo de tasa informado por un proveedor de plazo fijo tradicional. */
export interface TasaPlazoFijo {
  montoMinimo: number | null
  montoMaximo: number | null
  plazoMinDias: number
  plazoMaxDias: number | null
  tna: number
  /** Canal o variante del tramo (p. ej. Web, Electrónico). */
  etiqueta?: string | null
}

/** Respuesta de `/v1/finanzas/tasas/plazoFijo` (ArgentinaDatos). */
export interface PlazoFijo {
  entidad: string
  logo?: string
  tnaClientes: number
  tnaNoClientes: number | null
  enlace: string | null
  fecha?: string
  fechaAnterior?: string
  tasas?: TasaPlazoFijo[]
  condiciones?: string | null
  condicionesCorto?: string | null
}

export interface PlazoFijoItem {
  rowKey: string
  institution: string
  logo: string
  tna: number
  url: string
  type: 'plazoFijo30d'
  typeLabel: string
  displayName?: string
  condicionesCorto?: string
  plazoMinDias?: number
  plazoMaxDias?: number | null
  montoMinimo?: number | null
  montoMaximo?: number | null
  tieredRate?: boolean
  fecha?: string
  fechaAnterior?: string
}

export interface PlazoFijoTableRow {
  /** Identidad de la fila. Una sola fila por entidad conserva el nombre upstream. */
  rowKey: string
  /** Nombre upstream de la entidad, también cuando `rowKey` identifica un producto. */
  entidad: string
  institution: string
  logo: string
  url: string
  condicionesCorto?: string
  fecha?: string
  fechaAnterior?: string
  tasas?: TasaPlazoFijo[]
  rootTna?: number
  /** Presentes cuando la fila es un tramo de monto, para desempatar el orden. */
  montoMinimo?: number | null
  montoMaximo?: number | null
  ratesByPlazo: Record<string, Array<{ tna: number; label?: string }>>
  /** Mejor TNA publicada entre todos los plazos. */
  sortTna: number
  /** Máxima TNA por columna de la tabla; usada para ordenar. */
  sortTnaByPlazo: Record<string, number>
  /** TNA aplicable a 30 días; define el orden por defecto de la tabla. */
  sortTna30d: number
}

/** Respuesta de `/v1/finanzas/tasas/plazoFijoUsd` (ArgentinaDatos). */
export interface PlazoFijoUsd {
  entidad: string
  nombreComercial?: string | null
  logo?: string | null
  moneda: string
  canal?: string | null
  enlace: string | null
  condiciones?: string | null
  condicionesCorto?: string | null
  tna: number | null
  tea?: number | null
  tasas?: TasaPlazoFijo[]
}

/** Respuesta de `/v1/finanzas/tasas/plazoFijoUvaPagoPeriodico` (ArgentinaDatos). */
export interface TasaPlazoFijoUvaPagoPeriodico {
  nombre: string
  plazoMinDias: number
  plazoMaxDias: number
  tna: number
  tea: number
}

export interface ProveedorPlazoFijoUvaPagoPeriodico {
  id: string
  entidad: string
  logo: string
  tasas: TasaPlazoFijoUvaPagoPeriodico[]
}

/** Respuesta de `/v1/finanzas/tasas/plazoFijoPrecancelable` (ArgentinaDatos). */
export interface PlazoFijoPrecancelable {
  id: string
  entidad: string
  logo: string
  enlace: string | null
  canal: string | null
  moneda: string
  plazoMinDias: number
  plazoMaxDias: number | null
  plazoPrecancelacionDias: number | null
  avisoPrecancelacionDias: number | null
  montoMinimo: number | null
  montoMaximo: number | null
  modalidad: string | null
  tna: number | null
  tea: number | null
  tnaPrecancelacion: number | null
  teaPrecancelacion: number | null
}

export interface Lecap {
  symbol: string
  price: number
  bid?: number
  ask?: number
  type: 'LECAP' | 'BONCAP'
  maturity?: string
  days?: number
  /** TNA en decimal (0,25 = 25%). */
  tna?: number
  /** TEA / TIR anual efectiva en decimal (0,25 = 25%). */
  tir?: number
  /** TEM en decimal (0,02 = 2%). */
  tem?: number
  variacionPorcentaje?: number
  paridadPorcentaje?: number
  volumen?: number
}

export interface UsdAccount {
  fondo: string
  tna: number
  tea: number
  tope: number | null
  fecha: string
}

export interface UsdAccountItem {
  logo: string
  institution: string
  type: string
  tna: number
  url: string
  badges: Array<{
    text: string
    variant: string
    icon: string
  }>
  isAccount: boolean
}
