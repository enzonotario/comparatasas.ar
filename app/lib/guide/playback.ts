export interface GuidePlaybackOptions {
  audio?: HTMLAudioElement
  getDuration: () => number
  onTick: (time: number) => void
  onEnd: () => void
  onFallback?: () => void
  /** Called when something outside the widget pauses or resumes the audio. */
  onExternalPause?: (paused: boolean) => void
}

export interface GuidePlayback {
  /** Must run synchronously inside a user gesture the first time. */
  start: () => void
  pause: () => void
  /** End the run early; only start() or seek() bring it back. */
  end: () => void
  resume: () => void
  seek: (time: number) => void
  time: () => number
  isPaused: () => boolean
  stop: () => void
}

/** Time without progress before the timer takes over from the audio. */
export const STALL_TIMEOUT_MS = 6000

/** Silence an audio element for good when its page goes away. */
export function releaseGuideAudio(audio: HTMLAudioElement | undefined) {
  if (!audio) return
  audio.pause()
  audio.removeAttribute('src')
  audio.load()
}

/**
 * Clock driven by the audio element. When playback is rejected, fails or
 * stalls, a plain timer takes over so subtitles keep advancing.
 */
export function createGuidePlayback(options: GuidePlaybackOptions): GuidePlayback {
  const { audio } = options
  let usingAudio = Boolean(audio)
  let paused = true
  let stopped = false
  let ended = false
  let offset = 0
  let since = 0
  let frame = 0
  let playId = 0
  let watchdog: ReturnType<typeof setTimeout> | undefined
  let lastProgress = 0

  function time() {
    if (usingAudio && audio) return audio.currentTime
    return paused ? offset : offset + (performance.now() - since) / 1000
  }

  function finish() {
    if (stopped || ended) return
    ended = true
    offset = options.getDuration()
    paused = true
    cancel()
    disarm()
    options.onEnd()
  }

  function cancel() {
    cancelAnimationFrame(frame)
    frame = 0
  }

  function disarm() {
    clearTimeout(watchdog)
    watchdog = undefined
  }

  function arm() {
    disarm()
    if (!audio || !usingAudio || paused || stopped) return
    lastProgress = audio.currentTime
    watchdog = setTimeout(() => {
      watchdog = undefined
      if (!usingAudio || paused || stopped) return
      if (audio.currentTime !== lastProgress) arm()
      else fallback(audio.currentTime || 0)
    }, STALL_TIMEOUT_MS)
  }

  function tick() {
    frame = 0
    if (stopped || paused) return
    const now = time()
    if (!usingAudio && now >= options.getDuration()) {
      finish()
      return
    }
    options.onTick(now)
    schedule()
  }

  function schedule() {
    if (!frame && !stopped && !paused) frame = requestAnimationFrame(tick)
  }

  function fallback(at = 0) {
    if (!usingAudio || stopped) return
    usingAudio = false
    playId++
    disarm()
    audio?.pause()
    offset = at
    since = performance.now()
    options.onFallback?.()
    schedule()
  }

  function playAudio() {
    if (!audio) return
    const id = ++playId
    try {
      void Promise.resolve(audio.play()).catch((error: unknown) => {
        if (id !== playId || stopped || paused) return
        // A pause or seek that interrupted this play() is not a failure.
        if ((error as DOMException)?.name === 'AbortError') return
        fallback(audio.currentTime || 0)
      })
    } catch {
      fallback(0)
    }
    arm()
  }

  function onEnded() {
    if (usingAudio) finish()
  }

  function onError() {
    if (usingAudio) fallback(audio?.currentTime || 0)
  }

  function onTimeUpdate() {
    // Keeps steps in sync while the tab is hidden and rAF is suspended.
    if (!stopped && !paused && document.hidden) options.onTick(time())
  }

  // Media events are queued, so compare against the element's live state:
  // pauses and plays issued by the widget already match `paused`.
  function onPause() {
    if (!audio || !usingAudio || stopped || paused || ended) return
    if (!audio.paused || audio.ended || audio.error) return
    offset = audio.currentTime
    paused = true
    playId++
    cancel()
    disarm()
    options.onExternalPause?.(true)
  }

  function onPlay() {
    if (!audio || stopped || audio.paused) return
    if (!usingAudio || ended) {
      // The timer owns this run, or it is over: keep the audio silent.
      audio.pause()
      return
    }
    if (!paused) return
    paused = false
    options.onExternalPause?.(false)
    arm()
    schedule()
  }

  const listeners: [string, () => void][] = [
    ['ended', onEnded],
    ['error', onError],
    ['timeupdate', onTimeUpdate],
    ['pause', onPause],
    ['play', onPlay],
  ]
  for (const [type, listener] of listeners) audio?.addEventListener(type, listener)

  function play() {
    if (stopped) return
    paused = false
    ended = false
    since = performance.now()
    if (usingAudio) {
      if (audio?.error) fallback(offset)
      else playAudio()
    }
    options.onTick(time())
    schedule()
  }

  return {
    start() {
      if (stopped) return
      offset = 0
      if (audio) {
        if (audio.error) audio.load()
        usingAudio = true
        playId++
        if (audio.currentTime > 0) audio.currentTime = 0
      }
      play()
    },
    pause() {
      if (stopped || paused) return
      offset = time()
      paused = true
      playId++
      disarm()
      audio?.pause()
      cancel()
    },
    end() {
      if (stopped) return
      ended = true
      offset = options.getDuration()
      paused = true
      playId++
      cancel()
      disarm()
      audio?.pause()
    },
    resume() {
      if (paused && !ended) play()
    },
    seek(target) {
      if (stopped) return
      offset = Math.max(0, target)
      since = performance.now()
      ended = false
      if (audio && usingAudio) {
        try {
          audio.currentTime = offset
        } catch {
          fallback(offset)
        }
        arm()
      }
      options.onTick(offset)
    },
    time,
    isPaused: () => paused,
    stop() {
      stopped = true
      paused = true
      playId++
      cancel()
      disarm()
      if (!audio) return
      for (const [type, listener] of listeners) audio.removeEventListener(type, listener)
      audio.pause()
      audio.currentTime = 0
    },
  }
}
