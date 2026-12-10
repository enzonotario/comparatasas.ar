import { describe, expect, it } from 'vitest'
import {
  COMISIONES_BROKERS_DEFAULT_PRODUCTO,
  comisionesBrokersPrerenderRoutes,
  getComisionesBrokersProductoHref,
  getComisionesBrokersProductoPath,
  isValidComisionesBrokersProducto,
} from './comisiones-brokers-nav'

describe('comisiones-brokers-nav', () => {
  it('maps default producto to index path', () => {
    expect(getComisionesBrokersProductoPath(COMISIONES_BROKERS_DEFAULT_PRODUCTO)).toBe(
      '/comisiones-brokers',
    )
  })

  it('maps other productos to nested paths', () => {
    expect(getComisionesBrokersProductoPath('acciones')).toBe('/comisiones-brokers/acciones')
  })

  it('builds product href with matching tab and query', () => {
    expect(getComisionesBrokersProductoHref('cauciones')).toBe('/comisiones-brokers')
    expect(
      getComisionesBrokersProductoHref('cauciones', { moneda: 'usd', operacion: 'colocadora' }),
    ).toBe('/comisiones-brokers?moneda=USD&operacion=colocadora')
    expect(getComisionesBrokersProductoHref('cauciones', { moneda: 'ARS' })).toBe(
      '/comisiones-brokers',
    )
    expect(getComisionesBrokersProductoHref('letras', { operacion: 'compra' })).toBe(
      '/comisiones-brokers/letras?operacion=compra',
    )
    expect(getComisionesBrokersProductoHref('bonos', { moneda: 'ARS' })).toBe(
      '/comisiones-brokers/bonos',
    )
    expect(getComisionesBrokersProductoHref('fci', { moneda: 'USD' })).toBe(
      '/comisiones-brokers/fci?moneda=USD',
    )
  })

  it('validates known product slugs', () => {
    expect(isValidComisionesBrokersProducto('bonos')).toBe(true)
    expect(isValidComisionesBrokersProducto('invalido')).toBe(false)
  })

  it('prerenders all non-default product routes', () => {
    expect(comisionesBrokersPrerenderRoutes).toContain('/comisiones-brokers/acciones')
    expect(comisionesBrokersPrerenderRoutes).not.toContain('/comisiones-brokers')
  })
})
