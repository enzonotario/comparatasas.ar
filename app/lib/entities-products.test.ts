import { describe, expect, it } from 'vitest'
import {
  buildEntitiesFromSources,
  buildEntityDetailSections,
  formatCategoryBest,
  getCategoryBest,
  mapComisionesBancarias,
  mapComisionesBrokers,
  mapCuentas,
  mapFal,
  mapFondos,
  mapPlazosFijos,
  mapPlazosFijosPrecancelables,
  mapPlazosFijosUsd,
  mapPlazosFijosUvaPagoPeriodico,
  mapRemesas,
  mergeMcpOnlyEntities,
  parseRemesaCost,
  resolveEntityDetailSectionTo,
  type EntityProduct,
  type EntitySummary,
} from './entities-products'

describe('mapCuentas', () => {
  it('resolves account variants, formats the TNA and links the history page', () => {
    const { products, unmatched } = mapCuentas([
      { fondo: 'UALA PLUS 1', tna: 0.2 },
      { fondo: 'NARANJA X', tna: 0.325 },
      { fondo: 'CUENTA DESCONOCIDA', tna: 0.3 },
      { fondo: 'BRUBANK', tna: 0 },
    ])

    expect(products).toEqual([
      {
        entitySlug: 'uala',
        category: 'cuentas-remuneradas',
        categoryLabel: 'Cuentas remuneradas',
        product: 'Ualá Plus 1',
        metric: 'TNA 20%',
        value: 0.2,
        to: '/cuentas-billeteras',
        historySlug: 'uala-plus-1',
      },
      {
        entitySlug: 'naranja-x',
        category: 'cuentas-remuneradas',
        categoryLabel: 'Cuentas remuneradas',
        product: 'Naranja X',
        metric: 'TNA 32,5%',
        value: 0.325,
        to: '/cuentas-billeteras',
        historySlug: 'naranja-x',
      },
    ])
    expect(unmatched).toEqual(['CUENTA DESCONOCIDA'])
  })
})

describe('mapFondos', () => {
  it('lists funds shown as accounts (variable yield) under FCI, not cuentas', () => {
    const { products } = mapFondos({ fondos: [{ nombre: 'Mercado Fondo - Clase A' }] })
    expect(products).not.toHaveLength(0)
    expect(products.every((product) => product.category === 'fondos')).toBe(true)
  })

  it('shows the TNA of every fund with returns, not only money market', () => {
    const { products } = mapFondos({
      fondos: [
        {
          nombre: 'Cocos Acciones - Clase A',
          tipoRenta: 'Renta Variable',
          rendimientos: { ultimos7Dias: 1, unMes: 3 },
        },
        { nombre: 'Cocos Ahorro Dólares - Clase A' },
      ],
    })
    const acciones = products.find((product) => product.product === 'Cocos Acciones - Clase A')
    const dolares = products.find((product) => product.product === 'Cocos Ahorro Dólares - Clase A')
    expect(acciones?.value).toBeGreaterThan(0)
    expect(dolares).toBeDefined()
    expect(dolares?.value).toBeUndefined()
  })
})

describe('mapComisionesBancarias', () => {
  const comision = (producto: string, conceptos: Record<string, number | null>) => ({
    entidad: 'BANCO BBVA ARGENTINA S.A.',
    nombreComercial: 'BBVA',
    producto,
    conceptos,
  })

  it('shows amounts as text, without a numeric value', () => {
    const { products, unmatched } = mapComisionesBancarias({
      comisiones: [
        comision('cuenta-corriente', { mantenimientoMensual: 35500 }),
        comision('caja-ahorro', { cajeroOtraEntidadMismaRed: 0 }),
        comision('tarjeta-gold', { mantenimientoMensual: null }),
      ],
    })
    expect(unmatched).toEqual([])
    expect(products.map(({ metric }) => metric?.replace(/\s/g, ' '))).toEqual([
      'Mantenimiento: $ 35.500 / mes',
      'Cajero de otro banco: Gratis',
      undefined,
    ])
    expect(products.every((product) => product.value === undefined)).toBe(true)
    expect(products.map(({ amount }) => amount)).toEqual([35500, 0, undefined])
    expect(buildEntityDetailSections(products).map((section) => section.key)).toEqual([
      'comisiones-bancarias',
    ])
  })
})

