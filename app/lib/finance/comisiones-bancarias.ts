import { formatCurrency } from '../fci-fund-formatters'

export type ComisionBancariaCategoria = 'cuentas' | 'tarjetas' | 'paquetes'

export interface ComisionBancariaProducto {
  id: string
  nombre: string
  categoria: ComisionBancariaCategoria
}

export interface ComisionBancaria {
  codigoEntidad: string
  /** Nombre legal informado por el BCRA. */
  entidad: string
  nombreComercial: string
  logo: string | null
  producto: string
  /** Importe máximo en pesos con IVA; `null` cuando el concepto no aplica. */
  conceptos: Record<string, number | null>
  tea: number | null
  observaciones: string | null
}

export interface ComisionesBancariasResponse {
  fechaInformacion: string | null
  periodo: string | null
  enlace: string | null
  productos: ComisionBancariaProducto[]
  comisiones: ComisionBancaria[]
}

export interface ComisionBancariaConcepto {
  key: string
  label: string
  description: string
  /** Concepto alternativo en dólares, para los bancos que no lo informan en pesos. */
  usdKey?: string
}

/** Página del BCRA de la que salen los datos. */
export const COMISIONES_BANCARIAS_BCRA_URL = 'https://www.bcra.gob.ar/comisiones-cargos/'

export const COMISIONES_BANCARIAS_PATH = '/comisiones-bancarias'

/** Orden y nombres de los productos, disponibles aunque la API no responda. */
export const COMISIONES_BANCARIAS_PRODUCTOS: ComisionBancariaProducto[] = [
  { id: 'caja-ahorro', nombre: 'Caja de ahorro', categoria: 'cuentas' },
  { id: 'cuenta-corriente', nombre: 'Cuenta corriente', categoria: 'cuentas' },
  { id: 'tarjeta-nacional', nombre: 'Tarjeta Nacional', categoria: 'tarjetas' },
  { id: 'tarjeta-internacional', nombre: 'Tarjeta Internacional', categoria: 'tarjetas' },
  { id: 'tarjeta-gold', nombre: 'Tarjeta Gold', categoria: 'tarjetas' },
  { id: 'tarjeta-platinum', nombre: 'Tarjeta Platinum', categoria: 'tarjetas' },
  { id: 'tarjeta-black', nombre: 'Tarjeta Black / Signature', categoria: 'tarjetas' },
  { id: 'paquete-previsional', nombre: 'Paquete Previsional', categoria: 'paquetes' },
  { id: 'paquete-basico', nombre: 'Paquete Básico', categoria: 'paquetes' },
  { id: 'paquete-gold', nombre: 'Paquete Gold', categoria: 'paquetes' },
  { id: 'paquete-platinum', nombre: 'Paquete Platinum', categoria: 'paquetes' },
  { id: 'paquete-black', nombre: 'Paquete Black / Signature', categoria: 'paquetes' },
]

export const COMISIONES_BANCARIAS_CATEGORIAS: Array<{
  id: ComisionBancariaCategoria
  label: string
}> = [
  { id: 'cuentas', label: 'Cuentas' },
  { id: 'tarjetas', label: 'Tarjetas de crédito' },
  { id: 'paquetes', label: 'Paquetes' },
]

export const COMISIONES_BANCARIAS_PRODUCTO_DEFAULT = 'caja-ahorro'

