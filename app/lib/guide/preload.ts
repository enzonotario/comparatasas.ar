interface ConnectionLike {
  saveData?: boolean
  effectiveType?: string
}

const SLOW_CONNECTIONS = new Set(['2g', 'slow-2g'])
const IDLE_TIMEOUT_MS = 3000
const IDLE_FALLBACK_MS = 300
/** Stop waiting for page content that never shows up (empty or failed data). */
const CONTENT_TIMEOUT_MS = 15000
const CONTENT_POLL_MS = 250
/** Time for other work deferred to after load (such as swapped banners) to begin. */
const SETTLE_MS = 1000
const IMAGES_TIMEOUT_MS = 10000

/** Whether an image in the viewport is still loading. */
export function hasPendingVisibleImage(): boolean {
  return Array.from(document.images).some((image) => {
    if (image.complete) return false
    const rect = image.getBoundingClientRect()
    return rect.width > 0 && rect.bottom > 0 && rect.top < window.innerHeight
  })
}

/** Whether the 3D mascot may load in the background, before any click. */
export function canPreloadMascot(connection: ConnectionLike | undefined, hasWebGL: boolean) {
  if (!hasWebGL || connection?.saveData) return false
  return !SLOW_CONNECTIONS.has(connection?.effectiveType ?? '')
}

export function supportsMascotPreload(): boolean {
  const { connection } = navigator as Navigator & { connection?: ConnectionLike }
  return canPreloadMascot(connection, typeof WebGL2RenderingContext !== 'undefined')
}

/**
 * Decide which 3D failure to report. Failures while the guide is closed are
 * reported once per page view; skipped preloads never get here.
 */
export function createMascotFailureReporter(report: (kind: '3d' | '3d-preload') => void) {
  let reportedPreload = false
  return (isOpen: boolean) => {
    if (isOpen) return report('3d')
    if (reportedPreload) return
    reportedPreload = true
    report('3d-preload')
  }
}

/** Probe for a usable WebGL 2 context, releasing it right away. */
export function hasWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!gl
  } catch {
    return false
  }
}

const models = new Map<string, Promise<ArrayBuffer>>()

/**
 * Download the model once per visit and reuse its bytes across pages.
 * `signal` only stops this caller from waiting; the download keeps going so
 * the next page can use it. Failed downloads are not kept.
 */
export function fetchMascotModel(
  url: string,
  signal: AbortSignal,
  background: boolean,
): Promise<ArrayBuffer> {
  let model = models.get(url)
  if (!model) {
    model = (async () => {
      const response = await fetch(url, { priority: background ? 'low' : 'auto' })
      if (!response.ok) throw new Error(`Mascot model request failed: ${response.status}`)
      return response.arrayBuffer()
    })()
    models.set(url, model)
    model.catch(() => models.delete(url))
  }
  const shared = model
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason)
    const onAbort = () => reject(signal.reason)
    signal.addEventListener('abort', onAbort, { once: true })
    shared.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort))
  })
}

/** Drop cached bytes, e.g. when they could not be parsed. */
export function forgetMascotModel(url: string) {
  models.delete(url)
}

/**
 * Run `start` once the page has loaded, its content is on screen and the
 * browser is idle. Returns a function that cancels the wait.
 */
export function scheduleMascotPreload(
  isContentReady: () => boolean,
  start: () => void,
  isBusy: () => boolean = hasPendingVisibleImage,
) {
  let cancelled = false
  let cleanup = () => {}

  function afterLoad(next: () => void) {
    if (document.readyState === 'complete') return next()
    window.addEventListener('load', next, { once: true })
    cleanup = () => window.removeEventListener('load', next)
  }

  function waitUntil(ready: () => boolean, timeout: number, next: () => void) {
    if (cancelled) return
    if (ready()) return next()
    const done = () => {
      cleanup()
      next()
    }
    const poll = window.setInterval(() => {
      if (ready()) done()
    }, CONTENT_POLL_MS)
    const timer = window.setTimeout(done, timeout)
    cleanup = () => {
      window.clearInterval(poll)
      window.clearTimeout(timer)
    }
  }

  function settle(next: () => void) {
    if (cancelled) return
    const timer = window.setTimeout(() => {
      waitUntil(() => !isBusy(), IMAGES_TIMEOUT_MS, next)
    }, SETTLE_MS)
    cleanup = () => window.clearTimeout(timer)
  }

  function afterPaint(next: () => void) {
    if (cancelled) return
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(next)
    })
    cleanup = () => cancelAnimationFrame(frame)
  }

  function whenIdle() {
    if (cancelled) return
    const run = () => {
      if (!cancelled) start()
    }
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(run, { timeout: IDLE_TIMEOUT_MS })
      cleanup = () => window.cancelIdleCallback(id)
    } else {
      const id = window.setTimeout(run, IDLE_FALLBACK_MS)
      cleanup = () => window.clearTimeout(id)
    }
  }

  afterLoad(() =>
    waitUntil(isContentReady, CONTENT_TIMEOUT_MS, () =>
      afterPaint(() => settle(() => afterPaint(whenIdle))),
    ),
  )
  return () => {
    cancelled = true
    cleanup()
  }
}
