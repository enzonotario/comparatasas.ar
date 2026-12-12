<script setup lang="ts">
import type { OpenDataRankedItem } from '~/components/OpenDataRankedList.vue'
import FciMarketDonutChart from '~/components/funds/market/FciMarketDonutChart.vue'
import type { OpenDataTraffic } from '~/composables/useOpenDataAnalytics'
import { categoryIconUrl } from '~/lib/category-icon-url'
import { OPEN_DATA_FALLBACK_CATEGORY_ICON } from '~/lib/open-data-icons'
import { pickWindow, type OpenDataPeriod } from '~/lib/open-data-periods'
import {
  breakdownLabel,
  countryLabel,
  newVsReturningLabel,
  peakHour,
  sessionShares,
  type TrafficBreakdownRow,
} from '~/lib/open-data-traffic'
import { trafficSectionIcon } from '~/lib/traffic-sections'

/**
 * Extra traffic breakdowns of the "Visitas" section (new vs returning, geography, hour of
 * day, operating systems, landing pages). Each card is hidden while its file is missing.
 */
const props = defineProps<{
  data: OpenDataTraffic | null | undefined
  period: OpenDataPeriod
  /** Scroll offset classes for the sidebar anchors. */
  anchorClass: string
}>()

const numberFormat = new Intl.NumberFormat('es-AR')
const percentFormat = new Intl.NumberFormat('es-AR', {
  style: 'percent',
  maximumFractionDigits: 1,
})

const iconVersions =
  (useRuntimeConfig().public.categoryIconVersions as Record<string, string> | undefined) ?? {}

function sectionImage(section: string) {
  const file = trafficSectionIcon(section)
  return file ? categoryIconUrl(file, iconVersions[file]) : OPEN_DATA_FALLBACK_CATEGORY_ICON
}

function rankedBySessions(
  rows: readonly TrafficBreakdownRow[],
  label: (key: string) => string,
  limit: number,
): OpenDataRankedItem[] {
  return sessionShares(rows)
    .slice(0, limit)
    .map((row) => ({
      key: row.key,
      label: label(row.key),
      value: row.sessions,
      hint: percentFormat.format(row.share),
    }))
}

const NEW_RETURNING_COLORS: Record<string, string> = {
  new: '#3b82f6',
  returning: '#10b981',
}

const newReturningRows = computed(() =>
  sessionShares(pickWindow(props.data?.newReturning, props.period)?.rows ?? []).map((row) => ({
    ...row,
    label: newVsReturningLabel(row.key),
    color: NEW_RETURNING_COLORS[row.key] ?? '#a3a3a3',
  })),
)

const geo = computed(() => pickWindow(props.data?.geo, props.period))
const countryItems = computed(() => rankedBySessions(geo.value?.countries ?? [], countryLabel, 10))
const regionItems = computed(() => rankedBySessions(geo.value?.regions ?? [], breakdownLabel, 12))

const hourRows = computed(() => pickWindow(props.data?.hours, props.period)?.rows ?? [])
const hourMax = computed(() => hourRows.value.reduce((max, row) => Math.max(max, row.sessions), 0))
const busiestHour = computed(() => peakHour(hourRows.value))

function hourLabel(hour: number) {
  return `${hour.toString().padStart(2, '0')} h`
}

function hourHeight(sessions: number) {
  return hourMax.value > 0 ? `${Math.max((sessions / hourMax.value) * 100, 2)}%` : '2%'
}

const osItems = computed(() =>
  rankedBySessions(pickWindow(props.data?.os, props.period)?.rows ?? [], breakdownLabel, 8),
)

const landingItems = computed<OpenDataRankedItem[]>(() =>
  sessionShares(pickWindow(props.data?.landingPages, props.period)?.pages ?? []).map((page) => ({
    key: page.path,
    label: page.path,
    value: page.sessions,
    image: sectionImage(page.section),
    hint: percentFormat.format(page.share),
  })),
)
</script>

