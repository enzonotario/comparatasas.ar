import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { contentHash, guideVoice, isCurrentTimeline } from '../../../scripts/guide-voice'
import { parseByteRange } from './byte-range'
import { disableGuideChunkHints, isGuideChunkUrl } from './chunk'
import {
  clipRect,
  dockBottomFor,
  ringStyleFor,
  scrollTopForTarget,
  unionTargetRects,
} from './highlight'
import fondos from '../guides/fondos'
import plazosFijos from '../guides/plazos-fijos'
import {
  createGuideRegistry,
  findGuideRoute,
  guideRoutes,
  loadAllGuides,
  loadGuide,
  loadGuideTimeline,
} from './registry'
import {
  estimateTimeline,
  mouthOpenAt,
  stepIndexAt,
  timelineMismatches,
  type GuideTimeline,
} from './timeline'
import { GUIDE_ANIMATIONS, guideId, guideRouteFromId, isGuideShownFor } from './types'

const allGuides = await loadAllGuides()

describe('guide registry', () => {
  it('hides the funds guide in the entity views', () => {
    expect(isGuideShownFor(fondos, {})).toBe(true)
    expect(isGuideShownFor(fondos, { vista: 'fondos' })).toBe(true)
    expect(isGuideShownFor(fondos, { vista: 'administradoras' })).toBe(false)
    expect(isGuideShownFor(fondos, { vista: 'depositarias' })).toBe(false)
  })

  it('finds the guide of a route', () => {
    expect(findGuideRoute('/plazos-fijos')).toBe('/plazos-fijos')
    expect(findGuideRoute('/plazos-fijos/')).toBe('/plazos-fijos')
    expect(findGuideRoute('/plazos-fijos?dias=30#tabla')).toBe('/plazos-fijos')
  })

  it('returns nothing for routes without a guide', () => {
    expect(findGuideRoute('/about')).toBeUndefined()
    expect(findGuideRoute('/metodologia/fondos')).toBeUndefined()
    expect(findGuideRoute('/toString')).toBeUndefined()
  })

  it('names every guide file after its route', async () => {
    for (const route of guideRoutes) expect((await loadGuide(route))?.route).toBe(route)
  })

  it('matches route patterns after exact routes', () => {
    const detail = { ...plazosFijos, route: '/fondos/[nombre]' }
    const history = { ...plazosFijos, route: '/fondos/[nombre]/historico' }
    const market = { ...plazosFijos, route: '/fondos/mercado' }
    const registry = createGuideRegistry([detail, history, market])
    expect(registry.find('/fondos/some-fund')).toBe(detail)
    expect(registry.find('/fondos/some-fund/historico')).toBe(history)
    expect(registry.find('/fondos/mercado')).toBe(market)
    expect(registry.find('/fondos')).toBeUndefined()
    expect(registry.find('/fondos/some-fund/other')).toBeUndefined()
  })

  it('reuses a guide through a pattern alias', () => {
    const brokers = { ...plazosFijos, route: '/comisiones-brokers' }
    expect(createGuideRegistry([brokers]).find('/comisiones-brokers/acciones')).toBe(brokers)
  })

  it('finds a guide through a route alias', () => {
    const accounts = { ...plazosFijos, route: '/cuentas-billeteras' }
    expect(createGuideRegistry([accounts]).find('/')).toBe(accounts)
  })

  it('rejects duplicate routes', () => {
    expect(() => createGuideRegistry([plazosFijos, plazosFijos])).toThrow(/Duplicate/)
  })

  it('builds file ids from routes', () => {
    expect(guideId('/plazos-fijos')).toBe('plazos-fijos')
    expect(guideId('/plazos-fijos/uva-pago-periodico')).toBe('plazos-fijos--uva-pago-periodico')
    expect(guideId('/')).toBe('home')
    expect(guideId('/fondos/[nombre]/historico')).toBe('fondos--_nombre--historico')
    for (const route of ['/', '/usd', '/fondos/[nombre]/historico']) {
      expect(guideRouteFromId(guideId(route))).toBe(route)
    }
  })

  it.each(allGuides)('$route has unique steps and known animations', (guide) => {
    const ids = guide.steps.map((step) => step.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const step of guide.steps) expect(GUIDE_ANIMATIONS).toContain(step.anim)
    if (guide.readyTarget) {
      expect(guide.steps.map((step) => step.highlight)).toContain(guide.readyTarget)
    }
  })
})

describe('stepIndexAt', () => {
  const steps = [{ start: 0.1 }, { start: 5 }, { start: 12 }]

  it('picks the step playing at a given time', () => {
    expect(stepIndexAt(steps, 0)).toBe(0)
    expect(stepIndexAt(steps, 4.99)).toBe(0)
    expect(stepIndexAt(steps, 5)).toBe(1)
    expect(stepIndexAt(steps, 13)).toBe(2)
    expect(stepIndexAt(steps, 999)).toBe(2)
  })

  it('handles an empty timeline', () => {
    expect(stepIndexAt([], 1)).toBe(-1)
  })
})

describe('mouthOpenAt', () => {
  const curve = { fps: 10, values: [0, 100, 50] }

  it('reads and interpolates samples', () => {
    expect(mouthOpenAt(curve, 0)).toBe(0)
    expect(mouthOpenAt(curve, 0.1)).toBeCloseTo(1)
    expect(mouthOpenAt(curve, 0.05)).toBeCloseTo(0.5)
    expect(mouthOpenAt(curve, 0.15)).toBeCloseTo(0.75)
  })

  it('closes the mouth outside the curve', () => {
    expect(mouthOpenAt(curve, -1)).toBe(0)
    expect(mouthOpenAt(curve, 1)).toBe(0)
    expect(mouthOpenAt(undefined, 0.1)).toBe(0)
    expect(mouthOpenAt({ fps: 0, values: [100] }, 0)).toBe(0)
  })
})

