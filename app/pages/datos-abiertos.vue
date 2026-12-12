<script setup lang="ts">
import type { TabsItem } from '@nuxt/ui'
import OpenDataDailyBarChart from '~/components/charts/OpenDataDailyBarChart.vue'
import FciMarketDonutChart from '~/components/funds/market/FciMarketDonutChart.vue'
import { useOpenDataAnalytics, useOpenDataProviderTrend } from '~/composables/useOpenDataAnalytics'
import type { OpenDataRankedItem } from '~/components/OpenDataRankedList.vue'
import { jsonLdScript, sitePublisher } from '~/lib/json-ld'
import {
  OPEN_DATA_ALL_CATEGORIES_ICON_FILE,
  openDataCategoryIconUrl,
  openDataProviderAvatar,
} from '~/lib/open-data-icons'
import { categoryIconUrl } from '~/lib/category-icon-url'
import {
  aggregateProviderComparison,
  buildDailyCategorySeries,
  buildDailyEventSeries,
  buildProviderTrend,
  EVENT_TYPE_ORDER,
  eventTypeLabel,
  formatYmd,
  OPEN_DATA_ENDPOINTS,
  openDataEndpointUrl,
} from '~/lib/open-data-analytics'

const PAGE_URL = 'https://comparatasas.ar/datos-abiertos'
const PAGE_DESCRIPTION =
  'Datos abiertos de Compara Tasas: clics salientes a bancos, billeteras y brokers, por día, categoría y proveedor. Archivos JSON públicos actualizados a diario.'

definePageMeta({
  pageTitle: 'Datos Abiertos',
  pageDescription:
    'Cuántas personas hacen clic hacia cada banco, billetera o broker desde Compara Tasas. Los datos se publican como JSON abierto y se actualizan todos los días.',
})

useSeoMeta({
  title: 'Datos Abiertos: clics a bancos, billeteras y brokers',
  description: PAGE_DESCRIPTION,
  ogTitle: 'Datos Abiertos - Compara Tasas',
  ogDescription: PAGE_DESCRIPTION,
  twitterTitle: 'Datos Abiertos - Compara Tasas',
  twitterDescription: PAGE_DESCRIPTION,
})

useHead({
  link: [
    { rel: 'canonical', href: PAGE_URL },
    { rel: 'alternate', hreflang: 'es-AR', href: PAGE_URL },
    { rel: 'alternate', hreflang: 'x-default', href: PAGE_URL },
  ],
  script: [
    jsonLdScript({
      '@context': 'https://schema.org',
      '@type': 'Dataset',
      name: 'Clics salientes de Compara Tasas',
      description: PAGE_DESCRIPTION,
      url: PAGE_URL,
      isAccessibleForFree: true,
      inLanguage: 'es-AR',
      publisher: sitePublisher,
      distribution: OPEN_DATA_ENDPOINTS.map((endpoint) => ({
        '@type': 'DataDownload',
        name: endpoint.title,
        encodingFormat: 'application/json',
        contentUrl: openDataEndpointUrl(endpoint.file),
      })),
    }),
  ],
})

defineOgImage('ComparaTasas.takumi', {
  title: 'Datos Abiertos',
  items: [],
  subtitle: 'Clics a bancos, billeteras y brokers. JSON público, actualizado a diario.',
})

const { data, loading, error, refresh } = useOpenDataAnalytics()
const providerTrend = useOpenDataProviderTrend()

const numberFormat = new Intl.NumberFormat('es-AR')
const decimalFormat = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 })
const percentFormat = new Intl.NumberFormat('es-AR', {
  style: 'percent',
  maximumFractionDigits: 1,
})
const dateTimeFormat = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone: 'America/Argentina/Buenos_Aires',
})

function formatNumber(value: number | null | undefined) {
  return value == null || !Number.isFinite(value) ? '—' : numberFormat.format(value)
}

const EVENT_TYPE_COLORS = ['#3b82f6', '#f59e0b', '#10b981']
const CATEGORY_COLORS = ['#3b82f6', '#f59e0b', '#10b981', '#8b5cf6', '#ef4444']
const REST_COLOR = '#a3a3a3'
const BAR_COLOR = '#3b82f6'

const generatedAt = computed(() => {
  const value = data.value?.summary.generated_at
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : dateTimeFormat.format(date)
})

