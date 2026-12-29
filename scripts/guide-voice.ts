import { createHash } from 'node:crypto'
import type { Guide } from '../app/lib/guide/types'
import type { GuideMouthCurve, GuideTimelineStep, GuideWord } from '../app/lib/guide/timeline'

export interface VoiceSettings {
  id: string
  name: string
  model: string
  settings: Record<string, number | boolean>
}

export interface CharacterAlignment {
  characters: string[]
  character_start_times_seconds: number[]
  character_end_times_seconds: number[]
}

const round = (value: number) => Math.round(value * 1000) / 1000

export function contentHash(data: string | Buffer, length = 12): string {
  return createHash('sha256').update(data).digest('hex').slice(0, length)
}

/** Join the steps into one request, with a short pause between them. */
export function buildSpeech(guide: Guide): string {
  return guide.steps.map((step) => step.text).join('\n\n<break time="0.7s" />\n\n')
}

export function sourceHash(guide: Guide, voice: VoiceSettings): string {
  return contentHash(
    JSON.stringify({
      route: guide.route,
      steps: guide.steps.map((step) => [step.id, step.text]),
      speech: buildSpeech(guide),
      voice: [voice.id, voice.model, voice.settings],
    }),
    16,
  )
}

/**
 * Slice the character alignment of the whole request into per-step word
 * timings. Each step is located on its own, so rewritten separators are fine.
 */
export function buildSteps(
  guide: Guide,
  alignment: CharacterAlignment,
  duration: number,
): GuideTimelineStep[] {
  const aligned = alignment.characters.join('')
  // Map UTF-16 offsets in `aligned` to alignment entries.
  const entryAt: number[] = []
  alignment.characters.forEach((ch, i) => {
    for (let k = 0; k < ch.length; k++) entryAt.push(i)
  })
  let cursor = 0
  return guide.steps.map((step) => {
    const offset = aligned.indexOf(step.text, cursor)
    if (offset < 0) throw new Error(`ElevenLabs alignment does not contain step ${step.id}`)
    cursor = offset + step.text.length
    const words: GuideWord[] = Array.from(step.text.matchAll(/\S+/g), (match) => {
      const first = entryAt[offset + match.index]!
      const last = entryAt[offset + match.index + match[0].length - 1]!
      return {
        word: match[0],
        start: round(alignment.character_start_times_seconds[first]!),
        end: round(Math.min(alignment.character_end_times_seconds[last]!, duration)),
      }
    })
    return { id: step.id, text: step.text, start: words[0]!.start, end: words.at(-1)!.end, words }
  })
}

/** Mouth-opening curve from the RMS loudness of mono PCM samples in [-1, 1]. */
export function buildMouthCurve(
  samples: ArrayLike<number>,
  sampleRate: number,
  fps = 30,
): GuideMouthCurve {
  const window = Math.round(sampleRate / fps)
  const levels: number[] = []
  for (let offset = 0; offset < samples.length; offset += window) {
    const end = Math.min(samples.length, offset + window)
    let sum = 0
    for (let i = offset; i < end; i++) sum += samples[i]! * samples[i]!
    levels.push(Math.sqrt(sum / (end - offset)))
  }
  const sorted = [...levels].sort((a, b) => a - b)
  // Normalize against a high percentile so a single click does not flatten speech.
  const reference = sorted[Math.floor(sorted.length * 0.95)] || 0
  if (reference <= 0) return { fps, values: levels.map(() => 0) }
  const gate = reference * 0.08

  let smoothed = 0
  const values = levels.map((level) => {
    const target = Math.min(1, Math.max(0, (level - gate) / (reference - gate)))
    // Fast attack, slower release.
    smoothed += (target - smoothed) * (target > smoothed ? 0.7 : 0.4)
    return Math.round(smoothed * 100)
  })
  return { fps, values }
}
