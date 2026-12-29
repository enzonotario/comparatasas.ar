import { describe, expect, it } from 'vitest'
import type { GuideTimeline } from '../app/lib/guide/timeline'
import { DEFAULT_GUIDE_VOICE, defineGuide } from '../app/lib/guide/types'
import {
  buildMouthCurve,
  buildSpeech,
  buildSteps,
  guideVoice,
  isCurrentTimeline,
  sourceHash,
  type VoiceSettings,
} from './guide-voice'

const guide = defineGuide({
  route: '/demo',
  steps: [
    { id: 'a', anim: 'wave', text: '¡Hola! Soy yo.' },
    { id: 'b', anim: 'talk', text: 'Acá está.' },
  ],
  next: [],
})
const voice: VoiceSettings = { id: 'v1', name: 'V', model: 'm', settings: { speed: 1 } }

describe('guide voice', () => {
  it('changes the source hash with the copy or the voice', () => {
    expect(sourceHash(guide, voice)).toBe(sourceHash(guide, { ...voice, name: 'Other' }))
    expect(sourceHash(guide, { ...voice, id: 'v2' })).not.toBe(sourceHash(guide, voice))
    const edited = { ...guide, steps: [{ ...guide.steps[0]!, text: 'Hola' }, guide.steps[1]!] }
    expect(sourceHash(edited, voice)).not.toBe(sourceHash(guide, voice))
  })

  it('reads the voice from the guide data and detects stale recordings', () => {
    expect(guideVoice(guide).id).toBe(DEFAULT_GUIDE_VOICE.id)
    const custom = {
      ...guide,
      voice: {
        ...DEFAULT_GUIDE_VOICE,
        settings: { ...DEFAULT_GUIDE_VOICE.settings, style: 0.1 },
      },
    }
    const recorded = { sourceHash: sourceHash(custom, guideVoice(custom)) } as GuideTimeline
    expect(guideVoice(custom).settings.style).toBe(0.1)
    expect(isCurrentTimeline(custom, guideVoice(custom), recorded)).toBe(true)
    expect(isCurrentTimeline(guide, guideVoice(guide), recorded)).toBe(false)
    expect(isCurrentTimeline(custom, guideVoice(custom, 'other'), recorded)).toBe(false)
    expect(isCurrentTimeline(custom, guideVoice(custom), undefined)).toBe(false)
  })

  it('splits the character alignment into steps and words', () => {
    const characters = Array.from(buildSpeech(guide))
    const alignment = {
      characters,
      character_start_times_seconds: characters.map((_, i) => i / 10),
      character_end_times_seconds: characters.map((_, i) => (i + 1) / 10),
    }
    const [first, second] = buildSteps(guide, alignment, 100)
    expect(first!.words.map((word) => word.word)).toEqual(['¡Hola!', 'Soy', 'yo.'])
    expect(first!.start).toBe(0)
    expect(first!.end).toBeCloseTo(1.4)
    expect(second!.start).toBeCloseTo(buildSpeech(guide).indexOf('Acá') / 10)
    expect(second!.words).toHaveLength(2)
  })

  it('speaks replacements but keeps the subtitle word', () => {
    const acronym = defineGuide({
      route: '/acronym',
      pronunciations: { TNA: 'Té, Ene, A' },
      steps: [{ id: 'a', anim: 'talk', text: 'Es la TNA, anual.' }],
      next: [],
    })
    const speech = buildSpeech(acronym)
    expect(speech).toBe('Es la Té, Ene, A, anual.')
    const characters = Array.from(speech)
    const [step] = buildSteps(
      acronym,
      {
        characters,
        character_start_times_seconds: characters.map((_, i) => i / 10),
        character_end_times_seconds: characters.map((_, i) => (i + 1) / 10),
      },
      100,
    )
    expect(step!.words.map((word) => word.word)).toEqual(['Es', 'la', 'TNA,', 'anual.'])
    expect(step!.words[2]).toEqual({ word: 'TNA,', start: 0.6, end: 1.7 })
  })

  it('fails when the alignment lacks a step', () => {
    const empty = {
      characters: [],
      character_start_times_seconds: [],
      character_end_times_seconds: [],
    }
    expect(() => buildSteps(guide, empty, 1)).toThrow(/step a/)
  })

  it('opens the mouth with loud audio and closes it on silence', () => {
    const rate = 1000
    const samples = Float32Array.from({ length: 3000 }, (_, i) =>
      i >= 1000 && i < 2000 ? Math.sin(i / 5) * 0.5 : 0,
    )
    const curve = buildMouthCurve(samples, rate, 20)
    expect(curve.values).toHaveLength(60)
    expect(curve.values[5]).toBe(0)
    expect(curve.values[35]).toBeGreaterThan(80)
    expect(curve.values[59]).toBe(0)
  })
})
