<script setup lang="ts">
import OpenDataDailyBarChart from '~/components/charts/OpenDataDailyBarChart.vue'
import OpenDataMultiLineChart from '~/components/charts/OpenDataMultiLineChart.vue'
import type { OpenDataRankedItem } from '~/components/OpenDataRankedList.vue'
import FciMarketDonutChart from '~/components/funds/market/FciMarketDonutChart.vue'
import OpenDataPeriodSelector from '~/components/OpenDataPeriodSelector.vue'
import { useOpenDataPeriodQuery, useOpenDataTraffic } from '~/composables/useOpenDataAnalytics'
import { openDataPeriodDays, pickWindow } from '~/lib/open-data-periods'
import { categoryIconUrl } from '~/lib/category-icon-url'
import { formatYmd } from '~/lib/open-data-analytics'
import { OPEN_DATA_FALLBACK_CATEGORY_ICON } from '~/lib/open-data-icons'
import {
  buildMonthlyUsers,
  buildTrafficSeries,
  channelLabel,
  deviceLabel,
  findWindow,
  TRAFFIC_SERIES,
} from '~/lib/open-data-traffic'
import { trafficSectionIcon, trafficSectionLabel } from '~/lib/traffic-sections'

const { data, loading, hasData } = useOpenDataTraffic()

const numberFormat = new Intl.NumberFormat('es-AR')
const decimalFormat = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 })
const percentFormat = new Intl.NumberFormat('es-AR', {
  style: 'percent',
  maximumFractionDigits: 1,
})

function formatNumber(value: number | null | undefined) {
  return value == null || !Number.isFinite(value) ? '—' : numberFormat.format(value)
}

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  const rest = Math.round(seconds % 60)
  return `${minutes} min ${rest.toString().padStart(2, '0')} s`
}

const iconVersions =
  (useRuntimeConfig().public.categoryIconVersions as Record<string, string> | undefined) ?? {}

function sectionImage(section: string) {
  const file = trafficSectionIcon(section)
  return file ? categoryIconUrl(file, iconVersions[file]) : OPEN_DATA_FALLBACK_CATEGORY_ICON
}

// Period shared by every card of the section, kept in the URL (`?visitas=90d`).
const period = useOpenDataPeriodQuery('visitas')

// Unique users always come from GA's own query for the window (never summed days).
const current = computed(() => findWindow(data.value?.summary, period.value))

const periodRange = computed(() =>
  current.value
    ? `${formatYmd(current.value.start_date)} al ${formatYmd(current.value.end_date)}`
    : null,
)

const kpis = computed(() => {
  const window = current.value
  if (!window) return []
  return [
    {
      label: 'Usuarios únicos',
      value: formatNumber(window.active_users),
      hint: `${formatNumber(window.new_users)} nuevos`,
      icon: 'i-lucide-users',
    },
    {
      label: 'Sesiones',
      value: formatNumber(window.sessions),
      hint: `${percentFormat.format(window.engagement_rate)} con interacción`,
      icon: 'i-lucide-log-in',
    },
    {
      label: 'Páginas vistas',
      value: formatNumber(window.page_views),
      hint: `${decimalFormat.format(window.pages_per_session)} por sesión`,
      icon: 'i-lucide-eye',
    },
    {
      label: 'Duración media',
      value: formatDuration(window.avg_session_duration),
      hint: 'Por sesión',
      icon: 'i-lucide-timer',
    },
  ]
})

const dailySeries = computed(() =>
  buildTrafficSeries(data.value?.daily ?? [], openDataPeriodDays(period.value)),
)

const seriesColors = Object.fromEntries(TRAFFIC_SERIES.map((item) => [item.label, item.color]))

const dailyLegend = computed(() =>
  dailySeries.value.map((series) => {
    const days = series.points.length || 1
    return {
      label: series.provider,
      color: seriesColors[series.provider],
      // Daily users are unique per day only: show the daily average, never a sum.
      value:
        series.provider === TRAFFIC_SERIES[0]!.label
          ? `${decimalFormat.format(series.total / days)} en promedio`
          : `${formatNumber(series.total)} en total`,
    }
  }),
)

const monthlyPoints = computed(() => buildMonthlyUsers(data.value?.monthly ?? []))

const sectionItems = computed<OpenDataRankedItem[]>(() =>
  (pickWindow(data.value?.sections, period.value)?.sections ?? []).slice(0, 12).map((row) => ({
    key: row.section,
    label: trafficSectionLabel(row.section),
    value: row.page_views,
    image: sectionImage(row.section),
    hint: percentFormat.format(row.share),
  })),
)

