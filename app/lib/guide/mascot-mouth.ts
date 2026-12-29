const MOUTH_GATE = 0.06
const MOUTH_FULL = 0.86

/**
 * Amplifies the recorded mouth curve so speech reads at widget size. Values
 * below the gate stay closed and the result never leaves [0, 1].
 */
export function mouthResponse(open: number): number {
  if (!(open > MOUTH_GATE)) return 0
  const level = Math.min(1, (open - MOUTH_GATE) / (MOUTH_FULL - MOUTH_GATE))
  return Math.min(1, level ** 0.65)
}
