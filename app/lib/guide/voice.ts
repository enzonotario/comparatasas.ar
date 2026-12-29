import manifest from './voice/manifest.json'
import type { GuideTimeline } from './timeline'
import { guideId, normalizeGuideRoute } from './types'

/** Versioned audio URL per route. Known up front so playback can start inside a click. */
const audioByRoute = manifest as Record<string, string>

const timelineLoaders = import.meta.glob<GuideTimeline>(
  ['./voice/*.json', '!./voice/manifest.json'],
  { import: 'default' },
)

export function getGuideAudioUrl(route: string): string | undefined {
  return audioByRoute[normalizeGuideRoute(route)]
}

export async function loadGuideTimeline(route: string): Promise<GuideTimeline | undefined> {
  const loader = timelineLoaders[`./voice/${guideId(route)}.json`]
  return loader ? await loader() : undefined
}