describe('mapPlazosFijos', () => {
  it('emits one product per published term, using root TNA as 30 days', () => {
    const { products } = mapPlazosFijos([
      { entidad: 'BANCO DE LA NACION ARGENTINA', tnaClientes: 0.1925, tasas: [] },
      {
        entidad: 'REBA COMPAÑIA FINANCIERA S.A.',
        tnaClientes: 0.23,
        tasas: [
          { montoMinimo: null, montoMaximo: null, plazoMinDias: 60, plazoMaxDias: 60, tna: 0.24 },
          { montoMinimo: null, montoMaximo: null, plazoMinDias: 90, plazoMaxDias: 90, tna: 0.25 },
          { montoMinimo: null, montoMaximo: null, plazoMinDias: 365, plazoMaxDias: 365, tna: 0.3 },
        ],
      },
    ])

    expect(
      products.map(({ entitySlug, product, metric, value }) => ({
        entitySlug,
        product,
        metric,
        value,
      })),
    ).toEqual([
      {
        entitySlug: 'banco-nacion',
        product: 'Plazo fijo · 30 días',
        metric: 'TNA 19,25%',
        value: 0.1925,
      },
      {
        entitySlug: 'reba',
        product: 'Plazo fijo · 30 días',
        metric: 'TNA 23%',
        value: 0.23,
      },
      {
        entitySlug: 'reba',
        product: 'Plazo fijo · 60 días',
        metric: 'TNA 24%',
        value: 0.24,
      },
      {
        entitySlug: 'reba',
        product: 'Plazo fijo · 90 días',
        metric: 'TNA 25%',
        value: 0.25,
      },
      {
        entitySlug: 'reba',
        product: 'Plazo fijo · 1 año',
        metric: 'TNA 30%',
        value: 0.3,
      },
    ])
  })
})

describe('mapPlazosFijos terms', () => {
  it('aggregates amount tiers per term and names 120, 270 and 360 as 1 año', () => {
    const { products } = mapPlazosFijos([
      {
        entidad: 'BANCO BBVA ARGENTINA S.A.',
        tnaClientes: 0.17,
        tasas: [
          {
            montoMinimo: null,
            montoMaximo: 2_999_999,
            plazoMinDias: 30,
            plazoMaxDias: 30,
            tna: 0.2,
          },
          {
            montoMinimo: 3_000_000,
            montoMaximo: 9_999_999,
            plazoMinDias: 30,
            plazoMaxDias: 30,
            tna: 0.22,
          },
          {
            montoMinimo: null,
            montoMaximo: 2_999_999,
            plazoMinDias: 120,
            plazoMaxDias: 120,
            tna: 0.21,
          },
          {
            montoMinimo: null,
            montoMaximo: 2_999_999,
            plazoMinDias: 270,
            plazoMaxDias: 270,
            tna: 0.23,
          },
          {
            montoMinimo: null,
            montoMaximo: 2_999_999,
            plazoMinDias: 360,
            plazoMaxDias: 360,
            tna: 0.24,
          },
        ],
      },
    ])

    expect(products.map(({ product, metric, value }) => ({ product, metric, value }))).toEqual([
      { product: 'Plazo fijo · 30 días', metric: 'TNA hasta 22%', value: 0.22 },
      { product: 'Plazo fijo · 120 días', metric: 'TNA 21%', value: 0.21 },
      { product: 'Plazo fijo · 270 días', metric: 'TNA 23%', value: 0.23 },
      { product: 'Plazo fijo · 1 año', metric: 'TNA 24%', value: 0.24 },
    ])
  })
})

