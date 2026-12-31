import { describe, expect, it } from 'vitest'
import {
  COMISIONES_BANCARIAS_PRODUCTOS,
  formatComisionBancaria,
  formatPeriodo,
  getConceptosDeProducto,
  getImporte,
  parseOrden,
  resolveProducto,
  serializeOrden,
  sortComisionesBancarias,
  splitConceptos,
} from './comisiones-bancarias'

const row = (displayName: string, conceptos: Record<string, number | null>) => ({
  displayName,
  conceptos,
})

describe('formatComisionBancaria', () => {
  it('distingue gratis de no aplica', () => {
    expect(formatComisionBancaria(0)).toBe('Gratis')
    expect(formatComisionBancaria(null)).toBe('N/A')
    expect(formatComisionBancaria(undefined)).toBe('N/A')
    expect(formatComisionBancaria(6700)).toMatch(/^\$\s6\.700$/)
  })
})

describe('sortComisionesBancarias', () => {
  const rows = [row('C', { m: null }), row('B', { m: 100 }), row('A', { m: 0 }), row('D', { m: 0 })]
  const names = (desc: boolean, id = 'm') =>
    sortComisionesBancarias(rows, { id, desc }).map((item) => item.displayName)

  it('deja "no aplica" al final en ambos sentidos y desempata por nombre', () => {
    expect(names(false)).toEqual(['A', 'D', 'B', 'C'])
    expect(names(true)).toEqual(['B', 'A', 'D', 'C'])
  })

  it('ordena por nombre', () => {
    expect(names(true, 'entidad')).toEqual(['D', 'C', 'B', 'A'])
  })
})

describe('importes en dólares', () => {
  const exterior = getConceptosDeProducto('caja-ahorro').find(({ usdKey }) => usdKey)!
  const rows = [
    row('Na', { cajeroExterior: null, cajeroExteriorUsd: null }),
    row('Usd', { cajeroExterior: null, cajeroExteriorUsd: 9.68 }),
    row('Ars', { cajeroExterior: 10925, cajeroExteriorUsd: null }),
    row('Cero', { cajeroExterior: null, cajeroExteriorUsd: 0 }),
  ]

  it('muestra la moneda informada', () => {
    const { value, currency } = getImporte(rows[1]!.conceptos, exterior)
    expect(formatComisionBancaria(value, currency)).toBe('US$ 9,68')
  })

  it('no mezcla pesos con dólares al ordenar', () => {
    const names = (desc: boolean) =>
      sortComisionesBancarias(rows, { id: exterior.key, desc }, [exterior]).map(
        (item) => item.displayName,
      )
    expect(names(false)).toEqual(['Cero', 'Ars', 'Usd', 'Na'])
    expect(names(true)).toEqual(['Ars', 'Cero', 'Usd', 'Na'])
  })
})

describe('splitConceptos', () => {
  const conceptos = getConceptosDeProducto('cuenta-corriente')

  it('aparta los conceptos gratis en todos los bancos', () => {
    const { variables, gratis } = splitConceptos(conceptos, [
      row('A', { mantenimientoMensual: 0, talonario50Cheques: 10 }),
      row('B', { mantenimientoMensual: 0, talonario50Cheques: null }),
    ])
    expect(variables.map(({ key }) => key)).toEqual(['talonario50Cheques'])
    expect(gratis.map(({ key }) => key)).toEqual(['mantenimientoMensual'])
  })

  it('no toma "no aplica" como gratis ni deja la tabla sin columnas', () => {
    expect(
      splitConceptos(conceptos, [row('A', { mantenimientoMensual: null, talonario50Cheques: 1 })])
        .gratis,
    ).toEqual([])
    expect(
      splitConceptos(conceptos, [row('A', { mantenimientoMensual: 0, talonario50Cheques: 0 })])
        .variables,
    ).toHaveLength(2)
  })
})

describe('orden y producto en la URL', () => {
  it('usa el concepto principal por defecto', () => {
    expect(getConceptosDeProducto('caja-ahorro')[0]!.key).toBe('cajeroOtraEntidadMismaRed')
    for (const { id } of COMISIONES_BANCARIAS_PRODUCTOS.slice(1)) {
      expect(getConceptosDeProducto(id)[0]!.key).toBe('mantenimientoMensual')
    }
  })

  it('ignora valores inválidos', () => {
    expect(parseOrden('-otro', ['a', 'b'])).toEqual({ id: 'a', desc: false })
    expect(parseOrden('-b', ['a', 'b'])).toEqual({ id: 'b', desc: true })
    expect(serializeOrden({ id: 'b', desc: true })).toBe('-b')
    expect(resolveProducto('inexistente')).toBe('caja-ahorro')
    expect(resolveProducto('tarjeta-gold')).toBe('tarjeta-gold')
  })
})

describe('formatPeriodo', () => {
  it('muestra mes y año', () => {
    expect(formatPeriodo('2026-12')).toBe('diciembre de 2026')
    expect(formatPeriodo('2026-13')).toBeNull()
    expect(formatPeriodo(null)).toBeNull()
  })
})
