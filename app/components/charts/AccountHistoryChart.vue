<script setup lang="ts">
import { areaY, defineChart, lineY, text, type ChartCurve } from '@tanstack/charts'
import { crosshair } from '@tanstack/charts/crosshair'
import { controlledSignal } from '@tanstack/charts/interaction/signal'
import { zoomX } from '@tanstack/charts/interaction/zoom'
import { decorative } from '@tanstack/charts/mark/decorative'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { tooltip } from '@tanstack/charts/tooltip'
import { Chart } from '@tanstack/charts/vue'
import { scaleUtc } from 'd3-scale'
import type { AccountHistoryItem } from '~/composables/useAccountHistory'
import {
  historyDateExtent,
  useAccountHistoryChartZoomSync,
  useZoomPlotHover,
} from '~/composables/useAccountHistoryChartZoomSync'
import { useChartTheme } from '~/composables/useChartConfig'
import {
  accountHistoryAt,
  accountSeriesColor,
  buildAccountHistoryPanels,
  daysBetween,
  drawableLimit,
  limitOverlapRanks,
  prepareAccountHistory,
  tnaPercent,
  toStepPoints,
  type AccountHistorySeries,
  type ChartPanel,
} from '~/lib/charts/account-history'

/**
 * TNA and limit history of one or more products in a single plot: two stacked
 * panels that share dates, zoom and tooltip.
 */
const props = defineProps<{
  series: AccountHistorySeries[]
}>()

const { colorMode, textColor, gridLineColor } = useChartTheme()
const { onRender: onZoomPlotHover } = useZoomPlotHover()
const chartId = useId()

const CHART_HEIGHT = 420

/** Rates change on given dates: each value holds until the next record. */
const stepAfter: ChartCurve = {
  line: (points) => stepPath(points),
  area: (top, bottom) => {
    const end = bottom.at(-1)
    const start = bottom[0]
    if (!end || !start) return ''
    return `${stepPath(top)}L${end[0]},${end[1]}L${start[0]},${start[1]}Z`
  },
}

function stepPath(points: readonly (readonly [number, number])[]): string {
  return points.map(([x, y], index) => (index === 0 ? `M${x},${y}` : `H${x}V${y}`)).join('')
}

/** Dash per overlap rank: the lines below stay visible through the spaces. */
const OVERLAP_DASHES = [undefined, '8 8', '3 13', '1 15']

const shortDate = new Intl.DateTimeFormat('es-AR', {
  day: '2-digit',
  month: '2-digit',
  year: '2-digit',
  timeZone: 'UTC',
})
const compactCurrency = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  notation: 'compact',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})
/** `$ 0` and `$1 M` come with different spacing. */
function formatLimit(value: number): string {
  return compactCurrency.format(value).replace(/^\$\s+/, '$')
}
const percent = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 })

function localToday(): string {
  const now = new Date()
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-')
}

/** The color follows the product, even when others are hidden. */
const preparedSeries = computed(() => {
  const today = localToday()
  return props.series
    .map((item, index) => ({
      ...item,
      history: prepareAccountHistory(item.history, today),
      color: accountSeriesColor(index, colorMode.value === 'dark'),
    }))
    .filter((item) => item.history.length > 0)
})

const hiddenSlugs = ref<string[]>([])
const visibleSeries = computed(() => {
  const visible = preparedSeries.value.filter((item) => !hiddenSlugs.value.includes(item.slug))
  return visible.length ? visible : preparedSeries.value
})

function isVisible(slug: string): boolean {
  return visibleSeries.value.some((item) => item.slug === slug)
}

/** At least one product always stays visible. */
function isLastVisible(slug: string): boolean {
  return visibleSeries.value.length === 1 && isVisible(slug)
}

function toggleSeries(slug: string) {
  if (isLastVisible(slug)) return
  hiddenSlugs.value = isVisible(slug)
    ? [...hiddenSlugs.value, slug]
    : hiddenSlugs.value.filter((item) => item !== slug)
}