const CONCEPTOS_CAJA_AHORRO: ComisionBancariaConcepto[] = [
  {
    key: 'cajeroOtraEntidadMismaRed',
    label: 'Cajero de otro banco, misma red',
    description: 'Por cada uso de un cajero de otra entidad de la misma red',
  },
  {
    key: 'cajeroOtraEntidadOtraRed',
    label: 'Cajero de otro banco, otra red',
    description: 'Por cada uso de un cajero de otra entidad de distinta red',
  },
  {
    key: 'cajeroFueraSucursal',
    label: 'Cajero propio fuera de sucursal',
    description: 'Por cada uso de un cajero del banco en shoppings, supermercados, etc.',
  },
  {
    key: 'cajeroExterior',
    label: 'Cajero en el exterior',
    description:
      'Por cada uso fuera del país. Al ordenar, los bancos que cobran en dólares van después de los que cobran en pesos',
    usdKey: 'cajeroExteriorUsd',
  },
  {
    key: 'reposicionTarjetaDebito',
    label: 'Reposición de tarjeta',
    description: 'Reposición de la tarjeta de débito por robo o extravío',
  },
  {
    key: 'tarjetaDebitoAdicional',
    label: 'Tarjeta adicional',
    description: 'Emisión de una tarjeta de débito adicional',
  },
  {
    key: 'mantenimientoMensual',
    label: 'Mantenimiento mensual',
    description: 'Apertura y mantenimiento mensual de la cuenta',
  },
  {
    key: 'tarjetaDebitoApertura',
    label: 'Tarjeta de débito',
    description: 'Tarjeta de débito para cada titular al abrir la cuenta',
  },
  {
    key: 'cajeroSucursalPropia',
    label: 'Cajero en sucursal propia',
    description: 'Uso de cajeros en sucursales del banco',
  },
]

const CONCEPTOS_CUENTA_CORRIENTE: ComisionBancariaConcepto[] = [
  {
    key: 'mantenimientoMensual',
    label: 'Mantenimiento mensual',
    description: 'Mantenimiento mensual de la cuenta corriente',
  },
  {
    key: 'talonario50Cheques',
    label: 'Talonario de 50 cheques',
    description: 'Costo de un talonario de 50 cheques',
  },
]

const CONCEPTOS_TARJETA: ComisionBancariaConcepto[] = [
  {
    key: 'mantenimientoMensual',
    label: 'Mantenimiento mensual',
    description: 'Administración y mantenimiento de la cuenta de la tarjeta',
  },
  {
    key: 'renovacionAnual',
    label: 'Renovación anual',
    description: 'Servicio de renovación anual de la tarjeta',
  },
  { key: 'emision', label: 'Emisión', description: 'Servicio de emisión de la tarjeta' },
  {
    key: 'reposicion',
    label: 'Reposición',
    description: 'Reposición o reimpresión de la tarjeta',
  },
  {
    key: 'tarjetaAdicional',
    label: 'Tarjeta adicional',
    description: 'Costo de cada tarjeta adicional',
  },
]

const CONCEPTOS_PAQUETE: ComisionBancariaConcepto[] = [
  {
    key: 'mantenimientoMensual',
    label: 'Mantenimiento mensual',
    description: 'Servicio de mantenimiento mensual del paquete',
  },
]

/** Conceptos de un producto; el primero es el orden por defecto. */
export function getConceptosDeProducto(producto: string): ComisionBancariaConcepto[] {
  if (producto === 'caja-ahorro') return CONCEPTOS_CAJA_AHORRO
  if (producto === 'cuenta-corriente') return CONCEPTOS_CUENTA_CORRIENTE
  if (producto.startsWith('tarjeta-')) return CONCEPTOS_TARJETA
  return CONCEPTOS_PAQUETE
}

export function resolveProducto(value: unknown): string {
  return COMISIONES_BANCARIAS_PRODUCTOS.some((producto) => producto.id === value)
    ? (value as string)
    : COMISIONES_BANCARIAS_PRODUCTO_DEFAULT
}

export function getProductoNombre(id: string): string {
  return COMISIONES_BANCARIAS_PRODUCTOS.find((producto) => producto.id === id)?.nombre ?? id
}

export function getComisionesBancariasPath(producto: string): string {
  return `${COMISIONES_BANCARIAS_PATH}?producto=${encodeURIComponent(producto)}`
}

export interface ImporteComision {
  value: number | null
  currency: 'ARS' | 'USD'
}

