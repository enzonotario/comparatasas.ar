<script setup lang="ts">
import type { SparkPoint } from '~/lib/open-data-kpi-trends'

/**
 * Tiny trend line with a subtle area fill: no axes, scales to its container. Each point has
 * an invisible hover band with a native tooltip (`<title>`).
 */
const props = defineProps<{
  points: readonly SparkPoint[]
  /** Stroke and fill color (works on light and dark backgrounds). */
  color: string
  /** Accessible name, e.g. "Sesiones por día". */
  label: string
  /** Tooltip text of a point. */
  describe: (point: SparkPoint) => string
}>()

const WIDTH = 100
const HEIGHT = 28
const PAD = 2

const geometry = computed(() => {
  const points = props.points
  if (points.length < 2) return null
  const values = points.map((point) => point.value)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const step = WIDTH / (points.length - 1)
  const coords = points.map((point, index) => ({
    point,
    x: index * step,
    y: PAD + (HEIGHT - 2 * PAD) * (1 - (point.value - min) / span),
  }))
  const line = coords.map(({ x, y }, index) => `${index ? 'L' : 'M'}${x},${y}`).join(' ')
  return {
    line,
    area: `${line} L${WIDTH},${HEIGHT} L0,${HEIGHT} Z`,
    bands: coords.map(({ point, x }) => ({
      point,
      x: Math.max(0, x - step / 2),
      width: step,
    })),
  }
})
</script>

<template>
  <svg
    v-if="geometry"
    :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
    preserveAspectRatio="none"
    class="block h-7 w-full overflow-visible"
    role="img"
    :aria-label="label"
  >
    <path :d="geometry.area" :fill="color" fill-opacity="0.12" />
    <path
      :d="geometry.line"
      fill="none"
      :stroke="color"
      stroke-width="1.5"
      stroke-linejoin="round"
      stroke-linecap="round"
      vector-effect="non-scaling-stroke"
    />
    <rect
      v-for="band in geometry.bands"
      :key="band.point.key"
      :x="band.x"
      y="0"
      :width="band.width"
      :height="HEIGHT"
      fill="transparent"
    >
      <title>{{ describe(band.point) }}</title>
    </rect>
  </svg>
</template>