const topPages = computed(() =>
  (pickWindow(data.value?.pages, period.value)?.pages ?? []).slice(0, 10),
)

const DEVICE_COLORS = ['#3b82f6', '#d97706', '#10b981', '#8b5cf6']

const deviceRows = computed(() => {
  const rows = pickWindow(data.value?.devices, period.value)?.rows ?? []
  const total = rows.reduce((sum, row) => sum + row.sessions, 0)
  return rows.map((row, index) => ({
    key: row.key,
    label: deviceLabel(row.key),
    sessions: row.sessions,
    share: total > 0 ? row.sessions / total : 0,
    color: DEVICE_COLORS[index] ?? '#a3a3a3',
  }))
})

const channelItems = computed<OpenDataRankedItem[]>(() => {
  const rows = pickWindow(data.value?.channels, period.value)?.rows ?? []
  const total = rows.reduce((sum, row) => sum + row.sessions, 0)
  return rows.map((row) => ({
    key: row.key,
    label: channelLabel(row.key),
    value: row.sessions,
    hint: total > 0 ? percentFormat.format(row.sessions / total) : undefined,
  }))
})

/** Breakdowns published before the per-period files only cover the last 30 days. */
const breakdownMissing = computed(
  () =>
    !!(data.value?.sections || data.value?.devices || data.value?.channels) &&
    !pickWindow(data.value?.sections, period.value) &&
    !pickWindow(data.value?.devices, period.value) &&
    !pickWindow(data.value?.channels, period.value),
)
</script>

