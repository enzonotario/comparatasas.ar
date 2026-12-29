/**
 * Outermost points of the mascot across every frame of every clip, in model
 * units (feet at the origin, facing +Z). Measured on `public/guide/carpincho.<hash>.glb`.
 */
export const MASCOT_EXTREMES: ReadonlyArray<readonly [number, number, number]> = [
  [-0.141, 1.007, -0.011],
  [-0.089, 0, 0.035],
  [0.467, 0.472, -0.022],
  [0.459, 0.413, 0.007],
  [-0.466, 0.473, -0.017],
  [-0.444, 0.385, 0.039],
  [-0.434, 0.376, 0.058],
  [-0.429, 0.4, 0.065],
  // Front edge of the contact shadow.
  [0, 0, 0.4],
]

export const MASCOT_FOV = 30
/** Downward camera tilt, in radians. */
const TILT = 0.06
/** Free space kept on each side, as a fraction of the half view. */
const MARGIN = 0.06

export interface MascotFraming {
  position: [number, number, number]
  target: [number, number, number]
}

/** Closest camera placement that keeps every clip inside the view. */
export function frameMascot(aspect: number): MascotFraming {
  const halfV = Math.tan((MASCOT_FOV * Math.PI) / 360) * (1 - MARGIN)
  const halfH = halfV * aspect
  const cos = Math.cos(TILT)
  const sin = Math.sin(TILT)

  let distance = 0
  let top = -Infinity
  let bottom = Infinity
  for (const [x, y, z] of MASCOT_EXTREMES) {
    const up = y * cos - z * sin
    const toward = y * sin + z * cos
    distance = Math.max(distance, Math.abs(x) / halfH + toward)
    top = Math.max(top, up + toward * halfV)
    bottom = Math.min(bottom, up - toward * halfV)
  }
  distance = Math.max(distance, (top - bottom) / (2 * halfV))
  const center = (top + bottom) / 2
  const targetY = center / cos
  // Distances above are relative to the origin plane; shift them to the target.
  distance -= targetY * sin
  return {
    position: [0, targetY + distance * sin, distance * cos],
    target: [0, targetY, 0],
  }
}
