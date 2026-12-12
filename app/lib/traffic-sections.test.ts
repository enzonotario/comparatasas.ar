import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  sectionForPath,
  TRAFFIC_SECTIONS,
  trafficSectionIcon,
  trafficSectionLabel,
} from './traffic-sections'

describe('sectionForPath', () => {
  it('groups paths by their first segment', () => {
    expect(sectionForPath('/')).toBe('cuentas-billeteras')
    expect(sectionForPath('')).toBe('cuentas-billeteras')
    expect(sectionForPath('/cuentas-billeteras/graficos')).toBe('cuentas-billeteras')
    expect(sectionForPath('/plazos-fijos/uva-precancelable/')).toBe('plazos-fijos')
    expect(sectionForPath('/fondos/x/historico')).toBe('fondos')
    expect(sectionForPath('/Entidades/banco-nacion')).toBe('entidades')
    expect(sectionForPath('/cauciones?moneda=usd')).toBe('cauciones')
    expect(sectionForPath('/about')).toBe('institucional')
    expect(sectionForPath('/wp-login.php')).toBe('otras')
  })

  it('exposes labels and existing section icons', () => {
    expect(trafficSectionLabel('plazos-fijos')).toBe('Plazos Fijos')
    expect(trafficSectionLabel('unknown')).toBe('unknown')
    expect(trafficSectionIcon('sumarse')).toBeUndefined()
    for (const key of Object.keys(TRAFFIC_SECTIONS)) {
      const icon = trafficSectionIcon(key)
      if (icon)
        expect(existsSync(join(process.cwd(), 'public', 'assets', 'icons', icon))).toBe(true)
    }
  })
})
