import { parseByteRange } from '../../app/lib/guide/byte-range'

const AUDIO_PATH = /^\/guide\/audio\/v2\/[\w-]+\.[a-f0-9]+\.mp3$/

const isAudio = (path: string) => AUDIO_PATH.test(path.split('?')[0] ?? '')

// Nitro's static assets ignore `Range`, which Safari needs to play audio and
// every browser needs to seek. Answer ranges for the guide audio here.
// Cloudflare Pages serves these files as static assets, outside the Worker.
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('beforeResponse', (event, response) => {
    if (!isAudio(event.path)) return
    const body = response.body
    const res = event.node.res
    if (!(body instanceof Uint8Array) || res.statusCode !== 200) return
    const size = body.byteLength
    res.setHeader('Accept-Ranges', 'bytes')
    // Traefik's compress middleware gzips even mp3 and drops Content-Length and
    // Accept-Ranges, which leaves Cloudflare unable to answer ranges. It only
    // skips responses that already carry a Content-Encoding.
    res.setHeader('Content-Encoding', 'identity')
    const cacheControl = res.getHeader('Cache-Control')
    if (cacheControl) res.setHeader('Cache-Control', `${cacheControl}, no-transform`)
    const header = event.node.req.headers.range
    const range = parseByteRange(typeof header === 'string' ? header : undefined, size)
    if (range === undefined) {
      res.setHeader('Content-Length', size)
      return
    }
    if (range === null) {
      res.statusCode = 416
      res.setHeader('Content-Range', `bytes */${size}`)
      res.setHeader('Content-Length', 0)
      response.body = ''
      return
    }
    res.statusCode = 206
    res.setHeader('Content-Range', `bytes ${range.start}-${range.end}/${size}`)
    res.setHeader('Content-Length', range.end - range.start + 1)
    response.body = body.subarray(range.start, range.end + 1)
  })

  // Nitro's fetch adapter strips Content-Length from HEAD responses.
  const localFetch = nitroApp.localFetch
  nitroApp.localFetch = async (input, init) => {
    if (init?.method?.toUpperCase() !== 'HEAD' || !isAudio(String(input))) {
      return localFetch(input, init)
    }
    const full = await localFetch(input, { ...init, method: 'GET' })
    return new Response(null, {
      status: full.status,
      statusText: full.statusText,
      headers: full.headers,
    })
  }
})
