/** Animation clip names defined by the mascot asset contract. */
export const GUIDE_ANIMATIONS = ['idle', 'wave', 'talk', 'point', 'think', 'celebrate'] as const

export type GuideAnimation = (typeof GUIDE_ANIMATIONS)[number]

/**
 * The name carries the first 10 hex digits of the file's SHA-256, so the file
 * can be cached forever. Replacing the model means renaming it; a test checks this.
 */
export const GUIDE_MODEL_URL = '/guide/carpincho.a8803a9a68.glb'
export const GUIDE_MODEL_MAX_AGE = 60 * 60 * 24 * 365

export interface GuideStep {
  id: string
  /** Spoken line. Changing it requires a new voice run. */
  text: string
  anim: GuideAnimation
  /** Value of the `data-guide` attribute marking the element(s) to highlight. */
  highlight?: string
  /**
   * Key of a live note rendered on the page as
   * `<el data-guide-note="key" data-guide-value="...">`, shown under the subtitle.
   */
  liveNote?: string
}

export interface GuideLink {
  label: string
  to: string
}

export interface GuideVoice {
  id: string
  model: string
  settings: {
    stability: number
    similarity_boost: number
    style: number
    use_speaker_boost: boolean
    speed: number
  }
}

export interface Guide {
  /** Route path the guide belongs to, e.g. `/plazos-fijos`. */
  route: string
  /** Invitation shown next to the collapsed launcher. */
  invitation?: string
  /** `data-guide` target that must be rendered before the mascot loads in the background. */
  readyTarget?: string
  /** Voice used to record the guide. Defaults to `DEFAULT_GUIDE_VOICE`. */
  voice?: GuideVoice
  /** Spoken replacements for words, e.g. acronyms. Subtitles keep the written form. */
  pronunciations?: Record<string, string>
  steps: GuideStep[]
  next: GuideLink[]
}

/** Agustín - Relaxed, Warm and Approachable (Argentine Spanish). */
export const DEFAULT_GUIDE_VOICE: GuideVoice = {
  id: 'ByVRQtaK1WDOvTmP1PKO',
  model: 'eleven_multilingual_v2',
  settings: {
    stability: 0.4,
    similarity_boost: 0.75,
    style: 0.3,
    use_speaker_boost: true,
    speed: 1.06,
  },
}

export function defineGuide(guide: Guide): Guide {
  return guide
}

/** File-system friendly id derived from the route. */
export function guideId(route: string): string {
  return normalizeGuideRoute(route).replace(/^\/+/, '').replace(/\//g, '--') || 'home'
}

export function normalizeGuideRoute(route: string): string {
  const path = route.split(/[?#]/)[0] || '/'
  const trimmed = path.replace(/\/+$/, '')
  return trimmed || '/'
}

/** Routes that render another route's page. */
export const GUIDE_ROUTE_ALIASES: Readonly<Record<string, string>> = {
  '/': '/cuentas-billeteras',
}

export function resolveGuideRoute(path: string): string {
  const route = normalizeGuideRoute(path)
  return Object.hasOwn(GUIDE_ROUTE_ALIASES, route) ? GUIDE_ROUTE_ALIASES[route]! : route
}