describe('mapPlazosFijosUsd', () => {
  it('emits one USD product per published term', () => {
    const { products } = mapPlazosFijosUsd([
      {
        entidad: 'BANCO DEL SOL S.A.',
        tna: 0.0125,
        tasas: [
          { montoMinimo: null, montoMaximo: null, plazoMinDias: 30, plazoMaxDias: 30, tna: 0.0125 },
          {
            montoMinimo: null,
            montoMaximo: null,
            plazoMinDias: 180,
            plazoMaxDias: 180,
            tna: 0.025,
          },
          { montoMinimo: null, montoMaximo: null, plazoMinDias: 365, plazoMaxDias: 365, tna: 0.03 },
        ],
      },
    ])

    expect(
      products.map(({ entitySlug, product, value, to }) => ({ entitySlug, product, value, to })),
    ).toEqual([
      {
        entitySlug: 'banco-del-sol',
        product: 'Plazo fijo USD · 30 días',
        value: 0.0125,
        to: '/usd/plazos-fijos',
      },
      {
        entitySlug: 'banco-del-sol',
        product: 'Plazo fijo USD · 180 días',
        value: 0.025,
        to: '/usd/plazos-fijos',
      },
      {
        entitySlug: 'banco-del-sol',
        product: 'Plazo fijo USD · 1 año',
        value: 0.03,
        to: '/usd/plazos-fijos',
      },
    ])
  })

  it('names USD 120, 150, 270 and 360, keeping one product per term', () => {
    const { products } = mapPlazosFijosUsd([
      {
        entidad: 'BANCO BBVA ARGENTINA S.A.',
        tna: 0.01,
        tasas: [
          {
            montoMinimo: null,
            montoMaximo: 19_999,
            plazoMinDias: 30,
            plazoMaxDias: 30,
            tna: 0.01,
          },
          {
            montoMinimo: 20_000,
            montoMaximo: 49_999,
            plazoMinDias: 30,
            plazoMaxDias: 30,
            tna: 0.015,
          },
          {
            montoMinimo: null,
            montoMaximo: 19_999,
            plazoMinDias: 120,
            plazoMaxDias: 120,
            tna: 0.02,
          },
          {
            montoMinimo: null,
            montoMaximo: 19_999,
            plazoMinDias: 150,
            plazoMaxDias: 150,
            tna: 0.021,
          },
          {
            montoMinimo: null,
            montoMaximo: 19_999,
            plazoMinDias: 270,
            plazoMaxDias: 270,
            tna: 0.025,
          },
          {
            montoMinimo: null,
            montoMaximo: 19_999,
            plazoMinDias: 360,
            plazoMaxDias: 360,
            tna: 0.03,
          },
        ],
      },
    ])

    expect(products.map(({ product, value }) => ({ product, value }))).toEqual([
      { product: 'Plazo fijo USD · 30 días', value: 0.015 },
      { product: 'Plazo fijo USD · 120 días', value: 0.02 },
      { product: 'Plazo fijo USD · 150 días', value: 0.021 },
      { product: 'Plazo fijo USD · 270 días', value: 0.025 },
      { product: 'Plazo fijo USD · 1 año', value: 0.03 },
    ])
  })
})

describe('mapPlazosFijosPrecancelables', () => {
  it('names each precancelable row by its term', () => {
    const { products } = mapPlazosFijosPrecancelables([
      { entidad: 'Banco del Sol', tna: 0.001, plazoMinDias: 90, plazoMaxDias: 90 },
      { entidad: 'Banco del Sol', tna: 0.015, plazoMinDias: 270, plazoMaxDias: 270 },
    ])

    expect(products.map(({ product, value, to }) => ({ product, value, to }))).toEqual([
      {
        product: 'Plazo fijo UVA precancelable · 90 días',
        value: 0.001,
        to: '/plazos-fijos/uva-precancelable',
      },
      {
        product: 'Plazo fijo UVA precancelable · 270 días',
        value: 0.015,
        to: '/plazos-fijos/uva-precancelable',
      },
    ])
  })
})

describe('buildEntityDetailSections', () => {
  it('splits plazos fijos tabs and usd pages into separate cards', () => {
    const products: EntityProduct[] = [
      {
        entitySlug: 'banco-del-sol',
        category: 'plazos-fijos',
        categoryLabel: 'Plazos fijos',
        product: 'Plazo fijo · 30 días',
        value: 0.2,
        to: '/plazos-fijos',
      },
      {
        entitySlug: 'banco-del-sol',
        category: 'plazos-fijos',
        categoryLabel: 'Plazos fijos',
        product: 'Plazo fijo UVA precancelable · 90 días',
        value: 0.001,
        to: '/plazos-fijos/uva-precancelable',
      },
      {
        entitySlug: 'banco-del-sol',
        category: 'usd',
        categoryLabel: 'Inversiones en USD',
        product: 'Plazo fijo USD · 30 días',
        value: 0.0125,
        to: '/usd/plazos-fijos',
      },
      {
        entitySlug: 'banco-del-sol',
        category: 'fondos',
        categoryLabel: 'Fondos comunes de inversión',
        product: 'Fondo X',
        value: 0.1,
        to: '/fondos/fondo-x',
      },
    ]

    expect(resolveEntityDetailSectionTo('/fondos/fondo-x')).toBe('/fondos')
    expect(resolveEntityDetailSectionTo('/plazos-fijos/uva-precancelable')).toBe(
      '/plazos-fijos/uva-precancelable',
    )

    expect(
      buildEntityDetailSections(products).map(({ key, to, label, products: items }) => ({
        key,
        to,
        label,
        count: items.length,
      })),
    ).toEqual([
      { key: 'plazos-fijos', to: '/plazos-fijos', label: 'Plazos fijos', count: 1 },
      {
        key: 'plazos-fijos-uva-precancelable',
        to: '/plazos-fijos/uva-precancelable',
        label: 'Plazo fijo UVA precancelable',
        count: 1,
      },
      { key: 'fondos', to: '/fondos', label: 'Fondos comunes de inversión', count: 1 },
      { key: 'usd-plazos-fijos', to: '/usd/plazos-fijos', label: 'Plazos fijos en USD', count: 1 },
    ])
  })
})

