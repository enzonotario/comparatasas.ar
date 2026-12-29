import { describe, expect, it } from 'vitest'
import plazosFijos from '../guides/plazos-fijos'
import { createGuideRegistry, findGuide, guideRegistry } from './registry'
import {
  estimateTimeline,
  mouthOpenAt,
  stepIndexAt,
  timelineMismatches,
  type GuideTimeline,
} from './timeline'
import { GUIDE_ANIMATIONS, guideId } from './types'
import { getGuideAudioUrl, loadGuideTimeline } from './voice'

describe('guide registry', () => {
  it('finds the guide of a route', () => {
    expect(findGuide('/plazos-fijos')).toBe(plazosFijos)
    expect(findGuide('/plazos-fijos/')).toBe(plazosFijos)
    expect(findGuide('/plazos-fijos?dias=30#tabla')).toBe(plazosFijos)
  })

  it('returns nothing for routes without a guide', () => {
    expect(findGuide('/')).toBeUndefined()
    expect(findGuide('/plazos-fijos/uva-pago-periodico')).toBeUndefined()
    expect(findGuide('/toString')).toBeUndefined()
  })

  it('rejects duplicate routes', () => {
    expect(() => createGuideRegistry([plazosFijos, plazosFijos])).toThrow(/Duplicate/)
  })

  it('builds file ids from routes', () => {
    expect(guideId('/plazos-fijos')).toBe('plazos-fijos')
    expect(guideId('/plazos-fijos/uva-pago-periodico')).toBe('plazos-fijos--uva-pago-periodico')
    expect(guideId('/')).toBe('home')
  })

  it.each(guideRegistry.all)('$route has unique steps and known animations', (guide) => {
    const ids = guide.steps.map((step) => step.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const step of guide.steps) expect(GUIDE_ANIMATIONS).toContain(step.anim)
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

  it.each(guideRegistry.all)('$route copy matches its recorded voice', async (guide) => {
    const timeline = await loadGuideTimeline(guide.route)
    const audio = getGuideAudioUrl(guide.route)
    if (!timeline && !audio) return
    expect(timeline, `missing timeline for ${guide.route}`).toBeDefined()
    expect(timelineMismatches(guide, timeline!)).toEqual([])
    expect(audio).toBe(timeline!.audio)
    expect(audio).toMatch(/\?v=[a-f0-9]+$/)
  })
})
