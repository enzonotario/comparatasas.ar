import {
  openDataEndpointPath,
  type AnalyticsSummary,
  type CategoryTotal,
  type DailyCategoryRow,
  type DailyTrendRow,
  type EventTypeStats,
  type ProviderComparisonRow,
  type ProviderTotal,
  type ProviderTrendRow,
  type TopProvider,
  type TopProvidersByCategory,
} from '~/lib/open-data-analytics'

export interface OpenDataAnalytics {
  summary: AnalyticsSummary
  dailyTrend: DailyTrendRow[]
  dailyTrendByCategory: DailyCategoryRow[]
  clicksByCategory: CategoryTotal[]
  clicksByProvider: ProviderTotal[]
  eventTypeStats: EventTypeStats
  providerComparison: ProviderComparisonRow[]
  topProviders: TopProvider[]
  topProvidersByCategory: TopProvidersByCategory
}

function fetchAnalyticsFile<T>(file: string) {
  return $fetch<T>(openDataEndpointPath(file))
}

/**
 * Fetches the static analytics JSON on the client so a prerendered page never
 * ships stale numbers: the files are refreshed daily, independently of deploys.
 * `provider-trend.json` (~1 MB) is excluded and loaded on demand.
 */
export function useOpenDataAnalytics() {
  const { data, status, error, refresh } = useAsyncData(
    'open-data-analytics',
    async (): Promise<OpenDataAnalytics> => {
      const [
        summary,
        dailyTrend,
        dailyTrendByCategory,
        clicksByCategory,
        clicksByProvider,
        eventTypeStats,
        providerComparison,
        topProviders,
        topProvidersByCategory,
      ] = await Promise.all([
        fetchAnalyticsFile<AnalyticsSummary>('summary.json'),
        fetchAnalyticsFile<DailyTrendRow[]>('daily-trend.json'),
        fetchAnalyticsFile<DailyCategoryRow[]>('daily-trend-by-category.json'),
        fetchAnalyticsFile<CategoryTotal[]>('clicks-by-category.json'),
        fetchAnalyticsFile<ProviderTotal[]>('clicks-by-provider.json'),
        fetchAnalyticsFile<EventTypeStats>('event-type-stats.json'),
        fetchAnalyticsFile<ProviderComparisonRow[]>('provider-comparison.json'),
        fetchAnalyticsFile<TopProvider[]>('top-providers.json'),
        fetchAnalyticsFile<TopProvidersByCategory>('top-providers-by-category.json'),
      ])
      return {
        summary,
        dailyTrend,
        dailyTrendByCategory,
        clicksByCategory,
        clicksByProvider,
        eventTypeStats,
        providerComparison,
        topProviders,
        topProvidersByCategory,
      }
    },
    { server: false, lazy: true },
  )

  const loading = computed(() => status.value === 'idle' || status.value === 'pending')

  return { data, loading, error, refresh }
}

/** On-demand loader for the heavy per-provider daily series. */
export function useOpenDataProviderTrend() {
  const rows = shallowRef<ProviderTrendRow[] | null>(null)
  const loading = ref(false)
  const error = ref<unknown>(null)

  async function load() {
    if (rows.value || loading.value) return
    loading.value = true
    error.value = null
    try {
      rows.value = await fetchAnalyticsFile<ProviderTrendRow[]>('provider-trend.json')
    } catch (err) {
      error.value = err
    } finally {
      loading.value = false
    }
  }

  return { rows, loading, error, load }
}
