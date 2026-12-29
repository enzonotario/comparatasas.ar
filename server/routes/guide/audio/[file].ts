import { parseByteRange } from '../../../../app/lib/guide/byte-range'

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

  setResponseHeaders(event, {
    'Content-Type': 'audio/mpeg',
    'Accept-Ranges': 'bytes',
    // The `?v=` query is the content hash.
    'Cache-Control': getQuery(event).v ? 'public, max-age=31536000, immutable' : 'no-cache',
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
  return event.method === 'HEAD' ? null : body
})