/** Importe de un concepto, en pesos o en la moneda en que lo informa el banco. */
export function getImporte(
  conceptos: ComisionBancaria['conceptos'],
  concepto: Pick<ComisionBancariaConcepto, 'key' | 'usdKey'>,
): ImporteComision {
  const ars = conceptos[concepto.key] ?? null
  const usd = concepto.usdKey ? (conceptos[concepto.usdKey] ?? null) : null
  return ars === null && usd !== null
    ? { value: usd, currency: 'USD' }
    : { value: ars, currency: 'ARS' }
}

/** `null` no es gratis: el banco informa que el concepto no aplica. */
export function formatComisionBancaria(
  value: number | null | undefined,
  currency: ImporteComision['currency'] = 'ARS',
): string {
  if (value == null || !Number.isFinite(value)) return 'N/A'
  if (value === 0) return 'Gratis'
  if (currency === 'ARS') return formatCurrency(value)
  return `US$ ${value.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

/**
 * Separa los conceptos que cobra al menos un banco de los que son gratis en
 * todos, para no ocupar columnas con el mismo valor.
 */
export function splitConceptos(
  conceptos: ComisionBancariaConcepto[],
  comisiones: ReadonlyArray<Pick<ComisionBancaria, 'conceptos'>>,
): { variables: ComisionBancariaConcepto[]; gratis: ComisionBancariaConcepto[] } {
  const gratis = conceptos.filter(
    (concepto) =>
      comisiones.length > 0 &&
      comisiones.every((row) => getImporte(row.conceptos, concepto).value === 0),
  )
  if (gratis.length === conceptos.length) return { variables: conceptos, gratis: [] }
  return { variables: conceptos.filter((concepto) => !gratis.includes(concepto)), gratis }
}

export const ORDEN_ENTIDAD = 'entidad'

export interface ComisionesBancariasOrden {
  id: string
  desc: boolean
}

/** `renovacionAnual` → ascendente; `-renovacionAnual` → descendente. */
export function parseOrden(
  value: unknown,
  permitidos: readonly string[],
): ComisionesBancariasOrden {
  const raw = typeof value === 'string' ? value : ''
  const desc = raw.startsWith('-')
  const id = desc ? raw.slice(1) : raw
  if (id === ORDEN_ENTIDAD || permitidos.includes(id)) return { id, desc }
  return { id: permitidos[0] ?? ORDEN_ENTIDAD, desc: false }
}

export function serializeOrden(orden: ComisionesBancariasOrden): string {
  return `${orden.desc ? '-' : ''}${orden.id}`
}

/**
 * Ordena por concepto o nombre. "No aplica" va siempre al final y los importes
 * en dólares después de los que están en pesos, porque no son comparables.
 */
export function sortComisionesBancarias<
  T extends Pick<ComisionBancaria, 'conceptos'> & { displayName: string },
>(
  rows: readonly T[],
  orden: ComisionesBancariasOrden,
  conceptos: readonly ComisionBancariaConcepto[] = [],
): T[] {
  const dir = orden.desc ? -1 : 1
  const concepto = conceptos.find(({ key }) => key === orden.id) ?? { key: orden.id }
  const group = ({ value, currency }: ImporteComision) =>
    value === null ? 2 : value > 0 && currency === 'USD' ? 1 : 0
  const byName = (a: T, b: T) => a.displayName.localeCompare(b.displayName, 'es')

  return [...rows].sort((a, b) => {
    if (orden.id === ORDEN_ENTIDAD) return byName(a, b) * dir
    const av = getImporte(a.conceptos, concepto)
    const bv = getImporte(b.conceptos, concepto)
    return group(av) - group(bv) || ((av.value ?? 0) - (bv.value ?? 0)) * dir || byName(a, b)
  })
}

/** `2026-12` → `diciembre de 2026`. */
export function formatPeriodo(periodo: string | null | undefined): string | null {
  const match = periodo?.match(/^(\d{4})-(\d{2})/)
  if (!match) return null
  const month = Number(match[2])
  if (month < 1 || month > 12) return null
  return new Intl.DateTimeFormat('es-AR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(Number(match[1]), month - 1, 1)))
}
