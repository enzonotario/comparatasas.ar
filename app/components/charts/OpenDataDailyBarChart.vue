<script setup lang="ts">
import { barY, colorLegend, defineChart, stack } from '@tanstack/charts'
import { scaleBand } from '@tanstack/charts/scales/band'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { tooltip } from '@tanstack/charts/tooltip'
import { Chart } from '@tanstack/charts/vue'
import { useChartTheme } from '~/composables/useChartConfig'
import { formatIsoDayMonth, type SeriesPoint } from '~/lib/open-data-analytics'

const props = defineProps<{
  points: SeriesPoint[]
  /** Stack order; also the color domain so each series keeps its color. */
  series: string[]
  colors: string[]
  ariaLabel: string
  heightClass?: string
}>()

const { textColor, gridLineColor } = useChartTheme()

const numberFormat = new Intl.NumberFormat('es-AR')
const dateFormat = new Intl.DateTimeFormat('es-AR', { dateStyle: 'medium', timeZone: 'UTC' })

function formatLongDate(iso: string) {
  const date = new Date(`${iso}T00:00:00Z`)
  return Number.isNaN(date.getTime()) ? iso : dateFormat.format(date)
}

const showLegend = computed(() => props.series.length > 1)

const definition = computed(() => {
  const data = props.points
  const totals = new Map<string, number>()
  for (const point of data) totals.set(point.date, (totals.get(point.date) ?? 0) + point.value)

  return defineChart(
    {
      marks: [
        barY(data, {
          x: 'date',
          y: 'value',
          color: 'series',
          key: (row) => `${row.date}|${row.series}`,
          layout: stack({ order: props.series }),
          maxThickness: 24,
          radius: { end: 3, stack: 'outer' },
        }),
      ],
      scales: {
        x: {
          scale: () => scaleBand<string>().padding(0.2),
          grid: false,
          axis: {
            line: { stroke: gridLineColor.value },
            ticks: { format: (value: string) => formatIsoDayMonth(value) },
            tickLabels: { thin: true },
          },
        },
        y: {
          scale: scaleLinear,
          nice: true,
          grid: { stroke: gridLineColor.value },
          axis: {
            ticks: { format: (value: number) => numberFormat.format(value) },
          },
        },
      },
      color: {
        domain: props.series,
        range: props.colors,
        ...(showLegend.value ? { legend: colorLegend() } : {}),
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
        content: (focused) => {
          const first = focused[0]
          if (!first) return { rows: [] }
          const date = first.datum.date
          const rows = props.series.flatMap((name, index) => {
            const match = focused.find((point) => point.datum.series === name)
            if (!match) return []
            return [
              {
                label: name,
                value: numberFormat.format(match.datum.value),
                color: props.colors[index],
              },
            ]
          })
          if (rows.length > 1) {
            rows.push({
              label: 'Total',
              value: numberFormat.format(totals.get(date) ?? 0),
              color: undefined,
            })
          }
          return { title: formatLongDate(date), rows }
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
        v-if="points.length"
        :definition="definition"
        :aria-label="ariaLabel"
        class="h-full w-full"
        :style="{ height: '100%' }"
      />
      <div v-else class="flex h-full items-center justify-center text-sm text-muted">
        Sin datos para el gráfico.
      </div>
    </div>
    <template #fallback>
      <div :class="heightClass ?? 'h-80 w-full'" class="rounded-lg bg-elevated/40" />
    </template>
  </ClientOnly>
</template>
