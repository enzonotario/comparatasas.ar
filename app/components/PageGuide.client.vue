<script setup lang="ts">
import type { GuideTimeline } from '~/lib/guide/timeline'
import { isGuideShownFor, type Guide } from '~/lib/guide/types'

const route = useRoute()
const PageGuideWidget = defineAsyncComponent(() => import('./PageGuideWidget.vue'))

interface LoadedGuide {
  guide: Guide
  timeline?: GuideTimeline
}

const loaded = shallowRef<LoadedGuide>()
let request = 0

async function load(path: string) {
  const current = ++request
  loaded.value = undefined
  try {
    const { findGuideRoute, loadGuide, loadGuideTimeline } = await import('~/lib/guide/registry')
    const target = findGuideRoute(path)
    if (!target || current !== request) return
    const [guide, timeline] = await Promise.all([
      loadGuide(target),
      loadGuideTimeline(target).catch(() => undefined),
    ])
    if (guide && current === request) loaded.value = { guide, timeline }
  } catch {
    // The page works without its guide.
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
  />
</template>
