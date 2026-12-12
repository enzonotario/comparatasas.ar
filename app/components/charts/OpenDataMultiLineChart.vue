<script setup lang="ts">
import { defineChart, lineY } from '@tanstack/charts'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { scaleOrdinal } from '@tanstack/charts/scales/ordinal'
import { tooltip } from '@tanstack/charts/tooltip'
import { Chart } from '@tanstack/charts/vue'
import { scaleUtc } from 'd3-scale'
import { useChartTheme } from '~/composables/useChartConfig'
import type { ProviderTrendSeries } from '~/lib/open-data-analytics'

const props = defineProps<{
  series: ProviderTrendSeries[]
  /** Provider → line color. */
  colors: Record<string, string>
  label: string
  heightClass?: string
}>()

const { textColor, gridLineColor } = useChartTheme()

const numberFormat = new Intl.NumberFormat('es-AR')
const tooltipDate = new Intl.DateTimeFormat('es-AR', { dateStyle: 'medium', timeZone: 'UTC' })
const axisDate = new Intl.DateTimeFormat('es-AR', {
  day: '2-digit',
  month: '2-digit',
  timeZone: 'UTC',
})

interface LineRow {
  series: string
  date: Date
  value: number
}

const definition = computed(() => {
  const series = props.series
  const order = series.map((item) => item.provider)
  const rows: LineRow[] = series.flatMap((item) =>
    item.points.map((point) => ({
      series: item.provider,
      date: new Date(`${point.date}T00:00:00Z`),
      value: point.value,
    })),
  )

  return defineChart(
    {
      marks: [
        lineY(rows, {
          x: 'date',
          y: 'value',
          z: 'series',
          color: 'series',
          strokeWidth: 2,
          key: (row) => `${row.series}:${row.date.getTime()}`,
        }),
      ],
      scales: {
        x: {
          scale: scaleUtc,
          grid: false,
          axis: {
            line: { stroke: gridLineColor.value },
            ticks: { format: (value: Date) => axisDate.format(value) },
            tickLabels: { thin: true },
          },
        },
        y: {
          scale: scaleLinear,
          nice: true,
          grid: { stroke: gridLineColor.value, strokeDasharray: '4 4' },
          axis: {
            line: false,
            ticks: { format: (value: number) => numberFormat.format(value) },
          },
        },
      },
      color: {
        scale: scaleOrdinal<string, string>()
          .domain(order)
          .range(order.map((provider) => props.colors[provider] ?? '#3b82f6')),
      },
      theme: {
        foreground: textColor.value,
        muted: textColor.value,
        grid: gridLineColor.value,
        background: 'transparent',
      },
    },
    {
      focus: 'group-x',
      maxFocusDistance: Number.POSITIVE_INFINITY,
      tooltip: {
        use: tooltip,
        content: (points) => {
          const date = points[0]?.xValue
          const byProvider = new Map(points.map((point) => [String(point.datum.series), point]))
          return {
            title: date instanceof Date ? tooltipDate.format(date) : '',
            // Every selected provider, in selection order, even when two lines overlap.
            rows: order.map((provider) => {
              const point = byProvider.get(provider)
              return {
                label: provider,
                value: point ? numberFormat.format(point.datum.value) : '—',
                color: props.colors[provider],
              }
            }),
          }
        },
      },
    },
  )
})
</script>

<template>
  <ClientOnly>
    <div :class="heightClass ?? 'h-80 w-full'">
      <Chart
        v-if="series.length"
        :definition="definition"
        :aria-label="label"
        class="h-full w-full"
        :style="{ height: '100%' }"
      />
      <div v-else class="flex h-full items-center justify-center text-sm text-muted">
        Elegí al menos un proveedor.
      </div>
    </div>
    <template #fallback>
      <div :class="heightClass ?? 'h-80 w-full'" class="rounded-lg bg-elevated/40" />
    </template>
  </ClientOnly>
</template>
