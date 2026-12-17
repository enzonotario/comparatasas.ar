<script setup lang="ts">
import type { TabsItem } from '@nuxt/ui'
import OpenDataDailyBarChart from '~/components/charts/OpenDataDailyBarChart.vue'
import OpenDataMultiLineChart from '~/components/charts/OpenDataMultiLineChart.vue'
import OpenDataTrafficSection from '~/components/OpenDataTrafficSection.vue'
import OpenDataPeriodSelector from '~/components/OpenDataPeriodSelector.vue'
import FciMarketDonutChart from '~/components/funds/market/FciMarketDonutChart.vue'
import {
  useOpenDataAnalytics,
  useOpenDataPeriodQuery,
  useOpenDataProviderTrend,
  useOpenDataTraffic,
} from '~/composables/useOpenDataAnalytics'
import { useOpenDataScrollSpy } from '~/composables/useOpenDataDashboard'
import { findWindow, type TrafficSummary } from '~/lib/open-data-traffic'
import {
  clickSeries,
  clicksPer100Sessions,
  clicksPerSessionsSeries,
  deltaLabel,
  KPI_COLORS,
  kpiTrend,
  periodDelta,
  TRAFFIC_METRICS,
  trafficSeries,
  type TrafficMetric,
} from '~/lib/open-data-kpi-trends'
import OpenDataKpiCard, { type OpenDataKpi } from '~/components/open-data/OpenDataKpiCard.vue'
import {
  clickWindowView,
  openDataPeriodDays,
  ymdRangeDays,
  type ClicksByWindow,
} from '~/lib/open-data-periods'
import type { OpenDataRankedItem } from '~/components/OpenDataRankedList.vue'
import { jsonLdScript, sitePublisher } from '~/lib/json-ld'
import { buildOpenDataOgSnapshot } from '~/utils/og-data'
import {
  OPEN_DATA_ALL_CATEGORIES_ICON_FILE,
  OPEN_DATA_FALLBACK_CATEGORY_ICON,
  openDataCategoryIconUrl,
  openDataProviderAvatar,
} from '~/lib/open-data-icons'
import { categoryIconUrl } from '~/lib/category-icon-url'
import { analyticsSectionIcon } from '~/lib/analytics-categories'
import {
  aggregateProviderComparison,
  buildDailyCategorySeries,
  buildDailyEventSeries,
  buildSectionTotals,
  mergeSectionProviders,
  toDailySectionRows,
  assignSeriesColors,
  buildProviderTrendComparison,
  defaultComparisonProviders,
  PROVIDER_COMPARISON_MAX,
  clickSourceLabel,
  EVENT_TYPE_ORDER,
  eventTypeLabel,
  mergeEventTypeTotals,
  formatYmd,
  OPEN_DATA_ENDPOINTS,
  openDataEndpointPath,
  openDataEndpointUrl,
} from '~/lib/open-data-analytics'

const PAGE_URL = 'https://comparatasas.ar/datos-abiertos'
const PAGE_DESCRIPTION =
  'Estadísticas públicas de Compara Tasas: visitas al sitio y clics hacia bancos, billeteras, brokers y otros proveedores, por día, sección y proveedor. Se actualizan todos los días.'

definePageMeta({
  layout: 'datos-abiertos',
})

