import type { Guide } from './types'

/** Times are in seconds from the start of the page audio. */
export interface GuideWord {
  word: string
  start: number
  end: number
}

export interface GuideTimelineStep {
  id: string
  text: string
  start: number
  end: number
  words: GuideWord[]
}

export interface GuideMouthCurve {
  /** Samples per second. */
  fps: number
  /** Mouth opening per sample, 0 (closed) to 100 (fully open). */
  values: number[]
}

export interface GuideTimeline {
  route: string
  /** Content-hashed URL of the page audio, a static file under `public/guide/audio/v2`. */
  audio: string
  /** Hash of the inputs (text and voice). Unchanged input skips regeneration. */
  sourceHash: string
  voice: { id: string; name: string; model: string }
  /** Sentences spliced in from separately approved takes. */
  splices?: { step: string; text: string; clip: string }[]
  duration: number
  steps: GuideTimelineStep[]
  mouth: GuideMouthCurve
}

/**
 * Index of the step playing at `time`. Gaps between steps belong to the
 * previous step, so the subtitle stays put across pauses.
 */
export function stepIndexAt(steps: ReadonlyArray<{ start: number }>, time: number): number {
  if (!steps.length) return -1
  let index = 0
  for (let i = 1; i < steps.length; i++) {
    if (steps[i]!.start > time) break
    index = i
  }
  return index
}

/** Mouth opening in [0, 1] at `time`, linearly interpolated between samples. */
export function mouthOpenAt(curve: GuideMouthCurve | undefined, time: number): number {
  if (!curve || !curve.values.length || !(curve.fps > 0) || !(time >= 0)) return 0
  const position = time * curve.fps
  const i = Math.floor(position)
  if (i >= curve.values.length) return 0
  const a = curve.values[i]!
  const b = curve.values[i + 1] ?? 0
  const value = a + (b - a) * (position - i)
  return Math.min(1, Math.max(0, value / 100))
}

/** Returns a list of mismatches between a guide and its recorded timeline. */
export function timelineMismatches(guide: Guide, timeline: GuideTimeline): string[] {
  const problems: string[] = []
  if (guide.route !== timeline.route) problems.push(`route ${guide.route} != ${timeline.route}`)
  if (guide.steps.length !== timeline.steps.length) {
    problems.push(`step count ${guide.steps.length} != ${timeline.steps.length}`)
  }
  let previousEnd = 0
  guide.steps.forEach((step, i) => {
    const recorded = timeline.steps[i]
    if (!recorded) return
    if (recorded.id !== step.id) problems.push(`step ${i}: id ${step.id} != ${recorded.id}`)
    if (recorded.text !== step.text) problems.push(`step ${step.id}: text changed`)
    if (!(recorded.start >= previousEnd && recorded.end > recorded.start)) {
      problems.push(`step ${step.id}: bad timing ${recorded.start}-${recorded.end}`)
    }
    if (recorded.end > timeline.duration + 0.05) problems.push(`step ${step.id}: past audio end`)
    const spoken = recorded.words.map((word) => word.word).join(' ')
    if (spoken !== step.text.split(/\s+/).join(' ')) {
      problems.push(`step ${step.id}: word timings do not match the text`)
    }
    previousEnd = recorded.end
  })
  return problems
}

const ESTIMATED_SECONDS_PER_WORD = 0.38

/** Fallback timeline used only if the recorded one cannot be loaded. */
export function estimateTimeline(guide: Guide): Pick<GuideTimeline, 'duration' | 'steps'> {
  let cursor = 0
  const steps = guide.steps.map((step) => {
    const words = step.text.split(/\s+/).map((word) => {
      const start = cursor
      cursor += ESTIMATED_SECONDS_PER_WORD
      return { word, start, end: cursor }
    })
    const result = { id: step.id, text: step.text, start: words[0]!.start, end: cursor, words }
    cursor += 0.4
    return result
  })
  return { duration: cursor, steps }
}
