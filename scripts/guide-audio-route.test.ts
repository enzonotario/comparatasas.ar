import { readdirSync, readFileSync } from 'node:fs'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

interface TestEvent {
  path: string
  node: { req: IncomingMessage; res: ServerResponse }
}

const dir = new URL('../public/guide/audio/v2/', import.meta.url)
const name = readdirSync(dir).find((file) => file.endsWith('.mp3'))!
const audio = readFileSync(new URL(name, dir))
const path = `/guide/audio/v2/${name}`

let server: Server
let origin: string
let app: {
  hooks: { hook: (name: string, fn: unknown) => void }
  localFetch: (input: string, init?: RequestInit) => Promise<Response>
}

beforeAll(async () => {
  vi.stubGlobal('defineNitroPlugin', (fn: unknown) => fn)
  let hook: (event: TestEvent, response: { body: unknown }) => void = () => {}
  app = {
    hooks: { hook: (_, fn) => (hook = fn as typeof hook) },
    // Like Nitro's adapter, which drops Content-Length from HEAD responses.
    localFetch: async (input, init) => {
      const res = await fetch(origin + input, {
        ...init,
        headers: { 'accept-encoding': 'identity' },
      })
      if (init?.method !== 'HEAD') return res
      const headers = new Headers(res.headers)
      headers.delete('content-length')
      return new Response(null, { status: res.status, headers })
    },
  }
  const plugin = (await import('../server/plugins/guide-audio-range')).default as unknown as (
    app: unknown,
  ) => void
  plugin(app)
  server = createServer((req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
    res.setHeader('Content-Type', 'audio/mpeg')
    const response: { body: unknown } = { body: audio }
    hook({ path: req.url!, node: { req, res } }, response)
    res.end(response.body)
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve))
  vi.unstubAllGlobals()
})

async function get(range?: string, target = path) {
  const res = await fetch(origin + target, {
    headers: { 'accept-encoding': 'identity', ...(range ? { range } : {}) },
  })
  return { res, body: Buffer.from(await res.arrayBuffer()) }
}

describe('guide audio responses', () => {
  it('serves the whole file with its length and range support', async () => {
    const { res, body } = await get()
    expect(res.status).toBe(200)
    expect(res.headers.get('content-length')).toBe(String(audio.length))
    expect(res.headers.get('transfer-encoding')).toBeNull()
    expect(res.headers.get('accept-ranges')).toBe('bytes')
    expect(res.headers.get('content-encoding')).toBe('identity')
    expect(res.headers.get('cache-control')).toBe(
      'public, max-age=31536000, immutable, no-transform',
    )
    expect(body.equals(audio)).toBe(true)
  })

  it('serves a byte range', async () => {
    const { res, body } = await get('bytes=0-99')
    expect(res.status).toBe(206)
    expect(res.headers.get('content-range')).toBe(`bytes 0-99/${audio.length}`)
    expect(res.headers.get('content-length')).toBe('100')
    expect(res.headers.get('accept-ranges')).toBe('bytes')
    expect(body.equals(audio.subarray(0, 100))).toBe(true)
  })

  it('serves a suffix range', async () => {
    const { res, body } = await get('bytes=-50')
    const start = audio.length - 50
    expect(res.status).toBe(206)
    expect(res.headers.get('content-range')).toBe(
      `bytes ${start}-${audio.length - 1}/${audio.length}`,
    )
    expect(res.headers.get('content-length')).toBe('50')
    expect(body.equals(audio.subarray(start))).toBe(true)
  })

  it('rejects unsatisfiable ranges', async () => {
    const { res, body } = await get(`bytes=${audio.length}-`)
    expect(res.status).toBe(416)
    expect(res.headers.get('content-range')).toBe(`bytes */${audio.length}`)
    expect(res.headers.get('content-length')).toBe('0')
    expect(body.length).toBe(0)
  })

  it('keeps the length on HEAD', async () => {
    const res = await app.localFetch(path, { method: 'HEAD' })
    expect(res.status).toBe(200)
    expect(res.headers.get('content-length')).toBe(String(audio.length))
    expect(res.headers.get('accept-ranges')).toBe('bytes')
    expect(res.body).toBeNull()
  })

  it('leaves other files alone', async () => {
    const { res } = await get('bytes=0-99', '/other.mp3')
    expect(res.status).toBe(200)
    expect(res.headers.get('accept-ranges')).toBeNull()
    expect(res.headers.get('content-encoding')).toBeNull()
  })
})