<template>
  <section class="space-y-4" aria-labelledby="visitas">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div class="min-w-0">
        <h2 id="visitas" class="text-xl font-semibold text-highlighted scroll-mt-20">
          Visitas al sitio
        </h2>
        <p class="text-sm text-muted">
          Usuarios, sesiones y páginas vistas de Compara Tasas, agregados por Google Analytics.
        </p>
      </div>
      <OpenDataPeriodSelector
        v-if="hasData"
        v-model="period"
        :range="periodRange"
        label="Período de las visitas"
      />
    </div>

    <FundsLoading v-if="loading && !data" />

    <UCard v-else-if="!hasData">
      <div class="flex flex-col items-center gap-2 py-6 text-center">
        <UIcon name="i-lucide-chart-no-axes-combined" class="size-8 text-muted" />
        <p class="text-sm font-medium text-highlighted">
          Las estadísticas de visitas todavía no están publicadas
        </p>
        <p class="max-w-md text-sm text-muted">
          Se generan con la sincronización diaria de datos y van a aparecer acá después de la
          próxima ejecución.
        </p>
      </div>
    </UCard>

    <template v-else>
      <div v-if="kpis.length" class="space-y-2">
        <div class="grid grid-cols-2 gap-2 lg:grid-cols-4">
          <div
            v-for="kpi in kpis"
            :key="kpi.label"
            class="rounded-xl border border-default bg-elevated/40 px-3 py-3 min-w-0"
          >
            <div class="flex items-center gap-1.5 mb-1">
              <UIcon :name="kpi.icon" class="size-3.5 text-muted shrink-0" />
              <p class="text-[10px] uppercase tracking-wide text-muted truncate">
                {{ kpi.label }}
              </p>
            </div>
            <p class="text-lg font-semibold text-highlighted truncate tabular-nums">
              {{ kpi.value }}
            </p>
            <p class="text-xs text-muted truncate">{{ kpi.hint }}</p>
          </div>
        </div>
      </div>

      <UCard v-if="dailySeries.length">
        <template #header>
          <div>
            <h3 class="text-base font-semibold">Visitas por día</h3>
            <p class="text-sm text-muted">
              Los usuarios son únicos dentro de cada día; no se suman entre días.
            </p>
          </div>
        </template>
        <div class="space-y-3">
          <ul class="flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-label="Series">
            <li v-for="item in dailyLegend" :key="item.label" class="flex items-center gap-2">
              <span
                class="h-0.5 w-4 shrink-0 rounded-full"
                :style="{ background: item.color }"
                aria-hidden="true"
              />
              <span class="font-medium text-highlighted">{{ item.label }}</span>
              <span class="text-muted tabular-nums">{{ item.value }}</span>
            </li>
          </ul>
          <OpenDataMultiLineChart
            :series="dailySeries"
            :colors="seriesColors"
            label="Usuarios, sesiones y páginas vistas por día"
          />
        </div>
      </UCard>

      <p v-if="breakdownMissing" class="text-sm text-muted">
        Las secciones, páginas, dispositivos y canales de este período se publican desde la próxima
        actualización diaria. Por ahora están disponibles los últimos 30 días.
      </p>

      <div class="grid gap-4 xl:grid-cols-2">
        <UCard v-if="monthlyPoints.length">
          <template #header>
            <div>
              <h3 class="text-base font-semibold">Usuarios únicos por mes</h3>
              <p class="text-sm text-muted">
                Calculados por Google Analytics para cada mes; muestra todos los meses, sin importar
                el período elegido. El mes actual va hasta ayer.
              </p>
            </div>
          </template>
          <OpenDataDailyBarChart
            :points="monthlyPoints"
            :series="['Usuarios únicos del mes']"
            :colors="['#3b82f6']"
            granularity="month"
            label="Usuarios únicos por mes"
          />
        </UCard>

        <UCard v-if="sectionItems.length">
          <template #header>
            <div>
              <h3 class="text-base font-semibold">Secciones más visitadas</h3>
              <p class="text-sm text-muted">Páginas vistas por sección en el período.</p>
            </div>
          </template>
          <OpenDataRankedList :items="sectionItems" label="Secciones más visitadas" />
        </UCard>
      </div>

      <div class="grid gap-4 xl:grid-cols-2">
        <UCard v-if="deviceRows.length">
          <template #header>
            <div>
              <h3 class="text-base font-semibold">Dispositivos</h3>
              <p class="text-sm text-muted">Sesiones por tipo de dispositivo en el período.</p>
            </div>
          </template>
          <div class="grid items-center gap-4 sm:grid-cols-[minmax(0,12rem)_1fr]">
            <FciMarketDonutChart
              :labels="deviceRows.map((row) => row.label)"
              :values="deviceRows.map((row) => row.sessions)"
              :colors="deviceRows.map((row) => row.color)"
              :center-label="formatNumber(deviceRows.reduce((sum, row) => sum + row.sessions, 0))"
              center-hint="sesiones"
              height-class="h-48 w-full"
              class="max-sm:mx-auto"
            />
            <ul class="space-y-2 min-w-0">
              <li
                v-for="row in deviceRows"
                :key="row.key"
                class="flex items-center justify-between gap-3 text-sm"
              >
                <span class="flex items-center gap-2 min-w-0">
                  <span class="size-2 rounded-full shrink-0" :style="{ background: row.color }" />
                  <span class="truncate">{{ row.label }}</span>
                </span>
                <span class="tabular-nums shrink-0">
                  {{ formatNumber(row.sessions) }}
                  <span class="text-muted">· {{ percentFormat.format(row.share) }}</span>
                </span>
              </li>
            </ul>
          </div>
        </UCard>

        <UCard v-if="channelItems.length">
          <template #header>
            <div>
              <h3 class="text-base font-semibold">Cómo llegan las visitas</h3>
              <p class="text-sm text-muted">Sesiones por canal de adquisición en el período.</p>
            </div>
          </template>
          <OpenDataRankedList :items="channelItems" label="Sesiones por canal" plain />
        </UCard>
      </div>

      <UCard v-if="topPages.length">
        <template #header>
          <div>
            <h3 class="text-base font-semibold">Páginas más vistas</h3>
            <p class="text-sm text-muted">Top 10 del período.</p>
          </div>
        </template>
        <div class="-mx-4 overflow-x-auto sm:mx-0">
          <table class="w-full min-w-[28rem] text-sm">
            <thead>
              <tr class="border-b border-default text-left text-xs uppercase text-muted">
                <th scope="col" class="px-4 py-2 font-medium sm:pl-0">Página</th>
                <th scope="col" class="px-2 py-2 text-right font-medium">Vistas</th>
                <th scope="col" class="px-4 py-2 text-right font-medium sm:pr-0">Usuarios</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-default">
              <tr v-for="page in topPages" :key="page.path">
                <th scope="row" class="px-4 py-2 text-left font-normal sm:pl-0">
                  <span class="flex items-center gap-2 min-w-0">
                    <img
                      :src="sectionImage(page.section)"
                      alt=""
                      width="20"
                      height="20"
                      loading="lazy"
                      class="size-5 shrink-0 object-contain"
                    />
                    <NuxtLink :to="page.path" class="truncate hover:underline">
                      {{ page.path }}
                    </NuxtLink>
                  </span>
                </th>
                <td class="px-2 py-2 text-right tabular-nums">
                  {{ formatNumber(page.page_views) }}
                </td>
                <td class="px-4 py-2 text-right tabular-nums text-muted sm:pr-0">
                  {{ formatNumber(page.active_users) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </UCard>
    </template>
  </section>
</template>