describe('mapPlazosFijosUvaPagoPeriodico', () => {
  it('lists every UVA term instead of collapsing to the best rate', () => {
    const { products } = mapPlazosFijosUvaPagoPeriodico([
      {
        entidad: 'Banco de la Nación Argentina',
        tasas: [
          { tna: 0.0225, plazoMinDias: 90, plazoMaxDias: 119 },
          { tna: 0.04, plazoMinDias: 900, plazoMaxDias: 1095 },
        ],
      },
    ])

    expect(
      products.map(({ entitySlug, product, value }) => ({ entitySlug, product, value })),
    ).toEqual([
      {
        entitySlug: 'banco-nacion',
        product: 'Plazo fijo UVA · 90–119 días',
        value: 0.0225,
      },
      {
        entitySlug: 'banco-nacion',
        product: 'Plazo fijo UVA · 900–1095 días',
        value: 0.04,
      },
    ])
  })
})

describe('mapComisionesBrokers', () => {
  it('prefers the commercial name and keeps the lowest fee per product', () => {
    const { products, unmatched } = mapComisionesBrokers({
      comisiones: [
        { entidad: 'macro', nombreComercial: 'Macro Securities', producto: 'acciones', tasa: 0.01 },
        {
          entidad: 'macro',
          nombreComercial: 'Macro Securities',
          producto: 'acciones',
          tasa: 0.005,
        },
        { entidad: 'iol', nombreComercial: 'InvertirOnline', producto: 'cedears', tasa: 0.005 },
        { entidad: 'nuevo', nombreComercial: 'Broker Nuevo', producto: 'bonos', tasa: 0.01 },
      ],
    })

    expect(
      products.map(({ entitySlug, product, metric, value, to }) => ({
        entitySlug,
        product,
        metric,
        value,
        to,
      })),
    ).toEqual([
      {
        entitySlug: 'macro-securities',
        product: 'Acciones',
        metric: 'Comisión desde 0,5%',
        value: 0.005,
        to: '/comisiones-brokers/acciones',
      },
      {
        entitySlug: 'iol',
        product: 'CEDEARs',
        metric: 'Comisión 0,5%',
        value: 0.005,
        to: '/comisiones-brokers/cedears',
      },
    ])
    expect(unmatched).toEqual(['Broker Nuevo / nuevo'])
  })
})

describe('mergeMcpOnlyEntities', () => {
  const base: EntitySummary[] = [
    { slug: 'uala', name: 'Ualá', type: 'billetera', products: [] },
    { slug: 'ripio', name: 'Ripio', type: 'billetera', products: [] },
  ]

  it('agrega entidades del catálogo MCP que no tienen otros productos', () => {
    const merged = mergeMcpOnlyEntities(base, [
      { entidad: 'uala' },
      { entidad: 'nuez' },
      { entidad: 'talo' },
    ])
    expect(merged.map((entity) => entity.slug)).toEqual(['nuez', 'ripio', 'talo', 'uala'])
    expect(merged.find((entity) => entity.slug === 'nuez')).toEqual({
      slug: 'nuez',
      name: 'Nuez App',
      type: 'billetera',
      products: [],
    })
    expect(merged.find((entity) => entity.slug === 'talo')?.products).toEqual([])
  })

  it('no cambia la lista si el catálogo MCP está vacío o el slug no está en el registro', () => {
    expect(mergeMcpOnlyEntities(base, [])).toBe(base)
    expect(mergeMcpOnlyEntities(base, [{ entidad: 'proveedor-inexistente' }])).toEqual(base)
  })
})

describe('buildEntitiesFromSources', () => {
  it('groups products per entity, skips failed or malformed sources and sorts by name', () => {
    const { entities, unmatched } = buildEntitiesFromSources({
      cuentas: [
        { fondo: 'UALA', tna: 0.19 },
        { fondo: 'BELO', tna: 0.19 },
      ],
      criptopesos: [{ entidad: 'BELO', token: 'ARGt', tna: 0.19 }],
      remesas: 'not an object',
    })

    expect(entities.map((entity) => [entity.slug, entity.products.length])).toEqual([
      ['belo', 2],
      ['uala', 1],
    ])
    expect(unmatched).toEqual([])
  })
})

