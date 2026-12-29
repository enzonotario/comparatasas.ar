import { parseByteRange } from '../../app/lib/guide/byte-range'

// Nitro's static assets ignore `Range`, which Safari needs to play audio and
// every browser needs to seek. Answer ranges for the guide audio here.
// Cloudflare Pages serves these files as static assets, outside the Worker.
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('beforeResponse', (event, response) => {
    const path = event.path.split('?')[0] ?? ''
    if (!/^\/guide\/audio\/[\w-]+\.[a-f0-9]+\.mp3$/.test(path)) return
    const body = response.body
    if (!(body instanceof Uint8Array) || getResponseStatus(event) !== 200) return
    const size = body.byteLength
    setResponseHeader(event, 'Accept-Ranges', 'bytes')
    const range = parseByteRange(getRequestHeader(event, 'range'), size)
    if (range === undefined) return
    if (range === null) {
      setResponseStatus(event, 416)
      setResponseHeader(event, 'Content-Range', `bytes */${size}`)
      setResponseHeader(event, 'Content-Length', 0)
      response.body = ''
      return
    }
    setResponseStatus(event, 206)
    setResponseHeader(event, 'Content-Range', `bytes ${range.start}-${range.end}/${size}`)
    setResponseHeader(event, 'Content-Length', range.end - range.start + 1)
    response.body = body.subarray(range.start, range.end + 1)
  })
})
