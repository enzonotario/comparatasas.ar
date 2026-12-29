export interface Rect {
  top: number
  left: number
  right: number
  bottom: number
}

/**
 * Combine elements sharing one `data-guide` value. Contiguous stacked pieces
 * (the cells of a table column) become a single rect; otherwise only the
 * first piece is used.
 */
export function unionTargetRects(rects: Rect[]): Rect | undefined {
  const [first, ...rest] = rects
  if (!first) return undefined
  const result = { ...first }
  for (const rect of rest) {
    const aligned = Math.abs(rect.left - first.left) < 4 && Math.abs(rect.right - first.right) < 4
    const contiguous = rect.top - result.bottom < 8 && rect.bottom >= result.top
    if (!aligned || !contiguous) break
    result.bottom = Math.max(result.bottom, rect.bottom)
  }
  return result
}

/** Clip `rect` to `bounds`, or return undefined when too little remains. */
export function clipRect(rect: Rect, bounds: Rect, minSize = 12): Rect | undefined {
  const clipped = {
    top: Math.max(rect.top, bounds.top),
    left: Math.max(rect.left, bounds.left),
    right: Math.min(rect.right, bounds.right),
    bottom: Math.min(rect.bottom, bounds.bottom),
  }
  if (clipped.right - clipped.left < minSize || clipped.bottom - clipped.top < minSize) {
    return undefined
  }
  return clipped
}

export function overlaps(a: Rect, b: Rect): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
}

/** Page scroll offset that places a target just below the fixed header. */
export function scrollTopForTarget(
  targetTop: number,
  scrollY: number,
  headerBottom: number,
  gap = 16,
): number {
  return Math.max(0, scrollY + targetTop - headerBottom - gap)
}