const kpis = computed(() => {
  const summary = data.value?.summary
  if (!summary) return []
  const perDay = summary.days_tracked > 0 ? summary.total_clicks / summary.days_tracked : 0
  return [
    {
      label: 'Clics salientes',
      value: formatNumber(summary.total_clicks),
      hint: 'Total del período',
      icon: 'i-lucide-mouse-pointer-click',
    },
    {
      label: 'Promedio diario',
      value: decimalFormat.format(perDay),
      hint: 'Clics por día registrado',
      icon: 'i-lucide-activity',
    },
    {
      label: 'Proveedores',
      value: formatNumber(summary.unique_providers),
      hint: 'URLs de destino distintas',
      icon: 'i-lucide-building-2',
    },
    {
      label: 'Días registrados',
      value: formatNumber(summary.days_tracked),
      hint: `${formatYmd(summary.first_date)} → ${formatYmd(summary.last_date)}`,
      icon: 'i-lucide-calendar-days',
    },
  ]
})

// Daily trend
type TrendMode = 'evento' | 'categoria'
const trendMode = ref<TrendMode>('evento')
const trendTabs: TabsItem[] = [
  { label: 'Por tipo de evento', value: 'evento' },
  { label: 'Por categoría', value: 'categoria' },
]

const eventSeries = computed(() => buildDailyEventSeries(data.value?.dailyTrend ?? []))
const categorySeries = computed(() =>
  buildDailyCategorySeries(data.value?.dailyTrendByCategory ?? [], CATEGORY_COLORS.length),
)

const trendChart = computed(() => {
  if (trendMode.value === 'categoria') {
    const { points, series } = categorySeries.value
    return {
      points,
      series,
      colors: series.map((_, index) => CATEGORY_COLORS[index] ?? REST_COLOR),
    }
  }
  const { points, series } = eventSeries.value
  return {
    points,
    series,
    colors: series.map((_, index) => EVENT_TYPE_COLORS[index] ?? REST_COLOR),
  }
})

// Categories: section PNGs, hash-versioned like the navigation icons.
const iconVersions =
  (useRuntimeConfig().public.categoryIconVersions as Record<string, string> | undefined) ?? {}

function categoryIcon(category: string) {
  return openDataCategoryIconUrl(category, iconVersions)
}

const categoryItems = computed<OpenDataRankedItem[]>(() =>
  (data.value?.clicksByCategory ?? []).map((row) => ({
    key: row.category,
    label: row.category,
    value: row.total_clicks,
    image: categoryIcon(row.category),
    hint: `${formatNumber(row.provider_count)} prov.`,
  })),
)

// Event types
const eventTypeRows = computed(() => {
  const summary = data.value?.summary
  if (!summary) return []
  const total = summary.by_event_type.reduce((sum, row) => sum + row.total_clicks, 0)
  const order = EVENT_TYPE_ORDER as readonly string[]
  return [...summary.by_event_type]
    .sort((a, b) => order.indexOf(a.event_type) - order.indexOf(b.event_type))
    .map((row, index) => ({
      key: row.event_type,
      label: eventTypeLabel(row.event_type),
      clicks: row.total_clicks,
      share: total > 0 ? row.total_clicks / total : 0,
      color: EVENT_TYPE_COLORS[index] ?? REST_COLOR,
    }))
})

const eventTypeDetails = computed(() => {
  const stats = data.value?.eventTypeStats
  if (!stats) return new Map<string, { providers: number; days: number }>()
  return new Map(
    [...stats.legacy, ...stats.new_events].map((row) => [
      String(row.event_name),
      { providers: row.unique_providers, days: row.days_tracked },
    ]),
  )
})

// Top providers
const ALL_CATEGORIES = '__all__'
const selectedCategory = ref<string>(ALL_CATEGORIES)

const allCategoriesIcon = categoryIconUrl(
  OPEN_DATA_ALL_CATEGORIES_ICON_FILE,
  iconVersions[OPEN_DATA_ALL_CATEGORIES_ICON_FILE],
)

const selectedCategoryAvatar = computed(() => ({
  src:
    selectedCategory.value === ALL_CATEGORIES
      ? allCategoriesIcon
      : categoryIcon(selectedCategory.value),
  alt: '',
}))

const categoryOptions = computed(() => [
  {
    label: 'Todas las categorías',
    value: ALL_CATEGORIES,
    avatar: { src: allCategoriesIcon, alt: '' },
  },
  ...(data.value?.clicksByCategory ?? []).map((row) => ({
    label: row.category,
    value: row.category,
    avatar: { src: categoryIcon(row.category), alt: '' },
  })),
])

const topProviderRows = computed(() => {
  if (!data.value) return []
  if (selectedCategory.value === ALL_CATEGORIES) return data.value.topProviders.slice(0, 10)
  return (data.value.topProvidersByCategory[selectedCategory.value] ?? []).slice(0, 10)
})

