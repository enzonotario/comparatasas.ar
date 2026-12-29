import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

interface FakeEvent {
  path: string
  headers: Record<string, string>
  status: number
  response: Record<string, string | number>
}

type Hook = (event: FakeEvent, response: { body: unknown }) => void
let hook: Hook

beforeAll(async () => {
  const globals = {
    defineNitroPlugin: (fn: unknown) => fn,
    getRequestHeader: (event: FakeEvent, name: string) => event.headers[name],
    getResponseStatus: (event: FakeEvent) => event.status,
    setResponseStatus: (event: FakeEvent, status: number) => (event.status = status),
    setResponseHeader: (event: FakeEvent, name: string, value: string | number) =>
      (event.response[name] = value),
  }
  for (const [name, value] of Object.entries(globals)) vi.stubGlobal(name, value)
  const plugin = (await import('../server/plugins/guide-audio-range')).default as unknown as (
    app: unknown,
  ) => void
  plugin({ hooks: { hook: (_: string, fn: Hook) => (hook = fn) } })
})

afterAll(() => vi.unstubAllGlobals())

function request(init: Partial<FakeEvent> = {}) {
  const event: FakeEvent = {
    path: '/guide/audio/demo.0123456789ab.mp3',
    headers: {},
    status: 200,
    response: { 'Content-Length': 10 },
    ...init,
  }
  const response = { body: new Uint8Array(Buffer.from('0123456789')) as unknown }
  hook(event, response)
  const body = response.body instanceof Uint8Array ? Buffer.from(response.body).toString() : ''
  return { ...event, body }
}

describe('guide audio ranges', () => {
  it('announces range support on the whole file', () => {
    const res = request()
    expect(res.status).toBe(200)
    expect(res.response['Accept-Ranges']).toBe('bytes')
    expect(res.body).toBe('0123456789')
  })

  it('serves byte ranges', () => {
    const res = request({ headers: { range: 'bytes=2-4' } })
    expect(res.status).toBe(206)
    expect(res.response['Content-Range']).toBe('bytes 2-4/10')
    expect(res.response['Content-Length']).toBe(3)
    expect(res.body).toBe('234')
  })

  it('rejects unsatisfiable ranges', () => {
    const res = request({ headers: { range: 'bytes=20-' } })
    expect(res.status).toBe(416)
    expect(res.response['Content-Range']).toBe('bytes */10')
    expect(res.body).toBe('')
  })

  it('leaves other files alone', () => {
    const res = request({ path: '/other.mp3', headers: { range: 'bytes=2-4' } })
    expect(res.status).toBe(200)
    expect(res.response['Accept-Ranges']).toBeUndefined()
  })
})