// Dates come from every product, so hiding one keeps the visible period.
const allRecords = computed(() => preparedSeries.value.flatMap((item) => item.history))
const { zoomWindow, setZoomWindow } = useAccountHistoryChartZoomSync(allRecords)

function limitLabel(item: AccountHistoryItem): string | null {
  if (item.tope === null) return 'Sin límite'
  const limit = drawableLimit(item)
  return limit === null ? null : formatLimit(limit)
}

function tooltipRows(date: Date) {
  const current = visibleSeries.value.flatMap((item) => {
    const record = accountHistoryAt(item.history, date)
    return record ? [{ item, record }] : []
  })
  if (preparedSeries.value.length === 1) {
    return current.flatMap(({ item, record }) => {
      const limit = limitLabel(record)
      return [
        { label: 'TNA', value: `${percent.format(tnaPercent(record))}%`, color: item.color },
        ...(limit ? [{ label: 'Límite', value: limit }] : []),
      ]
    })
  }
  return current.map(({ item, record }) => ({
    label: item.name,
    value: [`${percent.format(tnaPercent(record))}%`, limitLabel(record)]
      .filter(Boolean)
      .join(' · '),
    color: item.color,
  }))
}

const chartLabel = computed(
  () =>
    `Evolución de tasas y límites de ${visibleSeries.value.map((item) => item.name).join(', ')}`,
)

const definition = computed(() => {
  const series = visibleSeries.value
  const extent = historyDateExtent(allRecords.value)
  const current = zoomWindow.value
  if (!series.length || !extent || !current) return null

  const { tna, limit } = buildAccountHistoryPanels(series)
  const overlapRanks = limitOverlapRanks(series)
  const single = series.length === 1

  function panelMarks(
    name: string,
    panel: ChartPanel,
    valueOf: (item: AccountHistoryItem) => number | null,
    dashes: (string | undefined)[] = [],
  ) {
    return series.flatMap((item, index) => {
      const rows = toStepPoints(item.history, valueOf).map((point, position) => ({
        key: `${item.slug}:${name}:${position}`,
        date: point.date,
        y: point.value === null ? null : panel.toPosition(point.value),
      }))
      const line = decorative(
        lineY(rows, {
          id: `${name}-${item.slug}`,
          x: 'date',
          y: 'y',
          key: 'key',
          stroke: item.color,
          strokeWidth: 2,
          strokeDasharray: dashes[index],
          lineCap: 'butt',
          curve: stepAfter,
        }),
      )
      if (!single) return [line]
      const area = decorative(
        areaY(rows, {
          id: `${name}-area-${item.slug}`,
          x: 'date',
          y1: panel.band[0],
          y2: 'y',
          key: 'key',
          fill: item.color,
          fillOpacity: 0.12,
          curve: stepAfter,
        }),
      )
      return [area, line]
    })
  }

  const titles = [
    { label: 'TNA', y: tna.titleY },
    ...(limit ? [{ label: 'Límite', y: limit.titleY }] : []),
  ].map((title) => ({ ...title, date: current.start }))

  // Real values of the shared 0–1 scale, written back on its ticks.
  const tickLabels = new Map<number, string>([
    ...tna.ticks.map((tick) => [tick.position, `${percent.format(tick.value)}%`] as const),
    ...(limit?.ticks ?? []).map((tick) => [tick.position, formatLimit(tick.value)] as const),
  ])

  // Invisible daily points: the tooltip can stop at any date, not only on changes.
  const days = daysBetween(extent[0], extent[1]).map((date) => ({ date, y: tna.band[1] }))

  return defineChart(
    {
      clip: true,
      theme: {
        foreground: textColor.value,
        muted: textColor.value,
        grid: gridLineColor.value,
        background: 'transparent',
      },
      marks: [
        ...panelMarks('tna', tna, tnaPercent),
        ...(limit
          ? panelMarks(
              'limit',
              limit,
              drawableLimit,
              overlapRanks.map((rank) => OVERLAP_DASHES[Math.min(rank, OVERLAP_DASHES.length - 1)]),
            )
          : []),
        decorative(
          text(titles, {
            id: 'panel-titles',
            x: 'date',
            y: 'y',
            text: 'label',
            key: 'label',
            fill: textColor.value,
            fontSize: 12,
            fontWeight: 600,
            anchor: 'start',
            dx: 2,
          }),
        ),
        lineY(days, {
          id: 'days',
          x: 'date',
          y: 'y',
          key: (day) => day.date.getTime(),
          stroke: 'transparent',
          strokeWidth: 0,
        }),
        crosshair({ x: true, y: false }),
      ],
      scales: {
        x: {
          scale: scaleUtc().domain([current.start, current.end]),
          grid: false,
          axis: {
            line: { stroke: gridLineColor.value },
            ticks: { format: (value: Date) => shortDate.format(value) },
            tickLabels: { fontSize: 11, thin: true },
          },
        },
        y: {
          scale: scaleLinear().domain([0, 1]),
          grid: { stroke: gridLineColor.value, strokeOpacity: 1, strokeDasharray: '4 4' },
          axis: {
            line: false,
            ticks: {
              values: [...tickLabels.keys()],
              format: (value: number) => tickLabels.get(value) ?? '',
            },
            tickLabels: { fontSize: 11 },
          },
        },
      },
      controls: [
        zoomX({
          window: controlledSignal(current, (next) => {
            setZoomWindow({ start: next.start, end: next.end })
          }),
          extent: [extent[0], extent[1]],
          ariaLabel: 'Período visible del historial',
          format: (value) => shortDate.format(value),
        }),
      ],
    },
    {
      focus: 'nearest-x',
      focusRing: false,
      maxFocusDistance: Number.POSITIVE_INFINITY,
      tooltip: {
        use: tooltip,
        // Beside the crosshair, so it covers as little of the lines as possible.
        placement: ['right', 'left', 'top'],
        content: (points) => {
          const date = points[0]?.xValue
          if (!(date instanceof Date)) return { rows: [] }
          return { title: shortDate.format(date), rows: tooltipRows(date) }
        },
      },
    },
  )
})
</script>

