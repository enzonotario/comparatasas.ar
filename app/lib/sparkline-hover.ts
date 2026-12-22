/**
 * Pointer math of the KPI sparklines (`OpenDataSparkline`): which point is under the cursor
 * and where its tooltip goes. Points are spread evenly over the width, first at the left
 * edge and last at the right edge.
 */

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(1, Math.max(0, value))
}

/**
 * Horizontal position (0 = left edge, 1 = right edge) of a pointer inside a box.
 * Positions outside the box are clamped, so a drag past the edge keeps the last point.
 */
export function pointerRatio(clientX: number, left: number, width: number): number {
  return width > 0 ? clamp01((clientX - left) / width) : 0
}

/** Index of the point closest to a horizontal position; -1 without points. */
export function nearestPointIndex(ratio: number, count: number): number {
  if (count <= 0) return -1
  return Math.round(clamp01(ratio) * (count - 1))
}

/** Horizontal position (0..1) of a point, the inverse of `nearestPointIndex`. */
export function pointRatio(index: number, count: number): number {
  return count > 1 ? clamp01(index / (count - 1)) : 0.5
}

/**
 * `translateX` (in % of the tooltip width) that keeps a tooltip anchored at `ratio` inside
 * its container: centered in the middle, left-aligned at the left edge, right-aligned at the
 * right edge.
 */
export function tooltipShiftPercent(ratio: number): number {
  return -clamp01(ratio) * 100
}

/**
 * Horizontal nudge (px) that brings a tooltip spanning `[left, left + width]` back inside
 * `[margin, viewportWidth - margin]`; 0 when it already fits. A tooltip wider than the room
 * is aligned to the left margin.
 */
export function viewportNudge(
  left: number,
  width: number,
  viewportWidth: number,
  margin = 8,
): number {
  const min = margin
  const max = viewportWidth - margin
  if (left < min || width > max - min) return min - left
  if (left + width > max) return max - (left + width)
  return 0
}