describe('remesas cost', () => {
  it('parses zero and percentage costs, leaves fixed fees without a value', () => {
    expect(parseRemesaCost('0')).toBe(0)
    expect(parseRemesaCost('1.5%')).toBe(0.015)
    expect(parseRemesaCost('1%')).toBe(0.01)
    expect(parseRemesaCost('3 USD')).toBeUndefined()
    expect(parseRemesaCost('3 USD (ACH) / 20 USD (Wire)')).toBeUndefined()
    expect(parseRemesaCost(null)).toBeUndefined()
  })

  it('keeps the text metric and sets the numeric value', () => {
    const { products } = mapRemesas({
      remesas: [
        { compania: 'wise', costoRecibirPagos: '0' },
        { compania: 'arq', costoRecibirPagos: '3 USD' },
      ],
    })
    expect(
      products.map(({ entitySlug, metric, value }) => ({ entitySlug, metric, value })),
    ).toEqual([
      { entitySlug: 'wise', metric: 'Recibir pagos: sin costo', value: 0 },
      { entitySlug: 'arq', metric: 'Recibir pagos: 3 USD', value: undefined },
    ])
  })
})

describe('getCategoryBest', () => {
  const product = (category: EntityProduct['category'], value?: number): EntityProduct => ({
    entitySlug: 'x',
    category,
    categoryLabel: '',
    product: 'p',
    value,
    to: `/${category}/${value ?? 'none'}`,
  })

  it('takes the highest value for rates earned and links its product', () => {
    const products = [product('cuentas-remuneradas', 0.2), product('cuentas-remuneradas', 0.24)]
    expect(getCategoryBest(products, 'cuentas-remuneradas')).toEqual({
      value: 0.24,
      count: 2,
      to: '/cuentas-remuneradas/0.24',
    })
  })

  it('takes the lowest value for costs, including zero', () => {
    const products = [
      product('comisiones-cobro', 0.029),
      product('comisiones-cobro', 0.008),
      product('fal', 0),
      product('fal', 0.01),
    ]
    expect(getCategoryBest(products, 'comisiones-cobro')).toEqual({
      value: 0.008,
      count: 2,
      to: '/comisiones-cobro/0.008',
    })
    expect(getCategoryBest(products, 'fal')).toEqual({ value: 0, count: 2, to: '/fal/0' })
  })

  it('ignores products without a value and distinguishes no product from no value', () => {
    const products = [product('fondos'), product('fondos', 0.18), product('remesas')]
    expect(getCategoryBest(products, 'fondos')).toEqual({
      value: 0.18,
      count: 2,
      to: '/fondos/0.18',
    })
    expect(getCategoryBest(products, 'remesas')).toEqual({
      value: undefined,
      count: 1,
      to: '/remesas/none',
    })
    expect(getCategoryBest(products, 'usd')).toBeUndefined()
  })

  it('formats the cell compactly', () => {
    expect(formatCategoryBest({ value: 0.325, count: 1, to: '/' })).toBe('32,5%')
    expect(formatCategoryBest({ value: 0, count: 1, to: '/' })).toBe('0%')
    expect(formatCategoryBest({ count: 2, to: '/' })).toBe('Sí')
    expect(formatCategoryBest(undefined)).toBe('—')
  })
})

describe('mapFal', () => {
  it('suma entidades habilitadas por la CNV sin alternativa comercial', () => {
    const { products, unmatched } = mapFal({
      alternativas: [
        { entidad: 'bbva', nombreComercial: 'BBVA', nombrePlan: 'FAL I', comisionAnual: 0 },
      ],
      registroCnv: {
        entidadesHabilitadas: [
          { entidad: 'bbva', nombreComercial: 'BBVA', cantidadVehiculos: 19 },
          { entidad: 'comafi', nombreComercial: 'Banco Comafi', cantidadVehiculos: 1 },
          { entidad: 'comafi', nombreComercial: 'Banco Comafi', cantidadVehiculos: 3 },
          { entidad: 'macro', nombreComercial: 'Banco Macro', cantidadVehiculos: 0 },
          { entidad: 'chimpay', nombreComercial: 'Chimpay', cantidadVehiculos: 1 },
        ],
      },
    })

    expect(products.map((product) => [product.entitySlug, product.product, product.to])).toEqual([
      ['bbva', 'FAL I', '/fal'],
      ['banco-comafi', '4 vehículos autorizados por la CNV', '/fal?entidad=comafi'],
    ])
    expect(unmatched).toEqual([])
    expect(resolveEntityDetailSectionTo('/fal?entidad=comafi')).toBe('/fal')
  })
})
