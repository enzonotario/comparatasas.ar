<script setup lang="ts">
import { useAnalytics } from '~/composables/useAnalytics'
import type { GuidePageView } from '~/lib/guide/analytics'
import type { GuideTimeline } from '~/lib/guide/timeline'
import { isGuideShownFor, type Guide } from '~/lib/guide/types'

const route = useRoute()
const { trackGuide } = useAnalytics()
const PageGuideWidget = defineAsyncComponent(() => import('./PageGuideWidget.vue'))

interface LoadedGuide {
  guide: Guide
  timeline?: GuideTimeline
  pageView: GuidePageView
}

const loaded = shallowRef<LoadedGuide>()
let request = 0

async function load(path: string) {
  const current = ++request
  loaded.value = undefined
  let target: string | undefined
  try {
    const { findGuideRoute, loadGuide, loadGuideTimeline } = await import('~/lib/guide/registry')
    target = findGuideRoute(path)
    if (!target || current !== request) return
    const [guide, timeline] = await Promise.all([
      loadGuide(target),
      loadGuideTimeline(target).catch(() => undefined),
    ])
    if (guide && current === request)
      loaded.value = { guide, timeline, pageView: { viewed: false } }
  } catch {
    // The page works without its guide. Report the guide route once per page view.
    // Without the registry it is unknown whether this page has a guide.
    if (current !== request) return
    trackGuide({ action: 'fallback', route: target ?? 'unknown', fallback: 'load' })
  }
}

watch(() => route.path, load, { immediate: true })
onBeforeUnmount(() => request++)
</script>

<template>
  <!-- Keyed by path: navigating away tears down audio, highlights and 3D. -->
  <PageGuideWidget
    v-if="loaded && isGuideShownFor(loaded.guide, route.query)"
    :key="route.path"
    :guide="loaded.guide"
    :recorded="loaded.timeline"
    :page-view="loaded.pageView"
  />
</template>
