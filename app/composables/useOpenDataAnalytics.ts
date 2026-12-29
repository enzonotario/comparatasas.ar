import {
  openDataEndpointPath,
  type AnalyticsSummary,
  type CategoryTotal,
  type DailyCategoryRow,
  type DailyTrendRow,
  type ProviderTotal,
  type ProviderTrendRow,
  type TopProvider,
  type TopProvidersByCategory,
} from '~/lib/open-data-analytics'
import type {
  TrafficBreakdown,
  TrafficDailyRow,
  TrafficGeo,
  TrafficHours,
  TrafficLandingPages,
  TrafficMonthlyRow,
  TrafficPages,
  TrafficSections,
  TrafficSummary,
  Windowed,
} from '~/lib/open-data-traffic'
import {
  DEFAULT_OPEN_DATA_PERIOD,
  parseOpenDataPeriod,
  type ClicksByWindow,
  type OpenDataPeriod,
} from '~/lib/open-data-periods'
import {
  GUIDE_USAGE_FILE,
  isGuideUsageFile,
  visibleGuideUsage,
  type GuideUsageFile,
} from '~/lib/open-data-guide'

export interface OpenDataAnalytics {
  summary: AnalyticsSummary
  dailyTrend: DailyTrendRow[]
  dailyTrendByCategory: DailyCategoryRow[]
  clicksByCategory: CategoryTotal[]
  clicksByProvider: ProviderTotal[]
  topProviders: TopProvider[]
  topProvidersByCategory: TopProvidersByCategory
  /** Per-period aggregates; null until the generator publishes `clicks-by-window.json`. */
  byWindow: ClicksByWindow | null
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
        topProviders,
        topProvidersByCategory,
        byWindow,
      ] = await Promise.all([
        fetchAnalyticsFile<AnalyticsSummary>('summary.json'),
        fetchAnalyticsFile<DailyTrendRow[]>('daily-trend.json'),
        fetchAnalyticsFile<DailyCategoryRow[]>('daily-trend-by-category.json'),
        fetchAnalyticsFile<CategoryTotal[]>('clicks-by-category.json'),
        fetchAnalyticsFile<ProviderTotal[]>('clicks-by-provider.json'),
        fetchAnalyticsFile<TopProvider[]>('top-providers.json'),
        fetchAnalyticsFile<TopProvidersByCategory>('top-providers-by-category.json'),
        fetchOptionalFile<ClicksByWindow>('clicks-by-window.json', isObject),
      ])
      return {
        summary,
        dailyTrend,
        dailyTrendByCategory,
        clicksByCategory,
        clicksByProvider,
        topProviders,
        topProvidersByCategory,
        byWindow,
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

export interface OpenDataTraffic {
  summary: TrafficSummary | null
  daily: TrafficDailyRow[] | null
  monthly: TrafficMonthlyRow[] | null
  sections: Windowed<TrafficSections> | null
  pages: Windowed<TrafficPages> | null
  devices: Windowed<TrafficBreakdown> | null
  channels: Windowed<TrafficBreakdown> | null
  geo: Windowed<TrafficGeo> | null
  newReturning: Windowed<TrafficBreakdown> | null
  landingPages: Windowed<TrafficLandingPages> | null
  hours: Windowed<TrafficHours> | null
  os: Windowed<TrafficBreakdown> | null
}

/** Missing traffic files (before the first production sync) resolve to `null`. */
async function fetchOptionalFile<T>(file: string, isValid: (value: unknown) => boolean) {
  try {
    const value = await fetchAnalyticsFile<unknown>(file)
    return isValid(value) ? (value as T) : null
  } catch {
    return null
  }
}

const isObject = (value: unknown) =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * Site traffic files, fetched on the client like the click data. Each file is
 * optional; `hasData` is false until the traffic sync has run in production.
 */
export function useOpenDataTraffic() {
  const { data, status } = useAsyncData(
    'open-data-traffic',
    async (): Promise<OpenDataTraffic> => {
      const [
        summary,
        daily,
        monthly,
        sections,
        pages,
        devices,
        channels,
        geo,
        newReturning,
        landingPages,
        hours,
        os,
      ] = await Promise.all([
        fetchOptionalFile<TrafficSummary>('traffic-summary.json', isObject),
        fetchOptionalFile<TrafficDailyRow[]>('traffic-daily.json', Array.isArray),
        fetchOptionalFile<TrafficMonthlyRow[]>('traffic-monthly.json', Array.isArray),
        fetchOptionalFile<TrafficSections>('traffic-sections.json', isObject),
        fetchOptionalFile<TrafficPages>('traffic-pages.json', isObject),
        fetchOptionalFile<TrafficBreakdown>('traffic-devices.json', isObject),
        fetchOptionalFile<TrafficBreakdown>('traffic-channels.json', isObject),
        // Published from the next production sync on; null (card hidden) until then.
        fetchOptionalFile<TrafficGeo>('traffic-geo.json', isObject),
        fetchOptionalFile<TrafficBreakdown>('traffic-new-returning.json', isObject),
        fetchOptionalFile<TrafficLandingPages>('traffic-landing-pages.json', isObject),
        fetchOptionalFile<TrafficHours>('traffic-hours.json', isObject),
        fetchOptionalFile<TrafficBreakdown>('traffic-os.json', isObject),
      ])
      return {
        summary,
        daily,
        monthly,
        sections,
        pages,
        devices,
        channels,
        geo,
        newReturning,
        landingPages,
        hours,
        os,
      }
    },
    { server: false, lazy: true },
  )

  const loading = computed(() => status.value === 'idle' || status.value === 'pending')
  const hasData = computed(() =>
    Boolean(data.value && Object.values(data.value).some((value) => value !== null)),
  )

  return { data, loading, hasData }
}

/**
 * Optional page guide usage file, fetched once by the dashboard page. `usage` is the selected
 * period when it has enough opens, and null otherwise; the section and its sidebar entry both
 * follow it.
 */
export function useOpenDataGuide(options: { load?: boolean } = {}) {
  const data = useState<GuideUsageFile | null>('open-data-guide', () => null)
  if (options.load) {
    onMounted(async () => {
      data.value = await fetchOptionalFile<GuideUsageFile>(GUIDE_USAGE_FILE, isGuideUsageFile)
    })
  }
  const period = useOpenDataPeriodQuery('periodo')
  const usage = computed(() => visibleGuideUsage(data.value, period.value))
  return { data, usage }
}

/**
 * Selected period of a dashboard section, kept in the URL query (`?visitas=90d`) so links
 * are shareable. The default period is left out of the URL.
 */
export function useOpenDataPeriodQuery(key: string) {
  const route = useRoute()
  const router = useRouter()
  return computed<OpenDataPeriod>({
    get: () => parseOpenDataPeriod(route.query[key]),
    set: (value) => {
      void router.replace({
        query: { ...route.query, [key]: value === DEFAULT_OPEN_DATA_PERIOD ? undefined : value },
      })
    },
  })
}