const topProviderItems = computed<OpenDataRankedItem[]>(() =>
  topProviderRows.value.map((row) => ({
    key: row.provider,
    label: row.provider,
    value: row.total_clicks,
    avatar: openDataProviderAvatar(row.provider),
    hint: `${formatNumber(row.days_active)} días`,
  })),
)

// Provider comparison
const comparisonRows = computed(() =>
  aggregateProviderComparison(data.value?.providerComparison ?? [], 15),
)

// Provider trend (lazy)
const TREND_DAYS = 90
const selectedProvider = ref<string>()

// Built only once the series is requested: ~640 providers each resolve a logo.
const providerOptions = computed(() => {
  if (!providerTrend.rows.value) return []
  return (data.value?.clicksByProvider ?? []).map((row) => ({
    label: row.provider,
    value: row.provider,
    avatar: openDataProviderAvatar(row.provider),
  }))
})

const selectedProviderAvatar = computed(() =>
  selectedProvider.value ? openDataProviderAvatar(selectedProvider.value) : undefined,
)

watch(
  () => data.value?.clicksByProvider,
  (rows) => {
    if (!selectedProvider.value && rows?.[0]) selectedProvider.value = rows[0].provider
  },
  { immediate: true },
)

const providerTrendPoints = computed(() => {
  const rows = providerTrend.rows.value
  if (!rows || !selectedProvider.value) return []
  return buildProviderTrend(rows, selectedProvider.value, TREND_DAYS)
})

const providerTrendTotal = computed(() =>
  providerTrendPoints.value.reduce((sum, point) => sum + point.value, 0),
)
</script>

