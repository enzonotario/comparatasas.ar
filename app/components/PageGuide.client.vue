<script setup lang="ts">
import { findGuide } from '~/lib/guide/registry'

const route = useRoute()
const guide = computed(() => findGuide(route.path))
</script>

<template>
  <!-- Keyed by route: navigating away tears down audio, highlights and 3D. -->
  <PageGuideWidget v-if="guide" :key="guide.route" :guide="guide" />
</template>
