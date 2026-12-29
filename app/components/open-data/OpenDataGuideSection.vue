<script setup lang="ts">
import OpenDataKpiCard, { type OpenDataKpi } from '~/components/open-data/OpenDataKpiCard.vue'
import type { OpenDataRankedItem } from '~/components/OpenDataRankedList.vue'
import { useOpenDataGuide } from '~/composables/useOpenDataAnalytics'
import { categoryIconUrl } from '~/lib/category-icon-url'
import { OPEN_DATA_GUIDE_ID } from '~/lib/open-data-dashboard'
import { guideRouteLabel, guideRouteLink, guideRouteRanking } from '~/lib/open-data-guide'
import { OPEN_DATA_FALLBACK_CATEGORY_ICON } from '~/lib/open-data-icons'
import { KPI_COLORS } from '~/lib/open-data-kpi-trends'
import { sectionForPath, trafficSectionIcon } from '~/lib/traffic-sections'

const { usage } = useOpenDataGuide()

const numberFormat = new Intl.NumberFormat('es-AR')
const percentFormat = new Intl.NumberFormat('es-AR', {
  style: 'percent',
  maximumFractionDigits: 1,
})

const iconVersions =
  (useRuntimeConfig().public.categoryIconVersions as Record<string, string> | undefined) ?? {}

function routeImage(route: string) {
  const file = trafficSectionIcon(sectionForPath(route))
  return file ? categoryIconUrl(file, iconVersions[file]) : OPEN_DATA_FALLBACK_CATEGORY_ICON
}

const kpis = computed<OpenDataKpi[]>(() => {
  const current = usage.value
  if (!current) return []
  return [
    {
      label: 'Personas que lo abrieron',
      value: numberFormat.format(current.openers),
      hint:
        current.viewers > 0
          ? `${percentFormat.format(current.open_rate)} de quienes lo vieron`
          : 'Sin datos de quienes lo vieron',
      icon: 'i-lucide-users',
      color: KPI_COLORS.users,
    },
    {
      label: 'Explicaciones vistas hasta el final',
      value: numberFormat.format(current.completions),
      hint: `${percentFormat.format(current.completion_rate)} de las ${numberFormat.format(current.runs)} iniciadas`,
      icon: 'i-lucide-flag',
      color: KPI_COLORS.pageViews,
    },
  ]
})

const routeItems = computed<OpenDataRankedItem[]>(() =>
  guideRouteRanking(usage.value?.routes ?? []).map((row) => ({
    key: row.route,
    label: guideRouteLabel(row.route),
    to: guideRouteLink(row.route),
    value: row.opens,
    image: routeImage(row.route),
    hint: `${numberFormat.format(row.openers)} ${row.openers === 1 ? 'persona' : 'personas'}`,
  })),
)
</script>

<template>
  <section v-if="usage" class="space-y-4" :aria-labelledby="OPEN_DATA_GUIDE_ID">
    <div class="min-w-0">
      <h2
        :id="OPEN_DATA_GUIDE_ID"
        class="scroll-mt-32 text-xl font-semibold text-highlighted lg:scroll-mt-4"
      >
        El carpincho
      </h2>
      <p class="text-sm text-muted">
        Cuánto se usa la guía del carpincho, que explica las principales páginas del sitio.
      </p>
    </div>

    <div class="grid gap-2 sm:grid-cols-2">
      <OpenDataKpiCard v-for="kpi in kpis" :key="kpi.label" :kpi="kpi" />
    </div>

    <UCard v-if="routeItems.length">
      <template #header>
        <div>
          <h3 class="text-base font-semibold">Páginas donde más lo usan</h3>
          <p class="text-sm text-muted">Veces que se abrió la guía en cada página del período.</p>
        </div>
      </template>
      <OpenDataRankedList :items="routeItems" label="Páginas donde más lo usan" />
    </UCard>
  </section>
</template>
