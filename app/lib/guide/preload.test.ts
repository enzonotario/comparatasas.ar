import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  canPreloadMascot,
  createMascotFailureReporter,
  fetchMascotModel,
  forgetMascotModel,
  scheduleMascotPreload,
} from './preload'
import { GUIDE_MODEL_URL } from './types'

describe('canPreloadMascot', () => {
  it('preloads on ordinary connections', () => {
    expect(canPreloadMascot(undefined, true)).toBe(true)
    expect(canPreloadMascot({ effectiveType: '4g', saveData: false }, true)).toBe(true)
    expect(canPreloadMascot({ effectiveType: '3g' }, true)).toBe(true)
  })

  it('waits for a click on Save-Data, 2g or without WebGL', () => {
    expect(canPreloadMascot({ saveData: true, effectiveType: '4g' }, true)).toBe(false)
    expect(canPreloadMascot({ effectiveType: '2g' }, true)).toBe(false)
    expect(canPreloadMascot({ effectiveType: 'slow-2g' }, true)).toBe(false)
    expect(canPreloadMascot({ effectiveType: '4g' }, false)).toBe(false)
  })
})

describe('createMascotFailureReporter', () => {
  it('reports background failures once and open failures every time', () => {
    const report = vi.fn()
    const fail = createMascotFailureReporter(report)
    fail(false)
    fail(false)
    fail(true)
    fail(true)
    expect(report.mock.calls).toEqual([['3d-preload'], ['3d'], ['3d']])
  })
})

describe('scheduleMascotPreload', () => {
  let win: EventTarget & Record<string, unknown>
  let doc: { readyState: string }
  let idle: (() => void)[]

  beforeEach(() => {
    vi.useFakeTimers()
    idle = []
    doc = { readyState: 'loading', images: [] } as typeof doc
    win = Object.assign(new EventTarget() as EventTarget & Record<string, unknown>, {
      setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
      clearTimeout: (id: number) => clearTimeout(id),
      setInterval: (fn: () => void, ms: number) => setInterval(fn, ms),
      clearInterval: (id: number) => clearInterval(id),
      requestIdleCallback: vi.fn((fn: () => void) => idle.push(fn)),
      cancelIdleCallback: vi.fn(() => {
        idle = []
      }),
    })
    vi.stubGlobal('window', win)
    vi.stubGlobal('document', doc)
    vi.stubGlobal('requestAnimationFrame', (fn: () => void) => setTimeout(fn, 16))
    vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id))
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  function load() {
    doc.readyState = 'complete'
    win.dispatchEvent(new Event('load'))
  }

  it('waits for load, then content, then an idle callback', () => {
    let ready = false
    const start = vi.fn()
    scheduleMascotPreload(() => ready, start)
    vi.advanceTimersByTime(1000)
    expect(win.requestIdleCallback).not.toHaveBeenCalled()
    load()
    vi.advanceTimersByTime(1000)
    expect(win.requestIdleCallback).not.toHaveBeenCalled()
    ready = true
    vi.advanceTimersByTime(2000)
    expect(win.requestIdleCallback).toHaveBeenCalledWith(expect.any(Function), {
      timeout: expect.any(Number),
    })
    expect(start).not.toHaveBeenCalled()
    idle[0]!()
    expect(start).toHaveBeenCalledOnce()
  })

  it('falls back to a timeout without requestIdleCallback', () => {
    delete win.requestIdleCallback
    doc.readyState = 'complete'
    const start = vi.fn()
    scheduleMascotPreload(() => true, start)
    expect(start).not.toHaveBeenCalled()
    vi.advanceTimersByTime(2000)
    expect(start).toHaveBeenCalledOnce()
  })

  it('waits for visible images still loading', () => {
    doc.readyState = 'complete'
    let busy = true
    scheduleMascotPreload(
      () => true,
      vi.fn(),
      () => busy,
    )
    vi.advanceTimersByTime(3000)
    expect(win.requestIdleCallback).not.toHaveBeenCalled()
    busy = false
    vi.advanceTimersByTime(500)
    expect(win.requestIdleCallback).toHaveBeenCalledOnce()
  })

  it('does not wait forever for missing content', () => {
    doc.readyState = 'complete'
    scheduleMascotPreload(() => false, vi.fn())
    vi.advanceTimersByTime(20000)
    expect(win.requestIdleCallback).toHaveBeenCalledOnce()
  })

  it('can be cancelled at every stage', () => {
    const start = vi.fn()
    scheduleMascotPreload(() => true, start)()
    load()
    vi.advanceTimersByTime(1000)
    expect(win.requestIdleCallback).not.toHaveBeenCalled()

    scheduleMascotPreload(() => false, start)()
    vi.advanceTimersByTime(20000)
    expect(win.requestIdleCallback).not.toHaveBeenCalled()

    const cancel = scheduleMascotPreload(() => true, start)
    vi.advanceTimersByTime(2000)
    const pending = idle[0]!
    cancel()
    expect(win.cancelIdleCallback).toHaveBeenCalled()
    pending()
    expect(start).not.toHaveBeenCalled()
  })
})

describe('mascot model request', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    forgetMascotModel('/m.glb')
  })

  it('reuses the downloaded model across pages', async () => {
    const fetchMock = vi.fn(async () => new Response(new Uint8Array([1, 2])))
    vi.stubGlobal('fetch', fetchMock)
    const first = new AbortController()
    const pending = fetchMascotModel('/m.glb', first.signal, true)
    first.abort()
    await expect(pending).rejects.toBeDefined()
    const next = await fetchMascotModel('/m.glb', new AbortController().signal, true)
    expect(await fetchMascotModel('/m.glb', new AbortController().signal, false)).toBe(next)
    expect(fetchMock).toHaveBeenCalledOnce()
  })

  it('carries the file hash in its name', () => {
    const file = readFileSync(new URL(`../../../public${GUIDE_MODEL_URL}`, import.meta.url))
    const hash = createHash('sha256').update(file).digest('hex').slice(0, 10)
    expect(GUIDE_MODEL_URL).toBe(`/guide/carpincho.${hash}.glb`)
    expect(readdirSync(new URL('../../../public/guide/', import.meta.url)).sort()).toEqual([
      'audio',
      `carpincho.${hash}.glb`,
    ])
  })

  it('uses low priority only for background loads', async () => {
    const fetchMock = vi.fn(async () => new Response(new Uint8Array([1, 2])))
    vi.stubGlobal('fetch', fetchMock)
    const { signal } = new AbortController()
    expect((await fetchMascotModel('/m.glb', signal, true)).byteLength).toBe(2)
    forgetMascotModel('/m.glb')
    await fetchMascotModel('/m.glb', signal, false)
    expect(fetchMock.mock.calls).toEqual([
      ['/m.glb', { priority: 'low' }],
      ['/m.glb', { priority: 'auto' }],
    ])
  })

  it('rejects failed responses', async () => {
    vi.stubGlobal('fetch', async () => new Response(null, { status: 404 }))
    await expect(fetchMascotModel('/m.glb', new AbortController().signal, true)).rejects.toThrow(
      /404/,
    )
    vi.stubGlobal('fetch', async () => new Response(new Uint8Array([1])))
    expect((await fetchMascotModel('/m.glb', new AbortController().signal, false)).byteLength).toBe(
      1,
    )
  })
})
