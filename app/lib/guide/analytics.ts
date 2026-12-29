import type { GuidePlayback } from './playback'
import { stepIndexAt } from './timeline'
import type {
  GuideCloseReason,
  GuideControl,
  GuideEvent,
  GuideLauncher,
  GuideSound,
  GuideSource,
  GuideStepVia,
} from '../guide-analytics-event'

export type * from '../guide-analytics-event'

/** Shared by every widget mounted during one page view. */
export interface GuidePageView {
  viewed: boolean
}

export interface GuideTrackerOptions {
  route: string
  steps: ReadonlyArray<{ id: string }>
  track: (event: GuideEvent) => void
  pageView?: GuidePageView
  sound?: () => GuideSound
}

/**
 * Analytics of one mounted guide. A run starts with `open` or `replay` and
 * ends with exactly one `complete` or `close`.
 */
export function createGuideTracker(options: GuideTrackerOptions) {
  const { route, steps, track } = options
  const pageView = options.pageView ?? { viewed: false }
  let running = false
  let seen = new Set<number>()
  let index = 0
  let played = 0
  let last = 0

  const at = (i: number) => ({ step: steps[i]?.id, stepPosition: i + 1 })

  function send(event: Omit<GuideEvent, 'route'>) {
    try {
      track({ ...event, route })
    } catch {
      // Analytics must never break the guide.
    }
  }

  function view(launcher: GuideLauncher, invitation: boolean) {
    if (pageView.viewed) return
    pageView.viewed = true
    send({ action: 'view', launcher, invitation: invitation ? 'shown' : 'hidden' })
  }

  function step(i: number, via: GuideStepVia) {
    if (!running || !steps[i]) return
    index = i
    if (seen.has(i)) return
    seen.add(i)
    send({ action: 'step', ...at(i), stepVia: via })
  }

  function begin() {
    running = true
    seen = new Set()
    index = 0
    played = 0
    last = 0
    step(0, 'playback')
  }

  function end() {
    running = false
    return { seconds: Math.round(played), sound: options.sound?.() }
  }

  return {
    view,
    step,
    isViewed: () => pageView.viewed,
    open(source: GuideSource, launcher: GuideLauncher, invitation: boolean) {
      // An early click can beat the view: count the view first.
      view(launcher, invitation)
      send({ action: 'open', source, launcher })
      begin()
    },
    replay() {
      send({ action: 'replay' })
      begin()
    },
    /** Add the playback time elapsed since the previous reading. */
    progress(time: number) {
      if (!running || !Number.isFinite(time)) return
      if (time > last) played += time - last
      last = time
    },
    /** Move the playback clock without counting the jump. */
    seeked(time: number) {
      last = time
    },
    control(control: GuideControl) {
      send({ action: 'control', control, ...at(index) })
    },
    complete() {
      if (!running) return
      send({ action: 'complete', ...end() })
    },
    close(reason: GuideCloseReason) {
      if (!running) return
      send({ action: 'close', ...at(index), reason, ...end() })
    },
    dismiss() {
      send({ action: 'dismiss' })
    },
    nextLink(linkUrl: string, i: number) {
      send({ action: 'next_link', linkUrl, linkPosition: i + 1 })
    },
    fallback(fallback: NonNullable<GuideEvent['fallback']>) {
      send({ action: 'fallback', fallback })
    },
  }
}

/** Call `onVisible` once `element` is mostly inside the viewport of a visible tab. */
export function whenInViewport(element: Element, onVisible: () => void): () => void {
  if (typeof IntersectionObserver === 'undefined') {
    onVisible()
    return () => {}
  }
  let inView = false
  let done = false
  const check = () => {
    if (done || !inView || document.visibilityState !== 'visible') return
    stop()
    onVisible()
  }
  const observer = new IntersectionObserver(
    (entries) => {
      const entry = entries.at(-1)
      inView = !!entry?.isIntersecting && entry.intersectionRatio >= 0.49
      check()
    },
    { threshold: [0, 0.5] },
  )
  function stop() {
    done = true
    observer.disconnect()
    document.removeEventListener('visibilitychange', check)
  }
  document.addEventListener('visibilitychange', check)
  observer.observe(element)
  return stop
}

export interface GuideWiringOptions {
  tracker: ReturnType<typeof createGuideTracker>
  playback: () => GuidePlayback | undefined
  timeline: () => { duration: number; steps: ReadonlyArray<{ start: number }> }
  isOpen: () => boolean
  /** Tear the widget down; called after the close is tracked. */
  close: () => void
}

/** Connects the widget's playback and exits to its tracker. */
export function createGuideWiring(options: GuideWiringOptions) {
  const { tracker, playback, timeline } = options
  let via: GuideStepVia = 'playback'

  function progress() {
    const current = playback()
    if (current) tracker.progress(current.time())
  }

  function close(reason: GuideCloseReason) {
    if (!options.isOpen()) return
    progress()
    tracker.close(reason)
    options.close()
  }

  return {
    progress,
    close,
    tick(time: number) {
      tracker.progress(time)
      tracker.step(stepIndexAt(timeline().steps, time), via)
    },
    /** Jump to a step with the previous or next control. */
    skip(index: number, control: 'previous' | 'next') {
      const current = playback()
      const target = timeline().steps[index]
      if (!current || !target) return
      tracker.control(control)
      const time = Math.max(0, target.start)
      progress()
      tracker.seeked(time)
      via = 'skip'
      current.seek(time)
      via = 'playback'
    },
    /** The audio reached its end. */
    ended() {
      tracker.progress(timeline().duration)
    },
    followLink(to: string, index: number) {
      tracker.nextLink(to, index)
      close('navigation')
    },
    keydown(event: Pick<KeyboardEvent, 'key' | 'defaultPrevented'>) {
      if (event.key === 'Escape' && !event.defaultPrevented) close('escape')
    },
    pagehide: () => close('pagehide'),
    unmount() {
      progress()
      tracker.close('navigation')
    },
  }
}
