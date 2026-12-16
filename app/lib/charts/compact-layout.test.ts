import { describe, expect, it } from 'vitest'
import {
  compactLogAxis,
  compactPointLabel,
  compactRankLayout,
  compactScatterLayout,
} from './compact-layout'

describe('ranking angosto', () => {
  it('pone cada nombre en un renglón arriba de su barra y separa los grupos', () => {
    const { domain, labels } = compactRankLayout({
      domain: ['g1', 'a', 'g2', 'b'],
      tickLabel: new Map([
        ['g1', 'Grupo 1'],
        ['a', 'Ualá'],
        ['g2', 'Grupo 2'],
        ['b', 'Otro'],
      ]),
      headerIds: new Set(['g1', 'g2']),
      logos: new Map([['Ualá', '/uala.png']]),
    })

    expect(domain).toEqual(['g1', 'label:a', 'a', 'space:g2', 'g2', 'label:b', 'b'])
    expect(labels.map(({ text, header, dx }) => [text, header, dx])).toEqual([
      ['Grupo 1', true, 0],
      ['Ualá', false, 20],
      ['Grupo 2', true, 0],
      ['Otro', false, 0],
    ])
  })
})

describe('eje logarítmico angosto', () => {
  it('limita las marcas y deja "sin límite" a la derecha del máximo', () => {
    const axis = compactLogAxis([1e4, 1e6, 1e8], { unlimited: true, maxTicks: 4 })

    expect(axis.ticks.length).toBeLessThanOrEqual(4)
    expect(axis.ticks.at(-1)).toBe(axis.unlimitedValue)
    expect(axis.unlimitedValue!).toBeGreaterThan(1e8)
    expect(axis.domain[1]).toBeGreaterThan(axis.unlimitedValue!)
  })

  it.each([[[]], [[0, -5, Number.NaN]], [[500_000]], [[3e6, 4e6]]])(
    'arma un dominio válido con %j',
    (values) => {
      const { domain, ticks } = compactLogAxis(values)

      expect(domain[0]).toBeGreaterThan(0)
      expect(domain[1]).toBeGreaterThan(domain[0])
      expect(ticks.length).toBeGreaterThan(0)
    },
  )
})

describe('etiqueta de un punto', () => {
  const base = { suffix: '20.0%', domain: [1, 100] as const, plotWidth: 200, hasLogo: true }

  it('no se sale por los bordes', () => {
    expect(compactPointLabel({ ...base, name: 'Ualá', value: 1 }).dx).toBe(20)
    expect(compactPointLabel({ ...base, name: 'Ualá', value: 100 }).dx).toBeLessThan(-40)
  })

  it('recorta el nombre y conserva la tasa', () => {
    const { text } = compactPointLabel({ ...base, name: 'x'.repeat(80), value: 10 })

    expect(text).toMatch(/…\s20\.0%$/)
    expect(text.length * 6.3 + 20).toBeLessThanOrEqual(200)
  })
})

describe('compactScatterLayout', () => {
  it('ubica los ítems sin tope a la derecha de los que tienen', () => {
    const { axis, points } = compactScatterLayout(
      [
        { name: 'Uno', x: 1_000_000, y: 20, hasLimit: true },
        { name: 'Dos', x: 45_000_000, y: 14, hasLimit: false },
      ],
      { width: 300, logos: new Map([['Uno', '/uno.png']]) },
    )

    expect(points[0]?.plotX).toBe(1_000_000)
    expect(points[1]?.plotX).toBe(axis.unlimitedValue)
    expect(points[1]!.plotX).toBeGreaterThan(1_000_000)
    expect(points[1]!.plotX).toBeLessThan(axis.domain[1])
  })

  it('devuelve posiciones finitas si ningún ítem tiene tope', () => {
    const { axis, points } = compactScatterLayout([{ name: 'Uno', x: 1, y: 20, hasLimit: false }], {
      width: 0,
      logos: new Map(),
    })

    expect(points[0]?.plotX).toBe(axis.unlimitedValue)
    expect(Number.isFinite(points[0]?.labelDx)).toBe(true)
  })
})
