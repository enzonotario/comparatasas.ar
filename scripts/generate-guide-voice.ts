/**
 * Records the page guide voice with ElevenLabs: one mp3 and one timeline per page.
 *
 *   node --env-file=<env> --import tsx scripts/generate-guide-voice.ts --route /plazos-fijos
 *   pnpm generate-guide-voice --route /plazos-fijos
 *   pnpm generate-guide-voice --route /plazos-fijos --step tna   # re-record and splice one step
 *
 * Pages whose text and voice are unchanged are skipped. Voice settings come
 * from the guide data.
 *
 * Some recordings contain spliced takes, listed under `splices` in their
 * timelines: /plazos-fijos (step `tna`), /plazos-fijos/uva-pago-periodico
 * (step `table`) and /fondos (step `returns`). They count as current and are
 * kept unless the text or voice changes or `--step` re-records that step.
 * `--force` refuses to overwrite them without `--overwrite-splices`.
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
import { guideId, resolveGuideRoute, type Guide } from '../app/lib/guide/types'
import { spliceStep } from './guide-splice'
import {
  buildMouthCurve,
  buildSpeech,
  buildSteps,
  contentHash,
  guideVoice,
  isCurrentTimeline,
  sourceHash,
  type CharacterAlignment,
  type VoiceSettings,
} from './guide-voice'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const { values: staging } = parseArgs({
  options: { staging: { type: 'string' } },
  strict: false,
})
// `--staging <dir>` records `<dir>/guides/*.ts` into `<dir>/voice` and `<dir>/audio`.
const stagingDir = staging.staging ? resolve(String(staging.staging)) : undefined
const guidesDir = stagingDir ? join(stagingDir, 'guides') : join(root, 'app/lib/guides')
const timelineDir = stagingDir ? join(stagingDir, 'voice') : join(root, 'app/lib/guide/voice')
const audioDir = stagingDir ? join(stagingDir, 'audio') : join(root, 'public/guide/audio/v2')
const API = 'https://api.elevenlabs.io/v1'
const SAMPLE_RATE = 16000
const SPLICE_RATE = 44100

const { values: args } = parseArgs({
  options: {
    route: { type: 'string' },
    voice: { type: 'string' },
    step: { type: 'string' },
    staging: { type: 'string' },
    budget: { type: 'string', default: '6000' },
    force: { type: 'boolean', default: false },
    'overwrite-splices': { type: 'boolean', default: false },
    'dry-run': { type: 'boolean', default: false },
  },
})

const budget = Number(args.budget)
if (!/^\d+$/.test(args.budget.trim()) || !Number.isSafeInteger(budget)) {
  throw new Error(`--budget must be a whole number of characters, got "${args.budget}"`)
}

async function loadGuides(): Promise<Guide[]> {
  const files = readdirSync(guidesDir).filter((file) => file.endsWith('.ts'))
  const modules = await Promise.all(
    files.map((file) => import(pathToFileURL(join(guidesDir, file)).href)),
  )
  return modules.map((mod) => mod.default as Guide)
}

const timelinePath = (guide: Guide) => join(timelineDir, `${guideId(guide.route)}.json`)
const audioPath = (guide: Guide) => {
  const audio = readTimeline(guide)?.audio
  return audio ? join(audioDir, audio.slice(audio.lastIndexOf('/') + 1)) : ''
}

function readTimeline(guide: Guide): GuideTimeline | undefined {
  const path = timelinePath(guide)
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

const voiceFor = (guide: Guide) => guideVoice(guide, args.voice ?? process.env.GUIDE_VOICE_ID)

async function synthesize(voice: VoiceSettings, text: string) {
  const result = await elevenLabs<{ audio_base64: string; alignment: CharacterAlignment }>(
    `/text-to-speech/${encodeURIComponent(voice.id)}/with-timestamps?output_format=mp3_44100_128`,
    {
      method: 'POST',
      body: JSON.stringify({
        text,
        model_id: voice.model,
        voice_settings: voice.settings,
      }),
    },
  )
  if (!result.alignment?.characters?.length) {
    throw new Error('ElevenLabs returned no character alignment')
  }
  return { audio: Buffer.from(result.audio_base64, 'base64'), alignment: result.alignment }
}

function decodeAudio(audio: Buffer, rate = SAMPLE_RATE): Float32Array {
  const dir = mkdtempSync(join(tmpdir(), 'guide-voice-'))
  try {
    const path = join(dir, 'voice.mp3')
    writeFileSync(path, audio)
    const pcm = execFileSync(
      'ffmpeg',
      ['-v', 'error', '-i', path, '-ac', '1', '-ar', String(rate), '-f', 'f32le', 'pipe:1'],
      { maxBuffer: 256 * 1024 * 1024 },
    )
    return new Float32Array(pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + pcm.byteLength))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function encodeMp3(samples: Float32Array, rate: number): Buffer {
  const dir = mkdtempSync(join(tmpdir(), 'guide-voice-'))
  try {
    const path = join(dir, 'voice.mp3')
    execFileSync(
      'ffmpeg',
      [
        '-v',
        'error',
        '-f',
        'f32le',
        '-ar',
        String(rate),
        '-ac',
        '1',
        '-i',
        'pipe:0',
        '-c:a',
        'libmp3lame',
        // VBR keeps the loudness of the decoded audio; 128k CBR lowers it.
        '-q:a',
        '2',
        path,
      ],
      { input: Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength) },
    )
    return readFileSync(path)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

const durationOf = (samples: Float32Array, rate = SAMPLE_RATE) =>
  Math.round((samples.length / rate) * 1000) / 1000

function save(
  guide: Guide,
  voice: VoiceSettings,
  audio: Buffer,
  steps: GuideTimeline['steps'],
  splices?: GuideTimeline['splices'],
): GuideTimeline {
  const id = guideId(guide.route)
  const samples = decodeAudio(audio)
  const timeline: GuideTimeline = {
    route: guide.route,
    audio: `/guide/audio/v2/${id}.${contentHash(audio)}.mp3`,
    sourceHash: sourceHash(guide, voice),
    voice: { id: voice.id, name: voice.name, model: voice.model },
    ...(splices?.length ? { splices } : {}),
    duration: durationOf(samples),
    steps,
    mouth: buildMouthCurve(samples, SAMPLE_RATE),
  }
  const problems = timelineMismatches(guide, timeline)
  if (problems.length) {
    throw new Error(`Invalid timeline for ${guide.route}: ${problems.join('; ')}`)
  }
  mkdirSync(audioDir, { recursive: true })
  mkdirSync(timelineDir, { recursive: true })
  const file = timeline.audio.slice(timeline.audio.lastIndexOf('/') + 1)
  writeFileSync(join(audioDir, file), audio)
  for (const old of readdirSync(audioDir)) {
    if (old !== file && old.startsWith(`${id}.`)) rmSync(join(audioDir, old))
  }
  writeFileSync(timelinePath(guide), `${JSON.stringify(timeline)}\n`)
  console.log(`recorded ${guide.route}: ${timeline.duration.toFixed(1)} s -> ${timeline.audio}`)
  return timeline
}

function checkBudget(characters: number) {
  if (characters > budget) {
    throw new Error(`Needs ${characters} characters, over the --budget of ${budget}`)
  }
}

async function generate(guide: Guide) {
  const voice = voiceFor(guide)
  voice.name = (await elevenLabs<{ name: string }>(`/voices/${encodeURIComponent(voice.id)}`)).name
  const { audio, alignment } = await synthesize(voice, buildSpeech(guide))
  save(guide, voice, audio, buildSteps(guide, alignment, durationOf(decodeAudio(audio))))
}

async function regenerateStep(guide: Guide, stepId: string) {
  const index = guide.steps.findIndex((step) => step.id === stepId)
  if (index < 0) throw new Error(`No step ${stepId} in ${guide.route}`)
  const existing = readTimeline(guide)
  const voice = voiceFor(guide)
  if (!isCurrentTimeline(guide, voice, existing) || !existsSync(audioPath(guide))) {
    throw new Error('Record the full page first: text or voice changed')
  }
  voice.name = existing.voice.name
  const single = { ...guide, steps: [guide.steps[index]!] }
  const text = buildSpeech(single)
  console.log(`1 step to record, ${text.length} characters`)
  checkBudget(text.length)
  if (args['dry-run']) return

  const take = await synthesize(voice, text)
  const takeSamples = decodeAudio(take.audio, SPLICE_RATE)
  const [takeStep] = buildSteps(single, take.alignment, durationOf(takeSamples, SPLICE_RATE))
  const result = spliceStep(
    decodeAudio(readFileSync(audioPath(guide)), SPLICE_RATE),
    existing.steps,
    index,
    takeSamples,
    takeStep!,
    SPLICE_RATE,
  )
  console.log(`spliced ${stepId} with gain ${result.gain.toFixed(2)}`)
  let samples = result.samples
  let audio = encodeMp3(samples, SPLICE_RATE)
  // Encoding can push peaks up; keep the result below -1 dBFS.
  const ceiling = 10 ** (-1 / 20)
  for (let attempt = 0; attempt < 3; attempt++) {
    const peak = decodeAudio(audio, SPLICE_RATE).reduce((max, v) => Math.max(max, Math.abs(v)), 0)
    if (peak <= ceiling) break
    const scale = (ceiling * 0.97) / peak
    samples = samples.map((v) => v * scale)
    audio = encodeMp3(samples, SPLICE_RATE)
  }
  const splices = existing.splices?.filter((splice) => splice.step !== stepId)
  save(guide, voice, audio, result.steps, splices)
}

const allGuides = await loadGuides()
const route = args.route ? resolveGuideRoute(args.route) : undefined
const guides = route ? allGuides.filter((guide) => guide.route === route) : allGuides
if (!guides.length) throw new Error(`No guide found${route ? ` for ${route}` : ''}`)

if (args.step) {
  if (!route) throw new Error('--step requires --route')
  await regenerateStep(guides[0]!, args.step)
} else {
  const pending = guides.filter((guide) => {
    const existing = readTimeline(guide)
    const unchanged =
      isCurrentTimeline(guide, voiceFor(guide), existing) && existsSync(audioPath(guide))
    if (unchanged && !args.force) {
      const spliced = existing.splices?.map((splice) => splice.step).join(', ')
      console.log(
        `skip ${guide.route}: text and voice unchanged${spliced ? ` (spliced: ${spliced})` : ''}`,
      )
      return false
    }
    if (args.force && existing?.splices?.length && !args['overwrite-splices']) {
      throw new Error(
        `${guide.route} has spliced takes; pass --overwrite-splices to replace them with --force`,
      )
    }
    return true
  })

  const characters = pending.reduce((total, guide) => total + buildSpeech(guide).length, 0)
  console.log(`${pending.length} page(s) to record, ${characters} characters`)
  checkBudget(characters)

  if (!args['dry-run']) {
    for (const guide of pending) await generate(guide)
  }
}
