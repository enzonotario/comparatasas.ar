/** Animation clip names defined by the mascot asset contract. */
export const GUIDE_ANIMATIONS = ['idle', 'wave', 'talk', 'point', 'think', 'celebrate'] as const

export type GuideAnimation = (typeof GUIDE_ANIMATIONS)[number]

export const GUIDE_MODEL_URL = '/guide/carpincho.glb'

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

export interface Guide {
  /** Route path the guide belongs to, e.g. `/plazos-fijos`. */
  route: string
  /** Invitation shown next to the collapsed launcher. */
  invitation?: string
  /** Spoken replacements for words, e.g. acronyms. Subtitles keep the written form. */
  pronunciations?: Record<string, string>
  steps: GuideStep[]
  next: GuideLink[]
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
