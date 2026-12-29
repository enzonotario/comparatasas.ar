import { describe, expect, it } from 'vitest'
import type { GuideTimelineStep } from '../app/lib/guide/timeline'
import { spliceStep, spliceWords } from './guide-splice'

const rate = 8000
const room = 0.0005

/** Room tone with tone bursts at the given [start, end] seconds. */
function audio(length: number, bursts: [number, number][], amplitude = 0.3): Float32Array {
  return Float32Array.from({ length: length * rate }, (_, i) => {
    const t = i / rate
    return bursts.some(([a, b]) => t >= a && t < b) ? Math.sin(i / 7) * amplitude : room
  })
}

function step(id: string, spans: [number, number][]): GuideTimelineStep {
  const words = spans.map(([start, end], i) => ({ word: `${id}${i}`, start, end }))
  return {
    id,
    text: words.map((w) => w.word).join(' '),
    start: spans[0]![0],
    end: spans.at(-1)![1],
    words,
  }
}

const peak = (samples: Float32Array, a: number, b: number) =>
  Math.max(...samples.subarray(Math.round(a * rate), Math.round(b * rate)).map(Math.abs))

describe('guide splice', () => {
  const spans: [number, number][] = [
    [0.2, 0.8],
    [1.4, 1.9],
    [2.4, 2.9],
    [3.5, 3.9],
  ]
  const base = audio(4, spans)
  const steps = [step('a', [spans[0]!]), step('b', [spans[1]!, spans[2]!]), step('c', [spans[3]!])]

  it('replaces a whole step and shifts the later ones', () => {
    const takeSpans: [number, number][] = [
      [0.1, 0.4],
      [0.6, 0.9],
    ]
    const result = spliceStep(base, steps, 1, audio(1, takeSpans, 0.2), step('b', takeSpans), rate)
    expect(result.gain).toBeCloseTo(1.5, 1)
    expect(result.samples.length / rate).toBeCloseTo(3.3, 1)
    expect(result.steps[0]).toBe(steps[0])
    expect(result.steps[1]!.start).toBeCloseTo(1.4, 1)
    expect(result.steps[2]!.start).toBeCloseTo(2.8, 1)
    expect(peak(result.samples, 1.0, 1.3)).toBeCloseTo(room, 5)
    expect(peak(result.samples, 1.5, 1.6)).toBeCloseTo(0.3, 1)
    expect(peak(result.samples, 2.9, 3.0)).toBeCloseTo(0.3, 2)
  })

  it('replaces words inside a step and keeps the following pause', () => {
    const takeSpans: [number, number][] = [[0.05, 0.35]]
    const take = step('b', takeSpans)
    const result = spliceWords(base, steps, 1, 0, audio(0.5, takeSpans), take.words, rate)
    const words = result.steps[1]!.words
    expect(words.map((w) => w.word)).toEqual(['b0', 'b1'])
    expect(words[0]!.start).toBeCloseTo(1.4, 1)
    expect(words[1]!.start - words[0]!.end).toBeCloseTo(0.5, 1)
    expect(result.steps[1]!.end).toBe(words[1]!.end)
    expect(result.steps[2]!.start).toBeCloseTo(3.3, 1)
    expect(peak(result.samples, 1.8, 2.1)).toBeCloseTo(room, 5)
  })

  it('rejects mismatched takes and caps loud peaks', () => {
    expect(() => spliceStep(base, steps, 1, base, step('b', [[0.1, 0.2]]), rate)).toThrow(
      /number of words/,
    )
    const take = step('a', [[0.1, 0.5]])
    const result = spliceStep(
      audio(1, [[0.2, 0.6]], 0.8),
      [step('a', [[0.2, 0.6]])],
      0,
      audio(0.6, [[0.1, 0.5]], 1),
      take,
      rate,
    )
    expect(peak(result.samples, 0, 0.5)).toBeLessThan(10 ** (-1 / 20))
  })
})
