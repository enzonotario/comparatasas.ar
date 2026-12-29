import { createHash } from 'node:crypto'
import { DEFAULT_GUIDE_VOICE, type Guide } from '../app/lib/guide/types'
import type {
  GuideMouthCurve,
  GuideTimeline,
  GuideTimelineStep,
  GuideWord,
} from '../app/lib/guide/timeline'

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

interface SpokenWord {
  word: string
  start: number
  end: number
}

/** Text sent to the voice for one step, with each subtitle word's span inside it. */
function spokenStep(guide: Guide, text: string): { text: string; words: SpokenWord[] } {
  const pronunciations = guide.pronunciations ?? {}
  let spoken = ''
  const words: SpokenWord[] = []
  for (const part of text.split(/(\s+)/)) {
    if (!part || /^\s+$/.test(part)) {
      spoken += part
      continue
    }
    const [, before, core, after] = part.match(/^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/u)!
    const replacement = Object.hasOwn(pronunciations, core!) ? pronunciations[core!] : core
    const start = spoken.length
    spoken += `${before}${replacement}${after}`
    words.push({ word: part, start, end: spoken.length })
  }
  return { text: spoken, words }
}

/** Join the steps into one request, with a short pause between them. */
export function buildSpeech(guide: Guide): string {
  return guide.steps
    .map((step) => spokenStep(guide, step.text).text)
    .join('\n\n<break time="0.5s" />\n\n')
}

/** Voice configured in the guide data, optionally with another voice id. */
export function guideVoice(guide: Guide, id?: string): VoiceSettings {
  const config = guide.voice ?? DEFAULT_GUIDE_VOICE
  const voiceId = id || config.id
  return { id: voiceId, name: voiceId, model: config.model, settings: { ...config.settings } }
}

/** Whether a recorded timeline already matches the guide text and voice. */
export function isCurrentTimeline(
  guide: Guide,
  voice: VoiceSettings,
  timeline: GuideTimeline | undefined,
): timeline is GuideTimeline {
  return timeline?.sourceHash === sourceHash(guide, voice)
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
    const spoken = spokenStep(guide, step.text)
    const offset = aligned.indexOf(spoken.text, cursor)
    if (offset < 0) throw new Error(`ElevenLabs alignment does not contain step ${step.id}`)
    cursor = offset + spoken.text.length
    const words: GuideWord[] = spoken.words.map((word) => {
      const first = entryAt[offset + word.start]!
      const last = entryAt[offset + word.end - 1]!
      return {
        word: word.word,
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
  const frames = Math.ceil((samples.length * fps) / sampleRate)
  const levels: number[] = []
  for (let frame = 0; frame < frames; frame++) {
    // Derive boundaries from the frame index so rounding never drifts.
    const offset = Math.floor((frame * sampleRate) / fps)
    const end = Math.min(samples.length, Math.floor(((frame + 1) * sampleRate) / fps))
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
