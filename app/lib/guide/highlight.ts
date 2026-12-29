/** Layout measurements shared by the highlight ring, the dock and scrolling. */
export const GUIDE_GEOMETRY = {
  /** Space between a target and its ring; also the ring's inset from the viewport. */
  ringPadding: 4,
  /** Space between the ring and the dock when they would overlap. */
  ringDockGap: 8,
  /** Distance from the dock to the bottom of the viewport. */
  dockGap: 16,
  /** Distance from the dock to a fixed element below it or to the header above it. */
  dockObstacleGap: 12,
  /** Distance between the header and a target scrolled into view. */
  scrollGap: 16,
  /** Visible height a target needs above the dock before the dock moves up. */
  minVisibleTarget: 160,
  /** Viewport width below which the dock spans the screen. */
  compactWidth: 768,
} as const

export interface Rect {
  top: number
  left: number
  right: number
  bottom: number
}

/**
 * Combine elements sharing one `data-guide` value. Contiguous pieces (the
 * cells of one or more neighbouring table columns) become a single rect;
 * otherwise only the first piece is used.
 */
export function unionTargetRects(rects: Rect[]): Rect | undefined {
  const [first, ...rest] = rects
  if (!first) return undefined
  const result = { ...first }
  for (const rect of rest) {
    const sameRow = Math.abs(rect.top - result.top) < 4 && Math.abs(rect.left - result.right) < 4
    if (sameRow) {
      result.right = rect.right
      result.bottom = Math.max(result.bottom, rect.bottom)
      continue
    }
    const aligned = rect.left > result.left - 4 && rect.right < result.right + 4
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

/** Inline style of the ring drawn around `rect`. */
export function ringStyleFor(rect: Rect) {
  const pad = GUIDE_GEOMETRY.ringPadding
  return {
    transform: `translate(${rect.left - pad}px, ${rect.top - pad}px)`,
    width: `${rect.right - rect.left + pad * 2}px`,
    height: `${rect.bottom - rect.top + pad * 2}px`,
  }
}

/** Bottom offset of the dock, clearing any fixed element below it. */
export function dockBottomFor(obstacle: number): number {
  const { dockGap, dockObstacleGap } = GUIDE_GEOMETRY
  return Math.max(dockGap, obstacle ? obstacle + dockObstacleGap : dockGap)
}

export function overlaps(a: Rect, b: Rect): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
}

/** Page scroll offset that places a target just below the fixed header. */
export function scrollTopForTarget(
  targetTop: number,
  scrollY: number,
  headerBottom: number,
  gap: number = GUIDE_GEOMETRY.scrollGap,
): number {
  return Math.max(0, scrollY + targetTop - headerBottom - gap)
}
