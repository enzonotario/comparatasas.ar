import { afterEach, describe, expect, it, vi } from 'vitest'
import { createGuideTracker, whenInViewport, type GuideEvent } from './analytics'

function setup(pageView = { viewed: false }) {
  const events: GuideEvent[] = []
  const tracker = createGuideTracker({
    route: '/entidades/[slug]',
    steps: [{ id: 'hello' }, { id: 'table' }, { id: 'next' }],
    track: (event) => events.push(event),
    pageView,
    sound: () => 'on',
  })
  return { tracker, events, actions: () => events.map((event) => event.action) }
}

describe('createGuideTracker', () => {
  it('counts one view per page view, even across widgets', () => {
    const pageView = { viewed: false }
    const first = setup(pageView)
    first.tracker.view('3d', true)
    first.tracker.view('3d', true)
    const second = setup(pageView)
    second.tracker.view('image', false)
    expect(first.events).toEqual([
      { action: 'view', route: '/entidades/[slug]', launcher: '3d', invitation: 'shown' },
    ])
    expect(second.events).toEqual([])
  })

  it('sends the view before an early open', () => {
    const { tracker, events, actions } = setup()
    tracker.open('invitation', 'image', true)
    expect(actions()).toEqual(['view', 'open', 'step'])
    expect(events[1]).toMatchObject({ source: 'invitation', launcher: 'image' })
    expect(events[2]).toMatchObject({ step: 'hello', stepPosition: 1, stepVia: 'playback' })
  })

  it('reports each step once per run with how it was reached', () => {
    const { tracker, events } = setup()
    tracker.open('mascot', '3d', false)
    events.length = 0
    tracker.step(1, 'skip')
    tracker.step(0, 'skip')
    tracker.step(1, 'playback')
    tracker.step(2, 'playback')
    expect(events.map((e) => [e.step, e.stepPosition, e.stepVia])).toEqual([
      ['table', 2, 'skip'],
      ['next', 3, 'playback'],
    ])
  })

  it('counts played seconds without jumps', () => {
    const { tracker, events } = setup()
    tracker.open('mascot', '3d', true)
    tracker.progress(2.4)
    tracker.progress(2.4)
    tracker.seeked(20)
    tracker.progress(21)
    tracker.step(2, 'skip')
    tracker.close('escape')
    expect(events.at(-1)).toEqual({
      action: 'close',
      route: '/entidades/[slug]',
      step: 'next',
      stepPosition: 3,
      reason: 'escape',
      seconds: 3,
      sound: 'on',
    })
  })

  it('ends a run once', () => {
    const { tracker, actions } = setup()
    tracker.close('navigation')
    tracker.open('mascot', '3d', true)
    tracker.complete()
    tracker.close('button')
    tracker.close('pagehide')
    expect(actions()).toEqual(['view', 'open', 'step', 'complete'])
  })

  it('starts a fresh run on replay', () => {
    const { tracker, events, actions } = setup()
    tracker.open('mascot', '3d', true)
    tracker.progress(30)
    tracker.complete()
    events.length = 0
    tracker.replay()
    tracker.progress(5)
    tracker.close('pagehide')
    tracker.close('navigation')
    expect(actions()).toEqual(['replay', 'step', 'close'])
    expect(events.at(-1)?.seconds).toBe(5)
  })

  it('reports controls and link positions', () => {
    const { tracker, events } = setup()
    tracker.open('mascot', '3d', true)
    tracker.control('mute')
    tracker.nextLink('/lecaps', 1)
    expect(events.at(-2)).toMatchObject({ action: 'control', control: 'mute', stepPosition: 1 })
    expect(events.at(-1)).toMatchObject({ action: 'next_link', linkPosition: 2 })
  })

  it('swallows analytics failures', () => {
    const tracker = createGuideTracker({
      route: '/fal',
      steps: [{ id: 'hello' }],
      track: () => {
        throw new Error('blocked')
      },
    })
    expect(() => {
      tracker.open('mascot', 'image', true)
      tracker.close('button')
    }).not.toThrow()
  })
})

describe('whenInViewport', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('waits for a visible tab and fires once', () => {
    let notify: (entries: Partial<IntersectionObserverEntry>[]) => void = () => {}
    const listeners = new Set<() => void>()
    const doc = {
      visibilityState: 'hidden',
      addEventListener: (_: string, fn: () => void) => listeners.add(fn),
      removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
    }
    vi.stubGlobal('document', doc)
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: typeof notify) {
          notify = callback
        }

        observe() {}
        disconnect() {}
      },
    )
    const onVisible = vi.fn()
    whenInViewport({} as Element, onVisible)
    notify([{ isIntersecting: true, intersectionRatio: 1 }])
    expect(onVisible).not.toHaveBeenCalled()
    doc.visibilityState = 'visible'
    for (const fn of [...listeners]) fn()
    notify([{ isIntersecting: true, intersectionRatio: 1 }])
    expect(onVisible).toHaveBeenCalledTimes(1)
  })
})
