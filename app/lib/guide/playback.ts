export interface GuidePlaybackOptions {
  audio?: HTMLAudioElement
  getDuration: () => number
  onTick: (time: number) => void
  onEnd: () => void
  onFallback?: () => void
}

export interface GuidePlayback {
  /** Must run synchronously inside a user gesture the first time. */
  start: () => void
  pause: () => void
  resume: () => void
  seek: (time: number) => void
  time: () => number
  isPaused: () => boolean
  stop: () => void
}

/**
 * Clock driven by the audio element. When playback is rejected or fails, a
 * plain timer takes over so subtitles keep advancing.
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
    options.onEnd()
  }

  function cancel() {
    cancelAnimationFrame(frame)
    frame = 0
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
    audio?.pause()
    usingAudio = false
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

  audio?.addEventListener('ended', onEnded)
  audio?.addEventListener('error', onError)
  audio?.addEventListener('timeupdate', onTimeUpdate)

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
      offset = 0
      if (audio && usingAudio && audio.currentTime > 0) audio.currentTime = 0
      play()
    },
    pause() {
      if (stopped || paused) return
      offset = time()
      paused = true
      playId++
      audio?.pause()
      cancel()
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
      if (!audio) return
      audio.removeEventListener('ended', onEnded)
      audio.removeEventListener('error', onError)
      audio.removeEventListener('timeupdate', onTimeUpdate)
      audio.pause()
      audio.currentTime = 0
    },
  }
}