<template>
  <div class="mx-auto w-full max-w-6xl space-y-6">
    <section class="space-y-3 text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
      <p>
        Cada vez que alguien hace clic en un enlace hacia un banco, una billetera, un broker u otro
        sitio desde Compara Tasas, registramos el evento de forma agregada con Google Analytics. Un
        proceso automático consolida esos eventos y publica los totales como
        <strong>archivos JSON abiertos</strong>, sin datos personales: solo fechas, proveedores,
        categorías y cantidades.
      </p>
      <div class="flex flex-wrap items-center gap-2">
        <UBadge color="success" variant="subtle" icon="i-lucide-refresh-cw">
          Se actualiza todos los días
        </UBadge>
        <UBadge v-if="generatedAt" color="neutral" variant="subtle" icon="i-lucide-clock">
          Última generación: {{ generatedAt }}
        </UBadge>
        <UButton
          to="#endpoints"
          size="xs"
          color="neutral"
          variant="link"
          icon="i-lucide-braces"
          class="px-0"
        >
          Ver archivos JSON
        </UButton>
      </div>
    </section>

    <FundsLoading v-if="loading && !data" />

    <UAlert
      v-else-if="error && !data"
      color="error"
      variant="soft"
      icon="i-lucide-triangle-alert"
      title="No se pudieron cargar los datos"
      description="Probá de nuevo en unos instantes. Los archivos JSON siguen disponibles más abajo."
      :actions="[
        { label: 'Reintentar', color: 'neutral', variant: 'outline', onClick: () => refresh() },
      ]"
    />

    <div v-else-if="data" class="space-y-4">
      <div class="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <div
          v-for="kpi in kpis"
          :key="kpi.label"
          class="rounded-xl border border-default bg-elevated/40 px-3 py-3 min-w-0"
        >
          <div class="flex items-center gap-1.5 mb-1">
            <UIcon :name="kpi.icon" class="size-3.5 text-muted shrink-0" />
            <p class="text-[10px] uppercase tracking-wide text-muted truncate">{{ kpi.label }}</p>
          </div>
          <p class="text-lg font-semibold text-highlighted truncate tabular-nums">
            {{ kpi.value }}
          </p>
          <p class="text-xs text-muted truncate">{{ kpi.hint }}</p>
        </div>
      </div>

      <UCard>
        <template #header>
          <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 class="text-base font-semibold">Clics por día</h2>
              <p class="text-sm text-muted">
                Últimos días disponibles. El día más reciente puede estar incompleto.
              </p>
            </div>
            <UTabs
              v-model="trendMode"
              :items="trendTabs"
              :content="false"
              color="neutral"
              size="xs"
              class="w-full sm:w-auto"
            />
          </div>
        </template>
        <OpenDataDailyBarChart
          :points="trendChart.points"
          :series="trendChart.series"
          :colors="trendChart.colors"
          :label="
            trendMode === 'categoria'
              ? 'Clics por día y categoría'
              : 'Clics por día y tipo de evento'
          "
        />
      </UCard>

      <div class="grid gap-4 xl:grid-cols-2">
        <UCard>
          <template #header>
            <div>
              <h2 class="text-base font-semibold">Clics por categoría</h2>
              <p class="text-sm text-muted">Total histórico por tipo de producto.</p>
            </div>
          </template>
          <OpenDataRankedList :items="categoryItems" label="Clics por categoría" />
        </UCard>

        <UCard>
          <template #header>
            <div>
              <h2 class="text-base font-semibold">Tipos de evento</h2>
              <p class="text-sm text-muted">
                Los clics históricos no tienen categoría; los eventos nuevos sí la informan.
              </p>
            </div>
          </template>
          <div class="grid gap-4 items-center md:grid-cols-[minmax(0,14rem)_1fr] xl:grid-cols-1">
            <FciMarketDonutChart
              :labels="eventTypeRows.map((row) => row.label)"
              :values="eventTypeRows.map((row) => row.clicks)"
              :colors="eventTypeRows.map((row) => row.color)"
              :center-label="formatNumber(data.summary.total_clicks)"
              center-hint="clics"
              height-class="h-56 w-full"
              class="max-md:mx-auto"
            />
            <ul class="space-y-3 min-w-0">
              <li v-for="row in eventTypeRows" :key="row.key" class="min-w-0">
                <div class="flex items-center justify-between gap-3 text-sm">
                  <span class="flex items-center gap-2 min-w-0">
                    <span class="size-2 rounded-full shrink-0" :style="{ background: row.color }" />
                    <span class="truncate">{{ row.label }}</span>
                  </span>
                  <span class="tabular-nums shrink-0">
                    {{ formatNumber(row.clicks) }}
                    <span class="text-muted">· {{ percentFormat.format(row.share) }}</span>
                  </span>
                </div>
                <p v-if="eventTypeDetails.get(row.key)" class="mt-0.5 pl-4 text-xs text-muted">
                  {{ formatNumber(eventTypeDetails.get(row.key)!.providers) }} proveedores ·
                  {{ formatNumber(eventTypeDetails.get(row.key)!.days) }} días con datos
                </p>
              </li>
            </ul>
          </div>
        </UCard>
      </div>

      <UCard>
        <template #header>
          <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 class="text-base font-semibold">Proveedores con más clics</h2>
              <p class="text-sm text-muted">Top 10, en total o dentro de una categoría.</p>
            </div>
            <USelect
              v-model="selectedCategory"
              :items="categoryOptions"
              :avatar="selectedCategoryAvatar"
              size="sm"
              class="w-full sm:w-60"
              aria-label="Filtrar por categoría"
            />
          </div>
        </template>
        <OpenDataRankedList
          v-if="topProviderItems.length"
          :items="topProviderItems"
          label="Proveedores con más clics"
        />
        <p v-else class="py-12 text-center text-sm text-muted">Sin datos para esta categoría.</p>
      </UCard>

      <UCard>
        <template #header>
          <div>
            <h2 class="text-base font-semibold">Comparación por tipo de evento</h2>
            <p class="text-sm text-muted">
              Los 15 proveedores con más clics, separados según cómo se registró el clic.
            </p>
          </div>
        </template>
        <div class="-mx-4 overflow-x-auto sm:mx-0">
          <table class="w-full min-w-[36rem] text-sm">
            <thead>
              <tr class="border-b border-default text-left text-xs uppercase text-muted">
                <th scope="col" class="px-4 py-2 font-medium sm:pl-0">Proveedor</th>
                <th
                  v-for="type in EVENT_TYPE_ORDER"
                  :key="type"
                  scope="col"
                  class="px-2 py-2 text-right font-medium"
                >
                  {{ eventTypeLabel(type) }}
                </th>
                <th scope="col" class="px-4 py-2 text-right font-medium sm:pr-0">Total</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-default">
              <tr v-for="row in comparisonRows" :key="row.provider">
                <th scope="row" class="px-4 py-2 text-left font-medium sm:pl-0">
                  <span class="flex items-center gap-2 min-w-0">
                    <UAvatar
                      v-bind="openDataProviderAvatar(row.provider)"
                      size="xs"
                      loading="lazy"
                      referrerpolicy="no-referrer"
                      :ui="{ image: 'object-contain bg-white' }"
                      class="size-6 shrink-0"
                    />
                    <span class="truncate">{{ row.provider }}</span>
                  </span>
                </th>
                <td
                  v-for="type in EVENT_TYPE_ORDER"
                  :key="type"
                  class="px-2 py-2 text-right tabular-nums text-muted"
                >
                  {{ formatNumber(row.byEventType[type] ?? 0) }}
                </td>
                <td class="px-4 py-2 text-right font-semibold tabular-nums sm:pr-0">
                  {{ formatNumber(row.total) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </UCard>

      <UCard>
        <template #header>
          <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 class="text-base font-semibold">Evolución por proveedor</h2>
              <p class="text-sm text-muted">
                Clics diarios de un proveedor en los últimos {{ TREND_DAYS }} días con datos.
              </p>
            </div>
            <USelectMenu
              v-if="providerTrend.rows.value"
              v-model="selectedProvider"
              :items="providerOptions"
              value-key="value"
              :avatar="selectedProviderAvatar"
              :search-input="{ placeholder: 'Buscar proveedor…' }"
              virtualize
              size="sm"
              class="w-full sm:w-60"
              aria-label="Elegir proveedor"
            />
          </div>
        </template>

        <div v-if="!providerTrend.rows.value" class="flex flex-col items-center gap-3 py-10">
          <p class="max-w-md text-center text-sm text-muted">
            La serie por proveedor pesa cerca de 1 MB, por eso se carga solo cuando la pedís.
          </p>
          <UButton
            :loading="providerTrend.loading.value"
            icon="i-lucide-chart-column"
            color="neutral"
            variant="outline"
            @click="providerTrend.load()"
          >
            Cargar evolución por proveedor
          </UButton>
          <p v-if="providerTrend.error.value" class="text-sm text-error">
            No se pudo cargar la serie. Probá de nuevo.
          </p>
        </div>

        <div v-else class="space-y-2">
          <p class="flex items-center gap-2 text-sm text-muted">
            <UAvatar
              v-if="selectedProviderAvatar"
              v-bind="selectedProviderAvatar"
              size="xs"
              referrerpolicy="no-referrer"
              :ui="{ image: 'object-contain bg-white' }"
              class="size-6 shrink-0"
            />
            <span class="min-w-0">
              <span class="font-medium text-highlighted">{{ selectedProvider }}</span>
              · {{ formatNumber(providerTrendTotal) }} clics en el período
            </span>
          </p>
          <OpenDataDailyBarChart
            :points="providerTrendPoints"
            :series="selectedProvider ? [selectedProvider] : []"
            :colors="[BAR_COLOR]"
            :label="`Clics diarios de ${selectedProvider ?? 'proveedor'}`"
          />
        </div>
      </UCard>
    </div>

    <UCard id="endpoints" class="scroll-mt-20">
      <template #header>
        <div class="space-y-1">
          <h2 class="text-base font-semibold">Archivos JSON</h2>
          <p class="text-sm text-muted">
            Todos los datos de esta página están disponibles como JSON público, sin autenticación.
            Las fechas usan el formato <code>AAAAMMDD</code>. Se regeneran una vez por día; si los
            usás, citá a ComparaTasas.ar como fuente.
          </p>
        </div>
      </template>
      <OpenDataEndpointList />
    </UCard>

    <section
      class="mt-16 pt-12 border-t border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300"
    >
      <div class="max-w-4xl mx-auto space-y-4 text-sm leading-relaxed">
        <h2 class="text-2xl font-bold text-neutral-900 dark:text-white">Cómo leer estos datos</h2>
        <ul class="list-disc list-inside space-y-2">
          <li>
            <strong>Qué se cuenta:</strong> clics en enlaces que salen de Compara Tasas hacia el
            sitio de un proveedor. No mide aperturas de cuenta ni inversiones.
          </li>
          <li>
            <strong>Clics históricos:</strong> los eventos más antiguos no informaban la categoría
            del producto; para ellos la categoría se infiere a partir del proveedor.
          </li>
          <li>
            <strong>Proveedores:</strong> cada URL de destino se asocia a un nombre. Algunas URLs
            (por ejemplo, enlaces acortados) no se pueden atribuir a una entidad y aparecen con el
            nombre del dominio.
          </li>
          <li>
            <strong>Actualización:</strong> los datos se sincronizan una vez por día desde Google
            Analytics, por lo que el último día puede figurar incompleto.
          </li>
        </ul>
        <p>
          ¿Querés saber cómo calculamos las tasas? Mirá la
          <NuxtLink to="/metodologia" class="underline">metodología</NuxtLink>.
        </p>
      </div>
    </section>
  </div>
</template>