<template>
  <div class="space-y-3">
    <div
      v-if="preparedSeries.length > 1"
      role="group"
      aria-label="Productos del gráfico"
      class="flex flex-wrap gap-1.5"
    >
      <button
        v-for="item in preparedSeries"
        :key="item.slug"
        type="button"
        class="flex items-center gap-2 rounded-2xl border border-default px-2.5 py-1 text-left text-xs transition-colors hover:bg-elevated focus-visible:outline-2 focus-visible:outline-primary aria-disabled:cursor-default"
        :class="isVisible(item.slug) ? 'text-highlighted' : 'text-muted line-through'"
        :aria-pressed="isVisible(item.slug)"
        :aria-disabled="isLastVisible(item.slug)"
        @click="toggleSeries(item.slug)"
      >
        <span
          class="h-0.75 w-4 shrink-0 rounded-full"
          :class="{ 'opacity-30': !isVisible(item.slug) }"
          :style="{ backgroundColor: item.color }"
        />
        {{ item.name }}
      </button>
    </div>

    <ClientOnly>
      <div v-if="definition" :style="{ height: `${CHART_HEIGHT}px` }" class="w-full">
        <Chart
          :definition="definition"
          :aria-label="chartLabel"
          :id-prefix="`account-history-${chartId}`"
          :height="CHART_HEIGHT"
          class="h-full w-full"
          @render="onZoomPlotHover"
        />
      </div>
      <template #fallback>
        <div
          class="flex items-center justify-center text-neutral-500"
          :style="{ height: `${CHART_HEIGHT}px` }"
        >
          Cargando gráfico…
        </div>
      </template>
    </ClientOnly>
  </div>
</template>