<template>
  <div class="grid gap-4 xl:grid-cols-2">
    <UCard v-if="newReturningRows.length" id="visitas-nuevos" :class="anchorClass">
      <template #header>
        <div>
          <h3 class="text-base font-semibold">Nuevos y recurrentes</h3>
          <p class="text-sm text-muted">Sesiones de visitantes nuevos y de los que vuelven.</p>
        </div>
      </template>
      <div class="grid items-center gap-4 sm:grid-cols-[minmax(0,12rem)_1fr]">
        <FciMarketDonutChart
          :labels="newReturningRows.map((row) => row.label)"
          :values="newReturningRows.map((row) => row.sessions)"
          :colors="newReturningRows.map((row) => row.color)"
          :center-label="
            numberFormat.format(newReturningRows.reduce((sum, row) => sum + row.sessions, 0))
          "
          center-hint="sesiones"
          height-class="h-48 w-full"
          class="max-sm:mx-auto"
        />
        <ul class="min-w-0 space-y-2">
          <li
            v-for="row in newReturningRows"
            :key="row.key"
            class="flex items-center justify-between gap-3 text-sm"
          >
            <span class="flex min-w-0 items-center gap-2">
              <span class="size-2 shrink-0 rounded-full" :style="{ background: row.color }" />
              <span class="truncate">{{ row.label }}</span>
            </span>
            <span class="shrink-0 tabular-nums">
              {{ numberFormat.format(row.sessions) }}
              <span class="text-muted">· {{ percentFormat.format(row.share) }}</span>
            </span>
          </li>
        </ul>
      </div>
    </UCard>

    <UCard v-if="hourRows.length" id="visitas-horas" :class="anchorClass">
      <template #header>
        <div>
          <h3 class="text-base font-semibold">Actividad por hora</h3>
          <p class="text-sm text-muted">
            Sesiones según la hora del día (hora de Argentina).
            <template v-if="busiestHour"> Pico a las {{ hourLabel(busiestHour.hour) }}. </template>
          </p>
        </div>
      </template>
      <div>
        <ol class="flex h-40 items-end gap-0.5" aria-label="Sesiones por hora del día">
          <li
            v-for="row in hourRows"
            :key="row.hour"
            class="flex h-full flex-1 items-end"
            :title="`${hourLabel(row.hour)}: ${numberFormat.format(row.sessions)} sesiones`"
          >
            <span class="sr-only">
              {{ hourLabel(row.hour) }}: {{ numberFormat.format(row.sessions) }} sesiones
            </span>
            <span
              class="w-full rounded-t-sm"
              :class="
                row.hour === busiestHour?.hour ? 'bg-blue-500' : 'bg-blue-300 dark:bg-blue-800'
              "
              :style="{ height: hourHeight(row.sessions) }"
              aria-hidden="true"
            />
          </li>
        </ol>
        <div class="mt-1 flex justify-between text-xs tabular-nums text-muted" aria-hidden="true">
          <span>0 h</span>
          <span>6 h</span>
          <span>12 h</span>
          <span>18 h</span>
          <span>23 h</span>
        </div>
      </div>
    </UCard>

    <UCard v-if="countryItems.length" id="visitas-geografia" :class="anchorClass">
      <template #header>
        <div>
          <h3 class="text-base font-semibold">Países y provincias</h3>
          <p class="text-sm text-muted">
            Sesiones por país y, dentro de Argentina, por provincia, según la ubicación aproximada
            que estima Google Analytics.
          </p>
        </div>
      </template>
      <div class="grid gap-6 sm:grid-cols-2">
        <div class="min-w-0 space-y-2">
          <h4 class="text-xs font-medium uppercase text-muted">Países</h4>
          <OpenDataRankedList :items="countryItems" label="Sesiones por país" plain />
        </div>
        <div v-if="regionItems.length" class="min-w-0 space-y-2">
          <h4 class="text-xs font-medium uppercase text-muted">Provincias de Argentina</h4>
          <OpenDataRankedList :items="regionItems" label="Sesiones por provincia" plain />
        </div>
      </div>
    </UCard>

    <UCard v-if="osItems.length" id="visitas-sistemas" :class="anchorClass">
      <template #header>
        <div>
          <h3 class="text-base font-semibold">Sistemas operativos</h3>
          <p class="text-sm text-muted">Sesiones por sistema operativo en el período.</p>
        </div>
      </template>
      <OpenDataRankedList :items="osItems" label="Sesiones por sistema operativo" plain />
    </UCard>

    <UCard
      v-if="landingItems.length"
      id="visitas-entrada"
      class="xl:col-span-2"
      :class="anchorClass"
    >
      <template #header>
        <div>
          <h3 class="text-base font-semibold">Páginas de entrada</h3>
          <p class="text-sm text-muted">
            Top 20 de páginas por las que empiezan las sesiones, sin parámetros en la URL.
          </p>
        </div>
      </template>
      <OpenDataRankedList :items="landingItems" label="Sesiones por página de entrada" />
    </UCard>
  </div>
</template>
