import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { contentHash } from './guide-voice'

interface FakeEvent {
  method: string
  file: string
  query: Record<string, string>
  headers: Record<string, string>
  status: number
  response: Record<string, string | number>
}

const audio = Buffer.from('0123456789')
let handler: (event: FakeEvent) => Promise<unknown>

beforeAll(async () => {
  const globals = {
    defineEventHandler: (fn: unknown) => fn,
    createError: (error: { statusCode: number }) => Object.assign(new Error(), error),
    getRouterParam: (event: FakeEvent) => event.file,
    getQuery: (event: FakeEvent) => event.query,
    getRequestHeader: (event: FakeEvent, name: string) => event.headers[name],
    setResponseStatus: (event: FakeEvent, status: number) => (event.status = status),
    setResponseHeader: (event: FakeEvent, name: string, value: string | number) =>
      (event.response[name] = value),
    setResponseHeaders: (event: FakeEvent, headers: Record<string, string>) =>
      Object.assign(event.response, headers),
    useStorage: () => ({
      hasItem: async (key: string) => key === 'guide:demo.mp3',
      getItemRaw: async () => new Uint8Array(audio),
    }),
  }
  for (const [name, value] of Object.entries(globals)) vi.stubGlobal(name, value)
  handler = (await import('../server/routes/guide/audio/[file]')).default as never
})

afterAll(() => vi.unstubAllGlobals())

async function request(init: Partial<FakeEvent> = {}) {
  const event: FakeEvent = {
    method: 'GET',
    file: 'demo.mp3',
    query: {},
    headers: {},
    status: 200,
    response: {},
    ...init,
  }
  const body = await handler(event)
  return { ...event, body }
}

describe('guide audio route', () => {
  it('serves the whole file', async () => {
    const res = await request()
    expect(res.status).toBe(200)
    expect(res.response['Content-Type']).toBe('audio/mpeg')
    expect(res.response['Content-Length']).toBe(10)
    expect(String(res.body)).toBe('0123456789')
  })

  it('serves byte ranges', async () => {
    const res = await request({ headers: { range: 'bytes=2-4' } })
    expect(res.status).toBe(206)
    expect(res.response['Content-Range']).toBe('bytes 2-4/10')
    expect(res.response['Content-Length']).toBe(3)
    expect(String(res.body)).toBe('234')
  })

  it('rejects unsatisfiable ranges', async () => {
    const res = await request({ headers: { range: 'bytes=20-' } })
    expect(res.status).toBe(416)
    expect(res.response['Content-Range']).toBe('bytes */10')
  })

  it('returns 404 for unknown or invalid files', async () => {
    await expect(request({ file: 'other.mp3' })).rejects.toMatchObject({ statusCode: 404 })
    await expect(request({ file: '../demo.mp3' })).rejects.toMatchObject({ statusCode: 404 })
  })

  it('answers HEAD with 200 and the content length', async () => {
    const res = await request({ method: 'HEAD' })
    expect(res.status).toBe(200)
    expect(res.response['Content-Length']).toBe(10)
    // h3 turns a null result into 204.
    expect(res.body).not.toBeNull()
  })

  it('caches immutably only for the current content hash', async () => {
    const current = await request({ query: { v: contentHash(audio) } })
    expect(current.response['Cache-Control']).toContain('immutable')
    const stale = await request({ query: { v: '000000000000' } })
    expect(stale.response['Cache-Control']).toBe('no-cache')
    expect((await request()).response['Cache-Control']).toBe('no-cache')
  })
})
