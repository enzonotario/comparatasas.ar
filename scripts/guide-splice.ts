import type { GuideTimelineStep, GuideWord } from '../app/lib/guide/timeline'

/** About -45 dBFS: below speech, above the room tone and breaths. */
const SPEECH = 0.0056
/** Leaves headroom so the encoded mp3 peaks below -1 dBFS. */
const PEAK = 10 ** (-1.5 / 20)

const round = (time: number) => Math.round(time * 1000) / 1000

function level(samples: Float32Array, start: number, size: number): number {
  const from = Math.max(0, start)
  const end = Math.min(samples.length, start + size)
  if (end <= from) return 0
  let sum = 0
  for (let i = from; i < end; i++) sum += samples[i]! * samples[i]!
  return Math.sqrt(sum / (end - from))
}

/** Mean level of the voiced frames in a range. */
function voicedLevel(samples: Float32Array, rate: number): number {
  const size = Math.round(rate * 0.03)
  let total = 0
  let count = 0
  for (let i = 0; i + size <= samples.length; i += size) {
    const value = level(samples, i, size)
    if (value > 0.02) {
      total += value
      count++
    }
  }
  return count ? total / count : 0
}

function peakOf(samples: Float32Array): number {
  let peak = 0
  for (const value of samples) peak = Math.max(peak, Math.abs(value))
  return peak
}

/** First audible sample in [from, to), or undefined when the range is silent. */
function onset(samples: Float32Array, from: number, to: number, size: number) {
  for (let i = from; i < to; i += size) if (level(samples, i, size) > SPEECH) return i
  return undefined
}

/** Sample just after the last audible frame in [from, to). */
function offsetEnd(samples: Float32Array, from: number, to: number, size: number) {
  for (let i = to; i > from; i -= size) {
    if (level(samples, i - size, size) > SPEECH) return i
  }
  return undefined
}

function shiftWords(words: GuideWord[], delta: number, min = 0, max = Infinity): GuideWord[] {
  const at = (time: number) => round(Math.min(Math.max(min, time + delta), Math.max(min, max)))
  return words.map((word) => ({ ...word, start: at(word.start), end: at(word.end) }))
}

const withWords = (step: GuideTimelineStep, words: GuideWord[]): GuideTimelineStep => ({
  ...step,
  start: words[0]!.start,
  end: words.at(-1)!.end,
  words,
})

export interface SpliceResult {
  samples: Float32Array
  steps: GuideTimelineStep[]
  gain: number
  /** Seconds where the output leaves and rejoins the base audio. */
  points: [number, number]
}

/**
 * Replace a run of words inside one step with a new take, crossfading inside
 * the silences around it. The original pauses and room tone are kept, the
 * take is gain-matched to the words it replaces and later timings shift.
 */
export function spliceWords(
  base: Float32Array,
  steps: GuideTimelineStep[],
  index: number,
  first: number,
  take: Float32Array,
  takeWords: GuideWord[],
  rate: number,
): SpliceResult {
  const step = steps[index]
  const last = first + takeWords.length - 1
  if (!step || !takeWords.length || last >= step.words.length) {
    throw new Error('Splice range is outside the step')
  }
  const size = Math.round(rate * 0.005)
  const sample = (time: number) => Math.round(time * rate)
  const oldWords = step.words.slice(first, last + 1)
  const previous = step.words[first - 1] ?? steps[index - 1]?.words.at(-1)
  const next = step.words[last + 1] ?? steps[index + 1]?.words[0]

  // Midpoints of the surrounding pauses bound the search for speech.
  const floor = previous ? sample((previous.end + oldWords[0]!.start) / 2) : 0
  const ceiling = next ? sample((oldWords.at(-1)!.end + next.start) / 2) : base.length
  const oldStart = onset(base, floor, sample(oldWords[0]!.end), size) ?? sample(oldWords[0]!.start)
  const oldEnd =
    offsetEnd(base, sample(oldWords.at(-1)!.start), ceiling, size) ?? sample(oldWords.at(-1)!.end)
  const newStart = onset(take, 0, sample(takeWords[0]!.end), size) ?? sample(takeWords[0]!.start)
  const newEnd =
    offsetEnd(take, sample(takeWords.at(-1)!.start), take.length, size) ??
    sample(takeWords.at(-1)!.end)

  const target = voicedLevel(base.subarray(oldStart, oldEnd), rate)
  const source = voicedLevel(take.subarray(newStart, newEnd), rate)
  let gain = target > 0 && source > 0 ? Math.min(2, Math.max(0.5, target / source)) : 1
  const takePeak = peakOf(take)
  if (takePeak * gain > PEAK) gain = PEAK / takePeak

  const roll = Math.round(rate * 0.05)
  const lead = Math.min(roll, newStart, oldStart - floor)
  const tail = Math.min(roll, take.length - newEnd, Math.max(0, ceiling - oldEnd))
  const cutIn = oldStart - lead
  const cutOut = oldEnd + tail
  const takeIn = newStart - lead
  const takeOut = newEnd + tail

  const length = takeOut - takeIn
  const samples = new Float32Array(base.length + length - (cutOut - cutIn))
  samples.set(base.subarray(0, cutIn))
  samples.set(base.subarray(cutOut), cutIn + length)
  // Crossfade in the outer part of the roll so speech edges stay intact.
  const fadeIn = Math.floor(lead / 2)
  const fadeOut = Math.floor(tail / 2)
  for (let i = 0; i < length; i++) {
    const position = cutIn + i
    const voice = take[takeIn + i]! * gain
    const remaining = length - 1 - i
    if (i < fadeIn) {
      const mix = i / fadeIn
      samples[position] = base[position]! * (1 - mix) + voice * mix
    } else if (remaining < fadeOut) {
      const mix = remaining / fadeOut
      samples[position] = base[cutOut - 1 - remaining]! * (1 - mix) + voice * mix
    } else {
      samples[position] = voice
    }
  }
  const peak = peakOf(samples)
  if (peak > PEAK) for (let i = 0; i < samples.length; i++) samples[i]! *= PEAK / peak

  const offset = (cutIn - takeIn) / rate
  const delta = (length - (cutOut - cutIn)) / rate
  const limit = next ? next.start + delta : samples.length / rate
  const splicedWords = shiftWords(takeWords, offset, previous?.end ?? 0, limit)

  return {
    samples,
    gain,
    points: [cutIn / rate, (cutIn + length) / rate],
    steps: steps.map((current, i) => {
      if (i < index) return current
      if (i > index) return withWords(current, shiftWords(current.words, delta))
      return withWords(current, [
        ...step.words.slice(0, first),
        ...splicedWords,
        ...shiftWords(step.words.slice(last + 1), delta),
      ])
    }),
  }
}

/** Replace a whole step with a new take. */
export function spliceStep(
  base: Float32Array,
  steps: GuideTimelineStep[],
  index: number,
  take: Float32Array,
  takeStep: GuideTimelineStep,
  rate: number,
): SpliceResult {
  if (steps[index]?.words.length !== takeStep.words.length) {
    throw new Error('The new take has a different number of words')
  }
  return spliceWords(base, steps, index, 0, take, takeStep.words, rate)
}