useSeoMeta({
  title: 'Datos Abiertos: visitas y clics a bancos, billeteras y brokers',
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
      name: 'Estadísticas públicas de Compara Tasas: visitas y clics salientes',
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

/**
 * OG data is read during SSR/prerender from the same static JSON the dashboard
 * loads on the client. Same-origin first (Nitro serves `public/`); the live site
 * as a fallback for runtimes without local static assets. Any failure renders
 * the static branded card.
 */
async function fetchOgAnalyticsFile<T>(file: string): Promise<T | null> {
  try {
    return await $fetch<T>(openDataEndpointPath(file))
  } catch {
    try {
      return await $fetch<T>(openDataEndpointUrl(file))
    } catch {
      return null
    }
  }
}

const { data: ogSnapshot } = await useAsyncData('og-datos-abiertos', async () => {
  const [trafficSummary, clicksByWindow] = await Promise.all([
    fetchOgAnalyticsFile<TrafficSummary>('traffic-summary.json'),
    fetchOgAnalyticsFile<ClicksByWindow>('clicks-by-window.json'),
  ])
  return buildOpenDataOgSnapshot(trafficSummary, clicksByWindow, { windowKey: '30d' })
})

defineOgImage('DatosAbiertos.takumi', {
  title: 'Datos Abiertos',
  subtitle: 'Visitas al sitio y clics a bancos, billeteras y brokers, actualizados a diario.',
  range: ogSnapshot.value?.range,
  kpis: ogSnapshot.value?.kpis,
  providers: ogSnapshot.value?.providers,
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

const generatedAt = computed(() => {
  const value = data.value?.summary.generated_at
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : dateTimeFormat.format(date)
})

// Global period of the dashboard (visits and clicks), kept in the URL (`?periodo=90d`).
const period = useOpenDataPeriodQuery('periodo')
const clicksView = computed(() => clickWindowView(data.value?.byWindow, period.value))

const traffic = useOpenDataTraffic()
const trafficWindow = computed(() => findWindow(traffic.data.value?.summary, period.value))

/** Both windows end on the last complete day; visits and clicks share the range. */
const periodRange = computed(() => {
  const window = trafficWindow.value ?? clicksView.value?.window
  return window ? `${formatYmd(window.start_date)} al ${formatYmd(window.end_date)}` : null
})

/** Scroll offset for anchors: below the sticky header on mobile, inside the panel on desktop. */
const ANCHOR = 'scroll-mt-32 lg:scroll-mt-4'

useOpenDataScrollSpy()

/** Totals of the selected period (or all time without per-period data). */
const clicksSummary = computed(() => {
  const window = clicksView.value?.window
  if (window) {
    return {
      total_clicks: window.total_clicks,
      unique_providers: window.unique_providers,
      days_tracked: window.days_tracked,
      first_date: window.start_date,
      last_date: window.end_date,
      by_event_type: window.by_event_type,
    }
  }
  return data.value?.summary ?? null
})

const dailyTrendRows = computed(() => clicksView.value?.dailyTrend ?? data.value?.dailyTrend ?? [])
const dailyCategoryRows = computed(
  () => clicksView.value?.dailyTrendByCategory ?? data.value?.dailyTrendByCategory ?? [],
)
const clicksByCategoryRows = computed(
  () => clicksView.value?.window.clicks_by_category ?? data.value?.clicksByCategory ?? [],
)
const providersByCategory = computed(
  () => clicksView.value?.window.top_providers_by_category ?? data.value?.topProvidersByCategory,
)

// Clicks section: what the overview does not show already (clicks and providers are there).
const kpis = computed<OpenDataKpi[]>(() => {
  const summary = clicksSummary.value
  if (!summary) return []
  const perDay = summary.days_tracked > 0 ? summary.total_clicks / summary.days_tracked : 0
  const items: OpenDataKpi[] = [
    {
      label: 'Promedio diario',
      value: decimalFormat.format(perDay),
      hint: 'Clics por día registrado',
      icon: 'i-lucide-activity',
      color: KPI_COLORS.clicks,
    },
  ]
  const events = clicksView.value?.window.total_events
  if (events != null) {
    items.push({
      label: 'Eventos registrados',
      value: formatNumber(events),
      hint: 'Antes de quitar duplicados',
      icon: 'i-lucide-list',
      color: KPI_COLORS.clicks,
    })
  }
  items.push({
    label: 'Días con datos',
    value: formatNumber(summary.days_tracked),
    hint: `${formatYmd(summary.first_date)} → ${formatYmd(summary.last_date)}`,
    icon: 'i-lucide-calendar-days',
    color: KPI_COLORS.clicks,
  })
  return items
})

// Overview: the key numbers of both sections for the period.
const overviewKpis = computed<OpenDataKpi[]>(() => {
  const visits = trafficWindow.value
  const clicks = clicksSummary.value
  const clickWindow = clicksView.value?.window
  const byWindow = data.value?.byWindow
  const p = period.value
  const vs = deltaLabel(p)
  const sessionsSeries = visits
    ? trafficSeries(
        p,
        visits,
        traffic.data.value?.daily ?? [],
        traffic.data.value?.monthly ?? [],
        TRAFFIC_METRICS.sessions,
      )
    : null
  const visitsTrend = (metric: TrafficMetric, noun: string) =>
    visits
      ? kpiTrend(
          trafficSeries(
            p,
            visits,
            traffic.data.value?.daily ?? [],
            traffic.data.value?.monthly ?? [],
            metric,
          ),
          noun,
          formatNumber,
        )
      : null
  const clicksSeries = clickWindow ? clickSeries(p, byWindow, (bucket) => bucket.total) : null

  const items: OpenDataKpi[] = []
  if (visits) {
    items.push(
      {
        label: 'Usuarios únicos',
        value: formatNumber(visits.active_users),
        hint: 'Calculados por GA para el período',
        icon: 'i-lucide-users',
        color: KPI_COLORS.users,
        // Daily users are unique per day only: the line is a daily series, not the total.
        trend: visitsTrend(TRAFFIC_METRICS.activeUsers, 'Usuarios únicos'),
        delta: periodDelta(p, visits.active_users, visits.previous?.active_users),
        deltaLabel: vs,
      },
      {
        label: 'Sesiones',
        value: formatNumber(visits.sessions),
        hint: `${percentFormat.format(visits.engagement_rate)} con interacción`,
        icon: 'i-lucide-log-in',
        color: KPI_COLORS.sessions,
        trend: visitsTrend(TRAFFIC_METRICS.sessions, 'Sesiones'),
        delta: periodDelta(p, visits.sessions, visits.previous?.sessions),
        deltaLabel: vs,
      },
      {
        label: 'Páginas vistas',
        value: formatNumber(visits.page_views),
        hint: `${decimalFormat.format(visits.pages_per_session)} por sesión`,
        icon: 'i-lucide-eye',
        color: KPI_COLORS.pageViews,
        trend: visitsTrend(TRAFFIC_METRICS.pageViews, 'Páginas vistas'),
        delta: periodDelta(p, visits.page_views, visits.previous?.page_views),
        deltaLabel: vs,
      },
    )
  }
  if (clicks) {
    items.push(
      {
        label: 'Clics salientes',
        value: formatNumber(clicks.total_clicks),
        hint: 'Sin duplicar eventos',
        icon: 'i-lucide-mouse-pointer-click',
        color: KPI_COLORS.clicks,
        trend: kpiTrend(clicksSeries, 'Clics', formatNumber),
        delta: periodDelta(p, clickWindow?.total_clicks, clickWindow?.previous?.total_clicks),
        deltaLabel: vs,
      },
      {
        label: 'Proveedores',
        value: formatNumber(clicks.unique_providers),
        hint: 'Con al menos un clic',
        icon: 'i-lucide-building-2',
        color: KPI_COLORS.providers,
        trend: clickWindow
          ? kpiTrend(
              clickSeries(p, byWindow, (bucket) => bucket.providers),
              'Proveedores',
              formatNumber,
            )
          : null,
        delta: periodDelta(
          p,
          clickWindow?.unique_providers,
          clickWindow?.previous?.unique_providers,
        ),
        deltaLabel: vs,
      },
    )
  }
  if (visits && clicks && clickWindow && visits.sessions > 0) {
    items.push({
      label: 'Clics cada 100 sesiones',
      value: decimalFormat.format((clicks.total_clicks / visits.sessions) * 100),
      hint: 'Clics salientes / sesiones',
      icon: 'i-lucide-percent',
      color: KPI_COLORS.ratio,
      trend: sessionsSeries
        ? kpiTrend(
            clicksPerSessionsSeries(clicksSeries, sessionsSeries),
            'Clics cada 100 sesiones',
            (value) => decimalFormat.format(value),
          )
        : null,
      delta: periodDelta(
        p,
        clicksPer100Sessions(clickWindow.total_clicks, visits.sessions),
        clicksPer100Sessions(clickWindow.previous?.total_clicks, visits.previous?.sessions),
      ),
      deltaLabel: vs,
    })
  }
  return items
})

// Daily trend
type TrendMode = 'evento' | 'seccion' | 'categoria'
const trendMode = ref<TrendMode>('evento')
const trendTabs: TabsItem[] = [
  { label: 'Por origen', value: 'evento' },
  { label: 'Por sección', value: 'seccion' },
  { label: 'Por categoría', value: 'categoria' },
]

const eventSeries = computed(() => buildDailyEventSeries(dailyTrendRows.value))
const categorySeries = computed(() =>
  buildDailyCategorySeries(dailyCategoryRows.value, CATEGORY_COLORS.length),
)

const sectionSeries = computed(() =>
  buildDailyCategorySeries(toDailySectionRows(dailyCategoryRows.value), CATEGORY_COLORS.length),
)

const trendChart = computed(() => {
  if (trendMode.value !== 'evento') {
    const { points, series } =
      trendMode.value === 'seccion' ? sectionSeries.value : categorySeries.value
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

function sectionIcon(section: string) {
  const file = analyticsSectionIcon(section)
  return file ? categoryIconUrl(file, iconVersions[file]) : OPEN_DATA_FALLBACK_CATEGORY_ICON
}

const sectionTotals = computed(() =>
  buildSectionTotals(clicksByCategoryRows.value, providersByCategory.value),
)

const sectionItems = computed<OpenDataRankedItem[]>(() =>
  sectionTotals.value.map((row) => ({
    key: row.section,
    label: row.label,
    value: row.total,
    image: sectionIcon(row.section),
    hint: `${formatNumber(row.providerCount)} prov.`,
    children: row.categories.map((item) => ({
      key: item.category,
      label: item.category,
      value: item.total,
    })),
  })),
)

// Event types
const eventTypeRows = computed(() => {
  const summary = clicksSummary.value
  if (!summary) return []
  const byEventType = mergeEventTypeTotals(summary.by_event_type)
  const total = byEventType.reduce((sum, row) => sum + row.total_clicks, 0)
  const order = EVENT_TYPE_ORDER as readonly string[]
  return byEventType
    .sort((a, b) => order.indexOf(a.event_type) - order.indexOf(b.event_type))
    .map((row, index) => ({
      key: row.event_type,
      label: eventTypeLabel(row.event_type),
      clicks: row.total_clicks,
      share: total > 0 ? row.total_clicks / total : 0,
      color: EVENT_TYPE_COLORS[index] ?? REST_COLOR,
    }))
})

// Providers and active days per event type exist only for all time.
const eventTypeDetails = computed(() => {
  const stats = data.value?.eventTypeStats
  if (!stats || (clicksView.value && period.value !== 'all'))
    return new Map<string, { providers: number; days: number }>()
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

// Filter values: `section:<key>` (providers merged across its categories) or
// `category:<name>` (secondary level, only for sections with several categories).
const selectedCategoryAvatar = computed(() => {
  const value = selectedCategory.value
  let src = allCategoriesIcon
  if (value.startsWith('section:')) src = sectionIcon(value.slice('section:'.length))
  else if (value.startsWith('category:')) src = categoryIcon(value.slice('category:'.length))
  return { src, alt: '' }
})

const categoryOptions = computed(() => [
  {
    label: 'Todas las secciones',
    value: ALL_CATEGORIES,
    avatar: { src: allCategoriesIcon, alt: '' },
  },
  ...sectionTotals.value.flatMap((row) => [
    {
      label: row.label,
      value: `section:${row.section}`,
      avatar: { src: sectionIcon(row.section), alt: '' },
    },
    ...(row.categories.length > 1
      ? row.categories.map((item) => ({
          label: `${row.label} › ${item.category}`,
          value: `category:${item.category}`,
          avatar: { src: categoryIcon(item.category), alt: '' },
        }))
      : []),
  ]),
])

const topProviderRows = computed(() => {
  if (!data.value) return []
  const value = selectedCategory.value
  if (value.startsWith('section:')) {
    return mergeSectionProviders(
      providersByCategory.value ?? {},
      value.slice('section:'.length),
    ).slice(0, 10)
  }
  if (value.startsWith('category:')) {
    return (providersByCategory.value?.[value.slice('category:'.length)] ?? []).slice(0, 10)
  }
  return (clicksView.value?.window.top_providers ?? data.value.topProviders).slice(0, 10)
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
  aggregateProviderComparison(
    clicksView.value?.window.provider_comparison ?? data.value?.providerComparison ?? [],
    15,
  ),
)

// Provider trend comparison (lazy)
/** Days shown by the provider chart: the selected period (90 days without per-period data). */
const trendDays = computed(() => {
  const window = clicksView.value?.window
  if (!window) return 90
  return openDataPeriodDays(period.value) ?? ymdRangeDays(window.start_date, window.end_date)
})
const selectedProviders = ref<string[]>([])
const providerColors = ref<Record<string, string>>({})

watch(
  () => providerTrend.rows.value,
  (rows) => {
    if (rows && !selectedProviders.value.length) {
      selectedProviders.value = defaultComparisonProviders(rows, undefined, trendDays.value)
    }
  },
  { immediate: true },
)

watch(
  selectedProviders,
  (providers) => {
    if (providers.length > PROVIDER_COMPARISON_MAX) {
      selectedProviders.value = providers.slice(0, PROVIDER_COMPARISON_MAX)
      return
    }
    providerColors.value = assignSeriesColors(providers, providerColors.value)
  },
  { immediate: true },
)

const comparisonFull = computed(() => selectedProviders.value.length >= PROVIDER_COMPARISON_MAX)

// Built only once the series is requested: ~640 providers each resolve a logo.
const providerOptions = computed(() => {
  const rows = providerTrend.rows.value
  if (!rows) return []
  const selected = new Set(selectedProviders.value)
  // Only providers present in the trend file (it leaves friendly pages out).
  const inTrend = new Set(rows.map((row) => row.provider))
  return (data.value?.clicksByProvider ?? [])
    .filter((row) => inTrend.has(row.provider))
    .map((row) => ({
      label: row.provider,
      value: row.provider,
      avatar: openDataProviderAvatar(row.provider),
      disabled: comparisonFull.value && !selected.has(row.provider),
    }))
})

const providerTrendSeries = computed(() => {
  const rows = providerTrend.rows.value
  if (!rows || !selectedProviders.value.length) return []
  return buildProviderTrendComparison(rows, selectedProviders.value, trendDays.value)
})

// Fetch the full series once, shortly before the card scrolls into view.
const providerTrendCard = useTemplateRef<HTMLElement>('providerTrendCard')
const { stop: stopProviderTrendObserver } = useIntersectionObserver(
  providerTrendCard,
  ([entry]) => {
    if (!entry?.isIntersecting) return
    stopProviderTrendObserver()
    void providerTrend.load()
  },
  { rootMargin: '200px' },
)

function removeProvider(provider: string) {
  selectedProviders.value = selectedProviders.value.filter((item) => item !== provider)
}
</script>

<template>
  <UDashboardPanel
    id="datos-abiertos"
    class="max-lg:h-auto max-lg:min-h-0 lg:h-full lg:min-h-0"
    :ui="{
      root: 'max-lg:!min-h-0 max-lg:h-auto lg:h-full lg:max-h-full lg:!min-h-0 lg:!overflow-hidden lg:!shrink',
    }"
  >
    <UDashboardNavbar
      title="Datos Abiertos"
      class="shrink-0"
      :ui="{
        root: 'max-lg:sticky max-lg:top-[var(--ui-header-height)] max-lg:z-40 max-lg:bg-default/95 max-lg:backdrop-blur-md',
        title: 'max-sm:hidden',
      }"
    >
      <template #right>
        <OpenDataPeriodSelector
          v-model="period"
          :range="periodRange"
          label="Período de las estadísticas"
          inline
        />
      </template>
    </UDashboardNavbar>

    <div
      class="flex min-h-0 flex-1 flex-col gap-6 p-3 *:shrink-0 sm:p-4 max-lg:flex-none max-lg:overflow-visible lg:overflow-y-auto"
    >
      <section id="resumen" class="space-y-3" :class="ANCHOR">
        <div class="space-y-1">
          <h2 class="text-xl font-semibold text-highlighted">Resumen</h2>
          <p class="text-sm text-muted">
            Las estadísticas públicas de Compara Tasas: cuántas personas visitan el sitio y cuántas
            hacen clic hacia un banco, una billetera, un broker u otro proveedor. Los datos vienen
            de Google Analytics y se muestran solo de forma agregada, sin datos personales.
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <UBadge v-if="periodRange" color="neutral" variant="subtle" icon="i-lucide-calendar">
            {{ periodRange }}
          </UBadge>
          <UBadge color="success" variant="subtle" icon="i-lucide-refresh-cw">
            Se actualiza todos los días
          </UBadge>
          <UBadge v-if="generatedAt" color="neutral" variant="subtle" icon="i-lucide-clock">
            Última generación: {{ generatedAt }}
          </UBadge>
        </div>
        <div
          v-if="overviewKpis.length"
          class="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6"
        >
          <OpenDataKpiCard v-for="kpi in overviewKpis" :key="kpi.label" :kpi="kpi" />
        </div>
      </section>

      <OpenDataTrafficSection :period="period" />

      <h2 id="clics" class="text-xl font-semibold text-highlighted" :class="ANCHOR">
        Clics salientes
      </h2>

      <FundsLoading v-if="loading && !data" />

      <UAlert
        v-else-if="error && !data"
        color="error"
        variant="soft"
        icon="i-lucide-triangle-alert"
        title="No se pudieron cargar los datos"
        description="Probá de nuevo en unos instantes."
        :actions="[
          { label: 'Reintentar', color: 'neutral', variant: 'outline', onClick: () => refresh() },
        ]"
      />

      <div v-else-if="data" class="space-y-4">
        <div class="grid grid-cols-2 gap-2 lg:grid-cols-3">
          <OpenDataKpiCard v-for="kpi in kpis" :key="kpi.label" :kpi="kpi" />
        </div>

        <UCard id="clics-por-dia" :class="ANCHOR">
          <template #header>
            <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 class="text-base font-semibold">Clics por día</h2>
                <p class="text-sm text-muted">
                  Clics de cada día del período, o de cada mes con «Todo».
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
            :granularity="clicksView?.granularity ?? 'day'"
            :label="
              trendMode === 'seccion'
                ? 'Clics por día y sección'
                : trendMode === 'categoria'
                  ? 'Clics por día y categoría'
                  : 'Clics por día según su origen'
            "
          />
        </UCard>

        <div class="grid gap-4 xl:grid-cols-2">
          <UCard id="clics-por-seccion" :class="ANCHOR">
            <template #header>
              <div>
                <h2 class="text-base font-semibold">Clics por sección</h2>
                <p class="text-sm text-muted">
                  Agrupados como en el menú del sitio, sin duplicar eventos. Abrí una sección para
                  ver sus categorías.
                </p>
              </div>
            </template>
            <OpenDataRankedList :items="sectionItems" label="Clics por sección" />
          </UCard>

          <UCard id="clics-eventos" :class="ANCHOR">
            <template #header>
              <div>
                <h2 class="text-base font-semibold">Tipos de evento</h2>
                <p class="text-sm text-muted">
                  El clic saliente automático de Google Analytics se registra junto con los clics a
                  proveedor, así que los eventos se superponen. Acá se
                  muestran sin deduplicar; el total del centro está deduplicado por día y proveedor.
                </p>
              </div>
            </template>
            <div class="grid gap-4 items-center md:grid-cols-[minmax(0,14rem)_1fr] xl:grid-cols-1">
              <FciMarketDonutChart
                :labels="eventTypeRows.map((row) => row.label)"
                :values="eventTypeRows.map((row) => row.clicks)"
                :colors="eventTypeRows.map((row) => row.color)"
                :center-label="formatNumber(clicksSummary?.total_clicks)"
                center-hint="clics sin duplicar"
                height-class="h-56 w-full"
                class="max-md:mx-auto"
              />
              <ul class="space-y-3 min-w-0">
                <li v-for="row in eventTypeRows" :key="row.key" class="min-w-0">
                  <div class="flex items-center justify-between gap-3 text-sm">
                    <span class="flex items-center gap-2 min-w-0">
                      <span
                        class="size-2 rounded-full shrink-0"
                        :style="{ background: row.color }"
                      />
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

        <UCard id="clics-proveedores" :class="ANCHOR">
          <template #header>
            <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 class="text-base font-semibold">Proveedores con más clics</h2>
                <p class="text-sm text-muted">
                  Top 10, en total, por sección o por categoría. En una sección, cada proveedor
                  aparece una vez con la suma de sus categorías.
                </p>
              </div>
              <USelect
                v-model="selectedCategory"
                :items="categoryOptions"
                :avatar="selectedCategoryAvatar"
                size="sm"
                class="w-full sm:w-60"
                aria-label="Filtrar por sección o categoría"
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

        <UCard id="clics-comparacion" :class="ANCHOR">
          <template #header>
            <div>
              <h2 class="text-base font-semibold">Comparación por tipo de evento</h2>
              <p class="text-sm text-muted">
                Los 15 proveedores con más clics, sin duplicar. «Solo automático de GA» son los
                clics que Google Analytics registró sin un evento propio del sitio (por ejemplo,
                desde versiones anteriores de la app).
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
                    {{ clickSourceLabel(type) }}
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

        <div id="clics-evolucion" ref="providerTrendCard" :class="ANCHOR">
          <UCard>
            <template #header>
              <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 class="text-base font-semibold">Evolución por proveedor</h2>
                  <p class="text-sm text-muted">
                    Compará los clics diarios de hasta {{ PROVIDER_COMPARISON_MAX }} proveedores en
                    los últimos {{ trendDays }} días con datos.
                  </p>
                </div>
                <USelectMenu
                  v-if="providerTrend.rows.value"
                  v-model="selectedProviders"
                  :items="providerOptions"
                  value-key="value"
                  multiple
                  :search-input="{ placeholder: 'Buscar proveedor…' }"
                  virtualize
                  icon="i-lucide-users"
                  size="sm"
                  class="w-full sm:w-64"
                  :ui="{ item: 'data-disabled:cursor-not-allowed data-disabled:opacity-40' }"
                  aria-label="Elegir proveedores para comparar"
                >
                  <span class="truncate">
                    {{ selectedProviders.length }} de {{ PROVIDER_COMPARISON_MAX }} proveedores
                  </span>
                </USelectMenu>
              </div>
            </template>

            <div
              v-if="providerTrend.error.value && !providerTrend.rows.value"
              class="flex flex-col items-center gap-3 py-10"
            >
              <p class="text-center text-sm text-muted">
                No se pudo cargar la evolución por proveedor.
              </p>
              <UButton
                :loading="providerTrend.loading.value"
                icon="i-lucide-refresh-cw"
                color="neutral"
                variant="outline"
                @click="providerTrend.load()"
              >
                Reintentar
              </UButton>
            </div>

            <div
              v-else-if="!providerTrend.rows.value"
              class="space-y-3"
              role="status"
              aria-label="Cargando evolución por proveedor"
            >
              <div class="flex flex-wrap gap-2">
                <USkeleton v-for="n in 3" :key="n" class="h-8 w-40 rounded-full" />
              </div>
              <USkeleton class="h-80 w-full" />
            </div>

            <div v-else class="space-y-3">
              <ul class="flex flex-wrap gap-2" aria-label="Proveedores seleccionados">
                <li
                  v-for="item in providerTrendSeries"
                  :key="item.provider"
                  class="flex min-w-0 max-w-full items-center gap-2 rounded-full border border-default bg-elevated/40 py-1 pl-1 pr-1.5 text-sm"
                >
                  <UAvatar
                    v-bind="openDataProviderAvatar(item.provider)"
                    size="xs"
                    referrerpolicy="no-referrer"
                    :ui="{ image: 'object-contain bg-white' }"
                    class="size-6 shrink-0"
                  />
                  <span
                    class="h-0.5 w-4 shrink-0 rounded-full"
                    :style="{ background: providerColors[item.provider] }"
                    aria-hidden="true"
                  />
                  <span class="min-w-0 truncate font-medium text-highlighted">{{
                    item.provider
                  }}</span>
                  <span class="shrink-0 tabular-nums text-muted">{{
                    formatNumber(item.total)
                  }}</span>
                  <UButton
                    icon="i-lucide-x"
                    size="xs"
                    color="neutral"
                    variant="ghost"
                    class="shrink-0 rounded-full"
                    :aria-label="`Quitar ${item.provider}`"
                    @click="removeProvider(item.provider)"
                  />
                </li>
              </ul>
              <p class="text-xs text-muted">
                Total de clics de cada proveedor en el período.
                <template v-if="comparisonFull">
                  Llegaste al máximo de {{ PROVIDER_COMPARISON_MAX }}: quitá uno para sumar otro.
                </template>
              </p>
              <OpenDataMultiLineChart
                :series="providerTrendSeries"
                :colors="providerColors"
                label="Clics diarios por proveedor"
              />
            </div>
          </UCard>
        </div>
      </div>

      <UCard id="datos" :class="ANCHOR">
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

      <UCard id="como-leer" :class="ANCHOR">
        <template #header>
          <h2 class="text-base font-semibold">Cómo leer estos datos</h2>
        </template>
        <div class="space-y-4 text-sm leading-relaxed text-toned">
          <ul class="list-disc list-inside space-y-2">
            <li>
              <strong>Qué se cuenta:</strong> clics en enlaces que salen de Compara Tasas hacia el
              sitio de un proveedor. No mide aperturas de cuenta ni inversiones.
            </li>
            <li>
              <strong>Eventos y duplicados:</strong> Google Analytics registra automáticamente cada
              clic saliente (<code>click</code>) y el sitio además envía su propio evento
              (<code>provider_click</code>; los clics a sponsors cuentan como clics a proveedor),
              por lo que un mismo clic puede contarse dos veces. Los totales toman, para cada día y
              proveedor (y página, cuando se conoce), el mayor entre los clics automáticos y la suma
              de los eventos propios.
            </li>
            <li>
              <strong>Categorías:</strong> los eventos propios informan la categoría del producto.
              Para los clics que solo registró Google Analytics (por ejemplo, antes de que
              existieran esos eventos) la categoría se infiere a partir de la página donde ocurrió
              el clic, cuando se conoce, o del proveedor.
            </li>
            <li>
              <strong>Proveedores:</strong> cada URL de destino se asocia a un nombre, incluidos los
              enlaces acortados que el sitio usaba antes. Las URLs que no corresponden a una entidad
              conocida aparecen con el nombre del dominio.
            </li>
            <li>
              <strong>Solo el sitio publicado:</strong> desde diciembre de 2026 las visitas y los
              clics excluyen el tráfico de entornos de desarrollo y de vistas previas: solo cuentan
              las visitas a comparatasas.ar. Los datos anteriores pueden incluir algo de ese
              tráfico.
            </li>
            <li>
              <strong>Ubicación y horario:</strong> el país y la provincia son aproximados (Google
              Analytics los estima a partir de la conexión) y las horas son de Argentina.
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
      </UCard>

      <OpinaPageFeedback class="mx-auto w-full max-w-xl" />
    </div>
  </UDashboardPanel>
</template>
