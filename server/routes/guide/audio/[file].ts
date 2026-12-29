import { parseByteRange } from '../../../../app/lib/guide/byte-range'

/** Same short content hash the voice generator puts in `?v=`. */
async function versionOf(data: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
  return Array.from(digest.subarray(0, 6), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

// Nitro's static assets ignore `Range`, which Safari needs to play audio and
// every browser needs to seek. Guide audio is served from here instead.
export default defineEventHandler(async (event) => {
  if (event.method !== 'GET' && event.method !== 'HEAD') {
    throw createError({ statusCode: 405, statusMessage: 'Method Not Allowed' })
  }
  const file = getRouterParam(event, 'file') ?? ''
  const storage = useStorage('assets:server')
  const key = `guide:${file}`
  if (!/^[a-z0-9-]+\.mp3$/.test(file) || !(await storage.hasItem(key))) {
    throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  }
  const raw = await storage.getItemRaw<Uint8Array | string>(key)
  if (!raw) throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  const data = typeof raw === 'string' ? Buffer.from(raw, 'base64') : Buffer.from(raw)
  const size = data.byteLength

  const requested = getQuery(event).v
  const current = typeof requested === 'string' && requested === (await versionOf(data))
  setResponseHeaders(event, {
    'Content-Type': 'audio/mpeg',
    'Accept-Ranges': 'bytes',
    'Cache-Control': current ? 'public, max-age=31536000, immutable' : 'no-cache',
  })

  const range = parseByteRange(getRequestHeader(event, 'range'), size)
  if (range === null) {
    setResponseStatus(event, 416)
    setResponseHeader(event, 'Content-Range', `bytes */${size}`)
    return ''
  }
  const body = range ? data.subarray(range.start, range.end + 1) : data
  if (range) {
    setResponseStatus(event, 206)
    setResponseHeader(event, 'Content-Range', `bytes ${range.start}-${range.end}/${size}`)
  }
  setResponseHeader(event, 'Content-Length', body.byteLength)
  // HEAD returns the body too: the HTTP layer drops it, while `null` becomes a 204.
  return body
})
