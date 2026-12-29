export type ByteRange = { start: number; end: number }

/**
 * Parse a single `Range: bytes=...` header. Returns undefined for absent or
 * unsupported headers (serve the whole file) and null when unsatisfiable.
 */
export function parseByteRange(
  header: string | undefined,
  size: number,
): ByteRange | null | undefined {
  const match = header?.trim().match(/^bytes=(\d*)-(\d*)$/)
  if (!match || (!match[1] && !match[2])) return undefined
  if (!match[1]) {
    const suffix = Number(match[2])
    if (suffix === 0) return null
    return { start: Math.max(0, size - suffix), end: size - 1 }
  }
  const start = Number(match[1])
  if (start >= size) return null
  const end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1
  return end < start ? null : { start, end }
}
