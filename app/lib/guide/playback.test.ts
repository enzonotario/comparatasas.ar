import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createGuidePlayback, releaseGuideAudio, STALL_TIMEOUT_MS } from './playback'

class FakeAudio extends EventTarget {
  currentTime = 0
  paused = true
  ended = false
  error: object | null = null
  playResult: () => Promise<void> = () => Promise.resolve()
  loads = 0

  play() {
    if (this.paused) {
      this.paused = false
      this.emit('play')
    }
    return this.playResult()
  }

  pause() {
    if (this.paused) return
    this.paused = true
    this.emit('pause')
  }

  load() {
    this.loads++
    this.error = null
    this.currentTime = 0
  }

  emit(type: string) {
    this.dispatchEvent(new Event(type))
  }
}

const flush = () => new Promise((resolve) => setImmediate(resolve))

function setup(audio = new FakeAudio()) {
  const callbacks = {
    onTick: vi.fn(),
    onEnd: vi.fn(),
    onFallback: vi.fn(),
    onExternalPause: vi.fn(),
  }
  const playback = createGuidePlayback({
    audio: audio as unknown as HTMLAudioElement,
    getDuration: () => 10,
    ...callbacks,
  })
  return { audio, playback, ...callbacks }
}

describe('createGuidePlayback', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
    vi.stubGlobal('document', { hidden: false })
    vi.stubGlobal('requestAnimationFrame', (fn: () => void) => setTimeout(fn, 16))
    vi.stubGlobal('cancelAnimationFrame', (id: ReturnType<typeof setTimeout>) => clearTimeout(id))
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('pauses and resumes without reporting its own changes', () => {
    const { audio, playback, onExternalPause } = setup()
    playback.start()
    audio.currentTime = 2
    playback.pause()
    expect(audio.paused).toBe(true)
    expect(playback.isPaused()).toBe(true)
    playback.resume()
    expect(audio.paused).toBe(false)
    expect(playback.time()).toBe(2)
    expect(onExternalPause).not.toHaveBeenCalled()
  })

  it('follows an external pause and resumes with one call', () => {
    const { audio, playback, onExternalPause } = setup()
    playback.start()
    audio.currentTime = 3
    audio.pause()
    expect(playback.isPaused()).toBe(true)
    expect(onExternalPause).toHaveBeenLastCalledWith(true)
    playback.resume()
    expect(playback.isPaused()).toBe(false)
    expect(audio.paused).toBe(false)
  })

  it('follows an external resume', () => {
    const { audio, playback, onExternalPause, onTick } = setup()
    playback.start()
    playback.pause()
    void audio.play()
    expect(playback.isPaused()).toBe(false)
    expect(onExternalPause).toHaveBeenLastCalledWith(false)
    onTick.mockClear()
    vi.advanceTimersByTime(50)
    expect(onTick).toHaveBeenCalled()
  })

  it('ignores a stale pause event once playback is running again', () => {
    const { audio, playback, onExternalPause } = setup()
    playback.start()
    audio.emit('pause')
    expect(playback.isPaused()).toBe(false)
    expect(onExternalPause).not.toHaveBeenCalled()
  })

  it('seeks while playing and while paused', () => {
    const { audio, playback, onTick, onExternalPause } = setup()
    playback.start()
    playback.seek(4)
    expect(audio.currentTime).toBe(4)
    expect(onTick).toHaveBeenLastCalledWith(4)
    playback.pause()
    playback.seek(6)
    expect(playback.time()).toBe(6)
    expect(playback.isPaused()).toBe(true)
    expect(onExternalPause).not.toHaveBeenCalled()
  })

  it('ends once and replays from the start', () => {
    const { audio, playback, onEnd, onExternalPause } = setup()
    playback.start()
    audio.currentTime = 10
    audio.ended = true
    audio.paused = true
    audio.emit('pause')
    audio.emit('ended')
    audio.emit('ended')
    expect(onEnd).toHaveBeenCalledTimes(1)
    expect(onExternalPause).not.toHaveBeenCalled()
    audio.ended = false
    playback.start()
    expect(audio.currentTime).toBe(0)
    expect(playback.isPaused()).toBe(false)
  })

  it.each(['natural', 'early'])('ignores an external play after a %s end', (kind) => {
    const { audio, playback, onExternalPause } = setup()
    playback.start()
    if (kind === 'early') {
      playback.end()
    } else {
      audio.ended = true
      audio.pause()
      audio.emit('ended')
      audio.ended = false
    }
    void audio.play()
    expect(audio.paused).toBe(true)
    expect(playback.isPaused()).toBe(true)
    expect(onExternalPause).not.toHaveBeenCalled()
    playback.start()
    expect(audio.paused).toBe(false)
  })

  it('falls back to the timer when play() is rejected', async () => {
    const { audio, playback, onFallback, onEnd } = setup()
    audio.playResult = () => Promise.reject(new DOMException('no', 'NotAllowedError'))
    playback.start()
    await flush()
    expect(onFallback).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(2000)
    expect(playback.time()).toBeCloseTo(2, 1)
    vi.advanceTimersByTime(9000)
    expect(onEnd).toHaveBeenCalledTimes(1)
  })

  it('ignores an AbortError', async () => {
    const { audio, playback, onFallback } = setup()
    audio.playResult = () => Promise.reject(new DOMException('no', 'AbortError'))
    playback.start()
    await flush()
    expect(onFallback).not.toHaveBeenCalled()
    expect(playback.isPaused()).toBe(false)
  })

  it('reloads the audio on replay and on reopen after an error', () => {
    const { audio, playback, onFallback } = setup()
    playback.start()
    audio.error = {}
    audio.emit('error')
    expect(onFallback).toHaveBeenCalledTimes(1)
    playback.start()
    expect(audio.loads).toBe(1)
    audio.currentTime = 1
    expect(playback.time()).toBe(1)

    audio.error = {}
    audio.emit('error')
    playback.stop()
    const reopened = setup(audio)
    reopened.playback.start()
    expect(audio.loads).toBe(2)
    expect(reopened.onFallback).not.toHaveBeenCalled()
  })

  it('falls back when audio stalls and keeps it silent afterwards', () => {
    const { audio, playback, onFallback } = setup()
    audio.playResult = () => new Promise(() => {})
    playback.start()
    vi.advanceTimersByTime(STALL_TIMEOUT_MS - 1)
    expect(onFallback).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(onFallback).toHaveBeenCalledTimes(1)
    expect(audio.paused).toBe(true)
    vi.advanceTimersByTime(1000)
    void audio.play()
    expect(audio.paused).toBe(true)
    expect(playback.time()).toBeCloseTo(1, 1)
  })

  it('does not fall back while audio progresses or is paused', () => {
    const { audio, playback, onFallback } = setup()
    playback.start()
    for (let i = 0; i < 4; i++) {
      audio.currentTime += 1
      vi.advanceTimersByTime(STALL_TIMEOUT_MS)
    }
    playback.pause()
    vi.advanceTimersByTime(STALL_TIMEOUT_MS * 2)
    expect(onFallback).not.toHaveBeenCalled()
  })

  it('releases the audio on stop', () => {
    const { audio, playback, onExternalPause, onFallback } = setup()
    playback.start()
    audio.currentTime = 2
    playback.stop()
    expect(audio.paused).toBe(true)
    expect(audio.currentTime).toBe(0)
    void audio.play()
    audio.pause()
    vi.advanceTimersByTime(STALL_TIMEOUT_MS * 2)
    expect(onExternalPause).not.toHaveBeenCalled()
    expect(onFallback).not.toHaveBeenCalled()
  })
})

describe('releaseGuideAudio', () => {
  it('pauses and unloads the element', () => {
    const audio = Object.assign(new FakeAudio(), { removeAttribute: vi.fn() })
    void audio.play()
    releaseGuideAudio(audio as unknown as HTMLAudioElement)
    expect(audio.paused).toBe(true)
    expect(audio.removeAttribute).toHaveBeenCalledWith('src')
    expect(audio.loads).toBe(1)
  })
})
