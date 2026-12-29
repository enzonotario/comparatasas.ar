/**
 * Records the page guide voice with ElevenLabs: one mp3 and one timeline per page.
 *
 *   node --env-file=<env> --import tsx scripts/generate-guide-voice.ts --route /plazos-fijos --voice <id>
 *   pnpm generate-guide-voice --route /plazos-fijos --voice <id>
 *
 * Pages whose text and voice are unchanged are skipped.
 */
import { execFileSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { timelineMismatches, type GuideTimeline } from '../app/lib/guide/timeline'
import { guideId, normalizeGuideRoute, type Guide } from '../app/lib/guide/types'
import {
  buildMouthCurve,
  buildSpeech,
  buildSteps,
  contentHash,
  sourceHash,
  type CharacterAlignment,
  type VoiceSettings,
} from './guide-voice'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const guidesDir = join(root, 'app/lib/guides')
const timelineDir = join(root, 'app/lib/guide/voice')
const manifestPath = join(timelineDir, 'manifest.json')
const audioDir = join(root, 'server/assets/guide')
const API = 'https://api.elevenlabs.io/v1'
const SAMPLE_RATE = 16000
// Agustín - Relaxed, Warm and Approachable (Argentine Spanish).
const DEFAULT_VOICE_ID = 'ByVRQtaK1WDOvTmP1PKO'

const { values: args } = parseArgs({
  options: {
    route: { type: 'string' },
    voice: { type: 'string' },
    model: { type: 'string', default: 'eleven_multilingual_v2' },
    speed: { type: 'string', default: '1.06' },
    budget: { type: 'string', default: '6000' },
    force: { type: 'boolean', default: false },
    'dry-run': { type: 'boolean', default: false },
  },
})

async function loadGuides(): Promise<Guide[]> {
  const files = readdirSync(guidesDir).filter((file) => file.endsWith('.ts'))
  const modules = await Promise.all(
    files.map((file) => import(pathToFileURL(join(guidesDir, file)).href)),
  )
  return modules.map((mod) => mod.default as Guide)
}

function readTimeline(path: string): GuideTimeline | undefined {
  return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as GuideTimeline) : undefined
}

async function elevenLabs<T>(path: string, init: RequestInit = {}): Promise<T> {
  const apiKey = process.env.ELEVENLABS_API_KEY
  if (!apiKey) throw new Error('ELEVENLABS_API_KEY is not set')
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      'xi-api-key': apiKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(120_000),
  })
  if (!response.ok) {
    throw new Error(`ElevenLabs ${path} failed with ${response.status}: ${await response.text()}`)
  }
  return (await response.json()) as T
}

function voiceSettings(id: string, name: string): VoiceSettings {
  return {
    id,
    name,
    model: args.model,
    settings: {
      stability: 0.4,
      similarity_boost: 0.75,
      style: 0.3,
      use_speaker_boost: true,
      speed: Number(args.speed),
    },
  }
}

async function resolveVoice(id: string): Promise<VoiceSettings> {
  const voice = await elevenLabs<{ name: string }>(`/voices/${encodeURIComponent(id)}`)
  return voiceSettings(id, voice.name)
}

function decodeAudio(audio: Buffer): Float32Array {
  const dir = mkdtempSync(join(tmpdir(), 'guide-voice-'))
  try {
    const path = join(dir, 'voice.mp3')
    writeFileSync(path, audio)
    return decodeFile(path)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function decodeFile(path: string): Float32Array {
  const pcm = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-i', path, '-ac', '1', '-ar', String(SAMPLE_RATE), '-f', 'f32le', 'pipe:1'],
    { maxBuffer: 256 * 1024 * 1024 },
  )
  return new Float32Array(pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + pcm.byteLength))
}

async function generate(guide: Guide, voice: VoiceSettings): Promise<GuideTimeline> {
  const id = guideId(guide.route)
  const result = await elevenLabs<{ audio_base64: string; alignment: CharacterAlignment }>(
    `/text-to-speech/${encodeURIComponent(voice.id)}/with-timestamps?output_format=mp3_44100_128`,
    {
      method: 'POST',
      body: JSON.stringify({
        text: buildSpeech(guide),
        model_id: voice.model,
        voice_settings: voice.settings,
      }),
    },
  )
  if (!result.alignment?.characters?.length) {
    throw new Error('ElevenLabs returned no character alignment')
  }

  const audio = Buffer.from(result.audio_base64, 'base64')
  const samples = decodeAudio(audio)
  const duration = Math.round((samples.length / SAMPLE_RATE) * 1000) / 1000
  const timeline: GuideTimeline = {
    route: guide.route,
    audio: `/guide/audio/${id}.mp3?v=${contentHash(audio)}`,
    sourceHash: sourceHash(guide, voice),
    voice: { id: voice.id, name: voice.name, model: voice.model },
    duration,
    steps: buildSteps(guide, result.alignment, duration),
    mouth: buildMouthCurve(samples, SAMPLE_RATE),
  }
  const problems = timelineMismatches(guide, timeline)
  if (problems.length)
    throw new Error(`Invalid timeline for ${guide.route}: ${problems.join('; ')}`)

  mkdirSync(audioDir, { recursive: true })
  mkdirSync(timelineDir, { recursive: true })
  writeFileSync(join(audioDir, `${id}.mp3`), audio)
  writeFileSync(join(timelineDir, `${id}.json`), `${JSON.stringify(timeline)}\n`)
  return timeline
}

const allGuides = await loadGuides()
const route = args.route ? normalizeGuideRoute(args.route) : undefined
const guides = route ? allGuides.filter((guide) => guide.route === route) : allGuides
if (!guides.length) throw new Error(`No guide found${route ? ` for ${route}` : ''}`)

// Reuse the voice of an earlier recording unless one is passed explicitly.
const previousVoice = allGuides
  .map((guide) => readTimeline(join(timelineDir, `${guideId(guide.route)}.json`))?.voice.id)
  .find(Boolean)
const voiceId = args.voice ?? process.env.GUIDE_VOICE_ID ?? previousVoice ?? DEFAULT_VOICE_ID

const settings = voiceSettings(voiceId, voiceId)
const pending = guides.filter((guide) => {
  const id = guideId(guide.route)
  const existing = readTimeline(join(timelineDir, `${id}.json`))
  const unchanged =
    existing?.sourceHash === sourceHash(guide, settings) && existsSync(join(audioDir, `${id}.mp3`))
  if (unchanged && !args.force) {
    console.log(`skip ${guide.route}: text and voice unchanged`)
    return false
  }
  return true
})

const characters = pending.reduce((total, guide) => total + buildSpeech(guide).length, 0)
console.log(`${pending.length} page(s) to record, ${characters} characters`)
if (characters > Number(args.budget)) {
  throw new Error(`Needs ${characters} characters, over the --budget of ${args.budget}`)
}

if (!args['dry-run'] && pending.length) {
  const voice = await resolveVoice(voiceId)
  for (const guide of pending) {
    const timeline = await generate(guide, voice)
    console.log(`recorded ${guide.route}: ${timeline.duration.toFixed(1)} s -> ${timeline.audio}`)
  }
}

if (!args['dry-run']) {
  const manifest: Record<string, string> = {}
  for (const guide of [...allGuides].sort((a, b) => a.route.localeCompare(b.route))) {
    const timeline = readTimeline(join(timelineDir, `${guideId(guide.route)}.json`))
    if (timeline) manifest[guide.route] = timeline.audio
  }
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
}
