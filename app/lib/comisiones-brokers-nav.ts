import { formatProductoLabel, PRODUCTO_BROKER_ORDER } from './finance/comision-caucion-broker'

export const COMISIONES_BROKERS_DEFAULT_PRODUCTO = 'cauciones'

export function getComisionesBrokersProductoPath(producto: string): string {
  if (producto === COMISIONES_BROKERS_DEFAULT_PRODUCTO) return '/comisiones-brokers'
  return `/comisiones-brokers/${producto}`
}

export interface ComisionesBrokersProductoLinkOptions {
  moneda?: string | null
  operacion?: string | null
}

/** Destino a la pestaña del producto, con query de moneda/operación cuando corresponde. */
export function getComisionesBrokersProductoHref(
  producto: string,
  options: ComisionesBrokersProductoLinkOptions = {},
): string {
  const path = getComisionesBrokersProductoPath(producto)
  const params = new URLSearchParams()
  const moneda = options.moneda?.trim().toUpperCase()
  if (moneda === 'USD') params.set('moneda', 'USD')
  const operacion = options.operacion?.trim()
  if (operacion && operacion !== 'all') params.set('operacion', operacion)
  const query = params.toString()
  return query ? `${path}?${query}` : path
}

export function isValidComisionesBrokersProducto(producto: string): boolean {
  return (PRODUCTO_BROKER_ORDER as readonly string[]).includes(producto)
}

export function getComisionesBrokersProductoLabel(producto: string): string {
  return formatProductoLabel(producto)
}

/** Rutas estáticas para prerender (sin el producto default en index). */
export const comisionesBrokersPrerenderRoutes = PRODUCTO_BROKER_ORDER.filter(
  (producto) => producto !== COMISIONES_BROKERS_DEFAULT_PRODUCTO,
).map((producto) => getComisionesBrokersProductoPath(producto))
