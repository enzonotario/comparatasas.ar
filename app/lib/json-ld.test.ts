import { describe, expect, it } from 'vitest'
import {
  OPEN_DATA_LICENSE_URL,
  openDataDatasetJsonLd,
  siteCreator,
} from './json-ld'

describe('openDataDatasetJsonLd', () => {
  const dataset = openDataDatasetJsonLd(
    [{ title: 'Resumen', file: 'summary.json' }],
    (file) => `https://comparatasas.ar/api/analytics/${file}`,
  )

  it('incluye creator y license, los campos que Search Console marca como faltantes', () => {
    expect(dataset.license).toBe(OPEN_DATA_LICENSE_URL)
    expect(dataset.creator).toEqual(siteCreator)
    expect(dataset.creator.name).toBe('Compara Tasas')
  })

  it('describe el conjunto con nombre, descripción y distribución JSON', () => {
    expect(dataset['@type']).toBe('Dataset')
    expect(dataset.name.length).toBeGreaterThan(10)
    expect(dataset.description.length).toBeGreaterThanOrEqual(50)
    expect(dataset.description.length).toBeLessThanOrEqual(5000)
    expect(dataset.distribution).toEqual([
      {
        '@type': 'DataDownload',
        name: 'Resumen',
        encodingFormat: 'application/json',
        contentUrl: 'https://comparatasas.ar/api/analytics/summary.json',
      },
    ])
  })
})
