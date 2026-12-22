<script setup lang="ts">
import { onClickOutside } from '@vueuse/core'
import type { SparkPoint, SparkTooltip } from '~/lib/open-data-kpi-trends'
import {
  nearestPointIndex,
  pointerRatio,
  pointRatio,
  tooltipShiftPercent,
  viewportNudge,
} from '~/lib/sparkline-hover'

/**
 * Tiny trend line with a subtle area fill: no axes, scales to its container. Hovering (or
 * touching and dragging) shows a crosshair, a dot on the nearest point and a tooltip styled
 * like the `@tanstack/charts` tooltips of the other charts.
 */
const props = defineProps<{
  points: readonly SparkPoint[]
  /** Stroke and fill color (works on light and dark backgrounds). */
  color: string
  /** Accessible name, e.g. "Sesiones por día". */
  label: string
  /** Tooltip content of a point. */
  tooltip: (point: SparkPoint) => SparkTooltip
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
  const coords = points.map((point, index) => ({
    x: pointRatio(index, points.length) * WIDTH,
    y: PAD + (HEIGHT - 2 * PAD) * (1 - (point.value - min) / span),
  }))
  const line = coords.map(({ x, y }, index) => `${index ? 'L' : 'M'}${x},${y}`).join(' ')
  return {
    line,
    area: `${line} L${WIDTH},${HEIGHT} L0,${HEIGHT} Z`,
    coords,
  }
})

const root = ref<HTMLElement | null>(null)
const activeIndex = ref(-1)

const active = computed(() => {
  const point = props.points[activeIndex.value]
  const coord = geometry.value?.coords[activeIndex.value]
  if (!point || !coord) return null
  const ratio = coord.x / WIDTH
  return {
    content: props.tooltip(point),
    x: coord.x,
    left: `${ratio * 100}%`,
    top: `${(coord.y / HEIGHT) * 100}%`,
    shift: tooltipShiftPercent(ratio),
  }
})

// On narrow screens a tooltip wider than its card could leave the viewport: measure it once
// rendered and nudge it back inside.
const tooltipEl = ref<HTMLElement | null>(null)
const nudge = ref(0)

watch(
  () => active.value && `${active.value.left}|${active.value.content.value}`,
  async (key) => {
    nudge.value = 0
    if (!key) return
    await nextTick()
    const box = tooltipEl.value?.getBoundingClientRect()
    if (box) nudge.value = viewportNudge(box.left, box.width, document.documentElement.clientWidth)
  },
)

function track(event: PointerEvent) {
  const box = root.value?.getBoundingClientRect()
  if (!box) return
  activeIndex.value = nearestPointIndex(
    pointerRatio(event.clientX, box.left, box.width),
    props.points.length,
  )
}

function hide() {
  activeIndex.value = -1
}

/** Touch keeps the tooltip after lifting the finger, until a tap elsewhere. */
function leave(event: PointerEvent) {
  if (event.pointerType !== 'touch') hide()
}

onClickOutside(root, hide)
watch(() => props.points, hide)
</script>

<template>
  <div
    v-if="geometry"
    ref="root"
    class="relative touch-pan-y select-none"
    @pointerdown="track"
    @pointermove="track"
    @pointerleave="leave"
    @pointercancel="hide"
  >
    <svg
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
      <line
        v-if="active"
        :x1="active.x"
        :x2="active.x"
        y1="0"
        :y2="HEIGHT"
        stroke="currentColor"
        stroke-opacity="0.35"
        stroke-width="1"
        stroke-dasharray="2 2"
        vector-effect="non-scaling-stroke"
        class="text-muted"
      />
    </svg>

    <template v-if="active">
      <!-- HTML dot: an SVG circle would be stretched by preserveAspectRatio="none". -->
      <span
        class="pointer-events-none absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-default"
        :style="{ left: active.left, top: active.top, borderColor: color }"
        aria-hidden="true"
      />
      <div
        ref="tooltipEl"
        class="sparkline-tooltip"
        :style="{
          left: active.left,
          transform: `translateX(calc(${active.shift}% + ${nudge}px))`,
        }"
        role="status"
        aria-live="polite"
      >
        <div class="sparkline-tooltip__title">{{ active.content.title }}</div>
        <div class="sparkline-tooltip__row">
          <span class="sparkline-tooltip__swatch" :style="{ background: color }" />
          <span class="truncate">{{ active.content.label }}</span>
          <span class="sparkline-tooltip__value">{{ active.content.value }}</span>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
/* Same look (and CSS variables) as the `@tanstack/charts` tooltip of the other charts. */
.sparkline-tooltip {
  position: absolute;
  bottom: calc(100% + 0.375rem);
  z-index: 20;
  width: max-content;
  max-width: var(--ts-chart-tooltip-max-width, min(24rem, 80vw));
  padding: var(--ts-chart-tooltip-padding, 0.4rem 0.55rem);
  border: var(--ts-chart-tooltip-border, 1px solid color-mix(in srgb, CanvasText 18%, transparent));
  border-radius: var(--ts-chart-tooltip-border-radius, 0.45rem);
  background: var(--ts-chart-tooltip-background, Canvas);
  color: var(--ts-chart-tooltip-color, CanvasText);
  box-shadow: var(--ts-chart-tooltip-shadow, 0 6px 24px rgb(0 0 0 / 0.14));
  font: var(--ts-chart-tooltip-font, 500 0.75rem/1.3 system-ui, sans-serif);
  pointer-events: none;
  white-space: nowrap;
  width: max-content;
}

.sparkline-tooltip__title {
  font-weight: 650;
  margin-bottom: 0.3rem;
}

.sparkline-tooltip__row {
  display: grid;
  grid-template-columns: 0.55rem auto auto;
  align-items: center;
  column-gap: 0.4rem;
}

.sparkline-tooltip__swatch {
  display: block;
  width: 0.55rem;
  height: 0.55rem;
  border-radius: 0.15rem;
  box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.12);
}

.sparkline-tooltip__value {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
</style>