describe('timeline sync', () => {
  function recorded(): GuideTimeline {
    return {
      route: plazosFijos.route,
      audio: '/guide/audio/test.mp3?v=1',
      sourceHash: 'test',
      voice: { id: 'v', name: 'V', model: 'm' },
      mouth: { fps: 30, values: [] },
      ...estimateTimeline(plazosFijos),
    }
  }

  it('detects copy changed after the voice was recorded', () => {
    const timeline = recorded()
    expect(timelineMismatches(plazosFijos, timeline)).toEqual([])
    const edited = {
      ...plazosFijos,
      steps: plazosFijos.steps.map((step, i) => (i === 0 ? { ...step, text: 'Hola' } : step)),
    }
    expect(timelineMismatches(edited, timeline)).toContain('step hello: text changed')
  })

  it.each(allGuides)('$route copy matches its recorded voice', async (guide) => {
    const timeline = await loadGuideTimeline(guide.route)
    const audio = timeline?.audio
    expect(timeline, `missing timeline for ${guide.route}`).toBeDefined()
    expect(timelineMismatches(guide, timeline!)).toEqual([])
    expect(isCurrentTimeline(guide, guideVoice(guide), timeline), 'stale recording').toBe(true)
    const mp3 = readFileSync(new URL(`../../../public${audio}`, import.meta.url))
    expect(audio).toBe(`/guide/audio/v2/${guideId(guide.route)}.${contentHash(mp3)}.mp3`)
    const { fps, values } = timeline!.mouth
    expect(Math.abs(values.length / fps - timeline!.duration)).toBeLessThan(0.1)
  })
})

describe('highlight geometry', () => {
  const cell = (top: number, left = 100) => ({ top, left, right: left + 80, bottom: top + 40 })

  it('merges stacked table cells into one column', () => {
    expect(unionTargetRects([cell(0), cell(40), cell(80)])).toEqual({
      top: 0,
      left: 100,
      right: 180,
      bottom: 120,
    })
  })

  it('merges neighbouring table columns', () => {
    expect(unionTargetRects([cell(0), cell(0, 180), cell(40), cell(40, 180)])).toEqual({
      top: 0,
      left: 100,
      right: 260,
      bottom: 80,
    })
  })

  it('keeps only the first of scattered targets', () => {
    expect(unionTargetRects([cell(0), cell(200)])).toEqual(cell(0))
    expect(unionTargetRects([])).toBeUndefined()
  })

  it('clips the ring and drops slivers', () => {
    const bounds = { top: 0, left: 0, right: 390, bottom: 500 }
    expect(clipRect({ top: 100, left: -20, right: 400, bottom: 900 }, bounds)).toEqual({
      top: 100,
      left: 0,
      right: 390,
      bottom: 500,
    })
    expect(clipRect({ top: 495, left: 0, right: 100, bottom: 600 }, bounds)).toBeUndefined()
  })

  it('scrolls targets below the fixed header', () => {
    expect(scrollTopForTarget(500, 100, 80)).toBe(504)
    expect(scrollTopForTarget(50, 0, 80)).toBe(0)
  })

  it('recognizes the 3D chunk', () => {
    expect(isGuideChunkUrl('_nuxt/guide-3d-abc.js')).toBe(true)
    expect(isGuideChunkUrl('_nuxt/abc.js')).toBe(false)
  })

  it('disables preload hints only for the 3D chunk', () => {
    const manifest = {
      a: { file: 'guide-3d-abc.js', prefetch: true, preload: true },
      b: { file: 'abc.js', prefetch: true, preload: true },
    }
    disableGuideChunkHints(manifest)
    expect(manifest.a).toMatchObject({ prefetch: false, preload: false })
    expect(manifest.b).toMatchObject({ prefetch: true, preload: true })
  })
})

describe('parseByteRange', () => {
  it('parses open, closed and suffix ranges', () => {
    expect(parseByteRange('bytes=0-1', 100)).toEqual({ start: 0, end: 1 })
    expect(parseByteRange('bytes=10-', 100)).toEqual({ start: 10, end: 99 })
    expect(parseByteRange('bytes=10-500', 100)).toEqual({ start: 10, end: 99 })
    expect(parseByteRange('bytes=-20', 100)).toEqual({ start: 80, end: 99 })
  })

  it('ignores missing headers and rejects unsatisfiable ranges', () => {
    expect(parseByteRange(undefined, 100)).toBeUndefined()
    expect(parseByteRange('bytes=0-1,5-6', 100)).toBeUndefined()
    expect(parseByteRange('bytes=100-', 100)).toBeNull()
    expect(parseByteRange('bytes=20-10', 100)).toBeNull()
  })
})

describe('guide geometry', () => {
  it('pads the ring around its target', () => {
    expect(ringStyleFor({ left: 10, top: 20, right: 110, bottom: 70 })).toEqual({
      transform: 'translate(6px, 16px)',
      width: '108px',
      height: '58px',
    })
  })

  it('lifts the dock above fixed elements', () => {
    expect(dockBottomFor(0)).toBe(16)
    expect(dockBottomFor(2)).toBe(16)
    expect(dockBottomFor(50)).toBe(62)
  })
})
