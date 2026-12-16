<script setup lang="ts">
import { defineChart, dot, text } from '@tanstack/charts'
import { decorative } from '@tanstack/charts/mark/decorative'
import { Chart } from '@tanstack/charts/vue'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { scaleLog } from 'd3-scale'
import { tooltip } from '@tanstack/charts/tooltip'
import type { ProcessedFund } from '~/types/investments'
import { CHART_COLORS, formatCurrency, useChartTheme } from '~/composables/useChartConfig'
import {
  PROVIDER_LOGO_PAIR_DX,
  providerLogoMap,
  useProviderLogos,
} from '~/lib/charts/provider-logos'
import { hideOverlappingYieldLabels } from '~/lib/charts/yield-label-collision'
import { COMPACT_SCATTER_MARGIN, compactScatterLayout } from '~/lib/charts/compact-layout'
import { useCompactChart } from '~/composables/useCompactChart'

interface Props {
  funds: ProcessedFund[]
}

const props = defineProps<Props>()

const { textColor, gridLineColor } = useChartTheme()

const logos = computed(() =>
  providerLogoMap(
    props.funds.map((fund) => ({
      name: fund.displayName || fund.fondo,
      logo: fund.logo,
    })),
  ),
)

const container = ref<HTMLElement | null>(null)
const { width, isCompact } = useCompactChart(container)

const { onRender: paintLogos } = useProviderLogos(
  // En angosto la etiqueta lleva nombre y tasa juntos: el logo se busca por ese texto.
  () => (isCompact.value ? compactLayout.value.logos : logos.value),
  'before',
)

function onRender(context: { svg: SVGSVGElement }) {
  paintLogos(context)
  hideOverlappingYieldLabels(context.svg, { avoidDots: isCompact.value })
}

interface ScatterRow {
  id: string
  x: number
  y: number
  name: string
  color: string
}

const chartRows = computed<ScatterRow[]>(() => {
  const fundsWithPatrimonio = props.funds.filter(
    (fund) => fund.patrimonio !== null && fund.patrimonio !== undefined && fund.patrimonio > 0,
  )

  const sortedFunds = [...fundsWithPatrimonio].sort((a, b) => b.tna - a.tna)
  return sortedFunds.map((fund, index) => ({
    id: `${fund.displayName || fund.fondo}-${index}`,
    x: fund.patrimonio || 0,
    y: fund.tna * 100,
    name: fund.displayName || fund.fondo,
    color: CHART_COLORS[index % CHART_COLORS.length]!,
  }))
})

const compactLayout = computed(() =>
  compactScatterLayout(chartRows.value, { width: width.value, logos: logos.value }),
)

const options = {
  tooltip: {
    use: tooltip,
    content: (points: readonly { datum: ScatterRow }[]) => {
      const row = points[0]?.datum
      if (!row) return { rows: [] }
      return {
        title: row.name,
        rows: [
          { label: 'Patrimonio', value: formatCurrency(row.x) },
          { label: 'TNA', value: `${row.y.toFixed(2)}%` },
        ],
      }
    },
  },
}

const definition = computed(() => {
  const rows = chartRows.value
  if (rows.length === 0) return null

  const outline = textColor.value === '#fff' ? '#000' : '#fff'
  const grid = { stroke: gridLineColor.value, strokeOpacity: 1 }
  const color = {
    domain: rows.map((row) => row.id),
    range: rows.map((row) => row.color),
  }
  const theme = {
    foreground: textColor.value,
    muted: textColor.value,
    grid: gridLineColor.value,
    background: 'transparent',
  }

  if (isCompact.value) {
    const { axis, points } = compactLayout.value

    return defineChart(
      {
        marks: [
          dot(points, {
            x: 'plotX',
            y: 'y',
            r: 6,
            color: 'id',
            stroke: outline,
            strokeWidth: 1.5,
          }),
          decorative(
            text(points, {
              x: 'plotX',
              y: 'y',
              text: 'label',
              anchor: 'start',
              dx: (point) => point.labelDx,
              dy: -17,
              fontSize: 11,
              fontWeight: 600,
              fill: textColor.value,
            }),
          ),
        ],
        scales: {
          x: {
            scale: scaleLog().domain(axis.domain),
            grid: false,
            axis: {
              label: 'Patrimonio (ARS) · escala logarítmica',
              ticks: {
                values: axis.ticks,
                format: formatCurrency,
              },
            },
          },
          y: {
            scale: scaleLinear,
            nice: true,
            grid,
            axis: { ticks: { format: (value: number) => `${value.toFixed(0)}%` } },
          },
        },
        margin: COMPACT_SCATTER_MARGIN,
        color,
        theme,
      },
      options,
    )
  }

  const labelDx = (row: ScatterRow) => (logos.value.has(row.name) ? PROVIDER_LOGO_PAIR_DX : 0)

  return defineChart(
    {
      marks: [
        dot(rows, {
          x: 'x',
          y: 'y',
          r: 8,
          color: 'id',
          stroke: outline,
          strokeWidth: 2,
        }),
        decorative(
          text(rows, {
            x: 'x',
            y: 'y',
            text: (row) => row.name,
            anchor: 'middle',
            dx: labelDx,
            dy: -28,
            fontSize: 11,
            fontWeight: 600,
            fill: textColor.value,
          }),
        ),
        decorative(
          text(rows, {
            x: 'x',
            y: 'y',
            text: (row) => `${row.y.toFixed(1)}%`,
            anchor: 'middle',
            dx: labelDx,
            dy: -14,
            fontSize: 11,
            fontWeight: 500,
            fill: textColor.value,
          }),
        ),
      ],
      scales: {
        x: {
          scale: scaleLinear,
          nice: true,
          grid: false,
          axis: {
            label: 'Patrimonio (ARS)',
            ticks: { format: (value: number) => formatCurrency(value) },
          },
        },
        y: {
          scale: scaleLinear,
          nice: true,
          grid,
          axis: {
            label: 'TNA (%)',
            ticks: { format: (value: number) => `${value.toFixed(1)}%` },
          },
        },
      },
      margin: { top: 40 },
      color,
      theme,
    },
    options,
  )
})
</script>

<template>
  <div ref="container" class="w-full" style="height: 24rem; min-height: 384px">
    <Chart
      v-if="definition"
      :definition="definition"
      aria-label="Dispersión de TNA y patrimonio de fondos"
      class="h-full w-full"
      :height="384"
      @render="onRender"
    />
    <div v-else class="w-full h-full flex items-center justify-center">
      <div class="text-neutral-500">Cargando gráfico...</div>
    </div>
  </div>
</template>
