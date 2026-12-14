import { describe, expect, it } from 'vitest'
import {
  findProveedorMcp,
  getMcpBadge,
  getMcpSortValue,
  parseProveedoresMcp,
  type ProveedorMcp,
} from './proveedores-mcp'

const proveedores: ProveedorMcp[] = [
  { entidad: 'ripio', nombre: 'Ripio', mcp: true, estado: 'produccion' },
  { entidad: 'wallbit', nombre: 'Wallbit', mcp: true, estado: 'produccion' },
  { entidad: 'iol', nombre: 'InvertirOnline', mcp: true, estado: 'produccion' },
  { entidad: 'nuez', nombre: 'Nuez App', mcp: true, estado: 'produccion' },
  { entidad: 'belo', nombre: 'Belo', mcp: true, estado: 'beta' },
  { entidad: 'uala', nombre: 'Ualá', mcp: true, estado: 'beta' },
]

describe('parseProveedoresMcp', () => {
  it('devuelve [] si la respuesta no es un array', () => {
    expect(parseProveedoresMcp(null)).toEqual([])
    expect(parseProveedoresMcp({ error: 'not found' })).toEqual([])
  })

  it('descarta filas mal formadas o sin MCP', () => {
    expect(
      parseProveedoresMcp([
        proveedores[0],
        { entidad: 'x', nombre: 'X', mcp: false, estado: 'produccion' },
        { entidad: 'y', nombre: 'Y', mcp: true, estado: 'otro' },
        { nombre: 'Z', mcp: true, estado: 'beta' },
        null,
      ]),
    ).toEqual([proveedores[0]])
  })

  it('conserva la nota opcional y descarta notas inválidas', () => {
    const conNota = {
      entidad: 'mercado-pago',
      nombre: 'Mercado Pago',
      mcp: true,
      estado: 'produccion' as const,
      nota: 'MCP para desarrolladores/integradores; no opera la billetera del usuario',
    }
    expect(parseProveedoresMcp([conNota, { ...conNota, nota: 1 }])).toEqual([conNota])
  })
})

describe('findProveedorMcp', () => {
  it('normaliza tildes, mayúsculas y alias', () => {
    expect(findProveedorMcp('Ualá', proveedores)?.entidad).toBe('uala')
    expect(findProveedorMcp('UALA', proveedores)?.entidad).toBe('uala')
    expect(findProveedorMcp('wallBit', proveedores)?.entidad).toBe('wallbit')
    expect(findProveedorMcp('IOL', proveedores)?.entidad).toBe('iol')
    expect(findProveedorMcp('InvertirOnline', proveedores)?.entidad).toBe('iol')
    expect(findProveedorMcp('Nuez', proveedores)?.entidad).toBe('nuez')
    expect(findProveedorMcp('Nuez App', proveedores)?.entidad).toBe('nuez')
  })

  it('prueba cada nombre candidato de la fila', () => {
    expect(findProveedorMcp([undefined, '', 'Ripio'], proveedores)?.entidad).toBe('ripio')
  })

  it('no confunde entidades distintas', () => {
    expect(findProveedorMcp('Ualá Fondos', proveedores)).toBeUndefined()
    expect(findProveedorMcp('SUPERVIELLE HIT IOL', proveedores)).toBeUndefined()
    expect(findProveedorMcp('Galicia', proveedores)).toBeUndefined()
    expect(findProveedorMcp('Ripio', [])).toBeUndefined()
  })
})

describe('getMcpBadge', () => {
  it('rotula producción como «MCP» y beta como «MCP beta»', () => {
    expect(getMcpBadge('Ripio', proveedores)).toEqual({
      estado: 'produccion',
      label: 'MCP',
      title: 'Tiene MCP/API para agentes de IA',
    })
    expect(getMcpBadge('Belo', proveedores)).toMatchObject({ estado: 'beta', label: 'MCP beta' })
  })

  it('incluye la nota del proveedor en el tooltip del badge', () => {
    const conNota: ProveedorMcp[] = [
      {
        entidad: 'mercado-pago',
        nombre: 'Mercado Pago',
        mcp: true,
        estado: 'produccion',
        nota: 'MCP para desarrolladores/integradores; no opera la billetera del usuario',
      },
    ]
    expect(getMcpBadge('Mercado Pago', conNota)?.title).toBe(
      'Tiene MCP/API para agentes de IA. MCP para desarrolladores/integradores; no opera la billetera del usuario',
    )
  })

  it('devuelve undefined si no hay MCP conocido', () => {
    expect(getMcpBadge('Lemon Cash', proveedores)).toBeUndefined()
  })
})

describe('getMcpSortValue', () => {
  it('ordena producción antes que beta y deja sin MCP como undefined', () => {
    expect(getMcpSortValue('produccion')).toBe(2)
    expect(getMcpSortValue('beta')).toBe(1)
    expect(getMcpSortValue(undefined)).toBeUndefined()
  })
})
