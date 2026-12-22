<script setup lang="ts">
import OpenDataSparkline from '~/components/open-data/OpenDataSparkline.vue'
import type { SparkPoint, SparkTooltip } from '~/lib/open-data-kpi-trends'

export interface OpenDataKpi {
  label: string
  value: string
  hint: string
  icon: string
  /** Accent of the sparkline. */
  color: string
  trend?: {
    points: readonly SparkPoint[]
    /** What the line shows, e.g. "Usuarios por día" (not always the KPI itself). */
    caption: string
    /** Hover tooltip of a point (date and formatted value). */
    tooltip: (point: SparkPoint) => SparkTooltip
  } | null
  /** Relative change vs the previous period (`0.12` = +12%); hidden when null. */
  delta?: number | null
  /** e.g. "vs 30 días anteriores". */
  deltaLabel?: string
}

const props = defineProps<{ kpi: OpenDataKpi }>()

const deltaFormat = new Intl.NumberFormat('es-AR', {
  style: 'percent',
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
})

const deltaClass = computed(() => {
  const delta = props.kpi.delta ?? 0
  if (Math.abs(delta) < 0.0005) return 'text-muted'
  return delta > 0 ? 'text-success' : 'text-error'
})
</script>

<template>
  <div class="flex min-w-0 flex-col rounded-xl border border-default bg-elevated/40 px-3 py-3">
    <div class="mb-1 flex items-center gap-1.5">
      <UIcon :name="kpi.icon" class="size-3.5 shrink-0 text-muted" />
      <p class="truncate text-[10px] uppercase tracking-wide text-muted">{{ kpi.label }}</p>
    </div>
    <p class="truncate text-lg font-semibold tabular-nums text-highlighted">{{ kpi.value }}</p>
    <p class="truncate text-xs text-muted">{{ kpi.hint }}</p>
    <p v-if="kpi.delta != null" class="text-xs leading-tight tabular-nums" :class="deltaClass">
      {{ deltaFormat.format(kpi.delta) }}
      <span class="text-muted">{{ kpi.deltaLabel }}</span>
    </p>
    <div v-if="kpi.trend && kpi.trend.points.length > 1" class="mt-auto pt-2">
      <OpenDataSparkline
        :points="kpi.trend.points"
        :color="kpi.color"
        :label="kpi.trend.caption"
        :tooltip="kpi.trend.tooltip"
      />
      <p class="mt-0.5 truncate text-[10px] text-dimmed">{{ kpi.trend.caption }}</p>
    </div>
  </div>
</template>
