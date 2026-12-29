export type GuideLauncher = '3d' | 'image'
export type GuideSource = 'mascot' | 'invitation'
export type GuideStepVia = 'playback' | 'skip'
export type GuideCloseReason = 'button' | 'escape' | 'navigation' | 'pagehide'
export type GuideControl = 'pause' | 'resume' | 'previous' | 'next' | 'mute' | 'unmute'
export type GuideSound = 'on' | 'off' | 'unavailable'

export interface GuideEvent {
  action:
    | 'view'
    | 'open'
    | 'replay'
    | 'step'
    | 'control'
    | 'complete'
    | 'close'
    | 'dismiss'
    | 'next_link'
    | 'fallback'
  route: string
  step?: string
  stepPosition?: number
  stepVia?: GuideStepVia
  launcher?: GuideLauncher
  invitation?: 'shown' | 'hidden'
  source?: GuideSource
  control?: GuideControl
  seconds?: number
  sound?: GuideSound
  reason?: GuideCloseReason
  linkUrl?: string
  linkPosition?: number
  fallback?: 'audio' | '3d' | '3d-preload' | 'load'
}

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
    isRunning: () => running,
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
