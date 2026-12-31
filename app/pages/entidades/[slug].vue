<script setup lang="ts">
import { trackedClickListeners } from '~/lib/tracked-click'
import { ANALYTICS_CATEGORY } from '~/lib/analytics-categories'
import { ENTITY_TYPE_LABELS, getEntityBySlug, getEntityLogo, getEntityUrl } from '~/lib/entities'
import AccountConditionsCard from '~/components/charts/AccountConditionsCard.vue'
import AccountHistoryPanel from '~/components/charts/AccountHistoryPanel.vue'
import {
  buildEntityDetailSections,
  type EntitiesResponse,
  type EntityDetailSection,
  type EntityProduct,
} from '~/lib/entities-products'
import {
  ENTITY_ACCOUNT_QUERY,
  ENTITY_SECTION_QUERY,
  isEntityDetailSectionKey,
} from '~/lib/entity-links'
import { fitPageTitle } from '~/lib/seo-title'

const route = useRoute()
const entity = getEntityBySlug(String(route.params.slug))

if (!entity) {
  throw createError({ statusCode: 404, statusMessage: 'Entidad no encontrada', fatal: true })
}

const { trackProviderClick } = useAnalytics()

const { data, status, error, refresh } = await useFetch<EntitiesResponse>('/api/entidades.json', {
  key: 'entidades',
})

const logo = getEntityLogo(entity)
const providerUrl = getEntityUrl(entity)
const typeLabel = ENTITY_TYPE_LABELS[entity.type]

// One card per comparison page/tab (e.g. PF tradicional vs UVA precancelable).
const summary = computed(() => data.value?.entities.find((item) => item.slug === entity.slug))
const detailSections = computed(() => buildEntityDetailSections(summary.value?.products ?? []))

function scrollToComparison() {
  document.getElementById('comparar')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function firstQueryValue(value: unknown): string | undefined {
  if (typeof value === 'string') return value
  if (Array.isArray(value) && typeof value[0] === 'string') return value[0]
  return undefined
}

// `?seccion=` comes from a product listing. Every section stays visible;
// only that section's details (e.g. account history) start expanded.
const activeSectionKey = computed(() => {
  const value = firstQueryValue(route.query[ENTITY_SECTION_QUERY])
  if (!isEntityDetailSectionKey(value)) return undefined
  return detailSections.value.some((section) => section.key === value) ? value : undefined
})
const activeAccountSlug = computed(() => firstQueryValue(route.query[ENTITY_ACCOUNT_QUERY]))

/** Details the user opened or closed by hand; the rest follow `?seccion=`. */
const detailToggles = ref<Record<string, boolean>>({})
/** Same, for the chart shared by the products of a section. */
const sectionChartToggles = ref<Record<string, boolean>>({})

watch(
  // Not the whole query: changing `?comparar=` must not close open details.
  () => [route.query[ENTITY_SECTION_QUERY], route.query[ENTITY_ACCOUNT_QUERY]].join('|'),
  () => {
    detailToggles.value = {}
    sectionChartToggles.value = {}
  },
)

onMounted(() => {
  if (!activeSectionKey.value) return
  document
    .getElementById(`seccion-${activeSectionKey.value}`)
    ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
})

/** Accounts of a section with rate and limit history. */
function historyAccounts(section: EntityDetailSection): { slug: string; name: string }[] {
  return section.products.flatMap((product) =>
    product.historySlug ? [{ slug: product.historySlug, name: product.product }] : [],
  )
}

/** Several accounts share one chart below the rows instead of one per row. */
function hasSharedChart(section: EntityDetailSection): boolean {
  return historyAccounts(section).length > 1
}

/** Account detail open by default: the one from `?cuenta=`, else the first with history. */
const defaultDetailSlug = computed(() => {
  const section = detailSections.value.find((item) => item.key === 'cuentas')
  if (activeSectionKey.value !== 'cuentas' || !section) return undefined
  const slugs = historyAccounts(section).map((account) => account.slug)
  const requested = activeAccountSlug.value
  return requested && slugs.includes(requested) ? requested : slugs[0]
})

function isDetailOpen(product: EntityProduct): boolean {
  if (!product.historySlug) return false
  return detailToggles.value[product.historySlug] ?? product.historySlug === defaultDetailSlug.value
}

function toggleDetail(product: EntityProduct) {
  if (!product.historySlug) return
  detailToggles.value[product.historySlug] = !isDetailOpen(product)
}

function isSectionChartOpen(section: EntityDetailSection): boolean {
  return sectionChartToggles.value[section.key] ?? activeSectionKey.value === section.key
}

function toggleSectionChart(section: EntityDetailSection) {
  sectionChartToggles.value[section.key] = !isSectionChartOpen(section)
}

function handleProviderClick() {
  if (!providerUrl) return
  trackProviderClick({
    providerName: entity!.name,
    providerUrl,
    section: 'entidades-detalle',
    contentType: ANALYTICS_CATEGORY.paginaEntidad,
  })
}

const seoTitle = fitPageTitle(`${entity.name}: tasas y productos`)
const seoDescription = `Cuentas, plazos fijos, fondos, comisiones, préstamos y más de ${entity.name} (${typeLabel.toLowerCase()}) en Argentina, con links a cada comparativa.`

useSeoMeta({
  title: seoTitle,
  description: seoDescription,
  ogTitle: seoTitle,
  ogDescription: seoDescription,
  twitterTitle: seoTitle,
  twitterDescription: seoDescription,
})

useHead({
  link: [{ rel: 'canonical', href: `https://comparatasas.ar/entidades/${entity.slug}` }],
})
</script>

<template>
  <div v-if="entity" class="space-y-6">
    <div class="flex items-center justify-between gap-4">
      <NuxtLink
        to="/entidades"
        class="flex items-center gap-2 text-neutral-600 transition-colors hover:text-primary-600 dark:text-neutral-400 dark:hover:text-primary-400"
      >
        <UIcon name="i-lucide-arrow-left" class="size-4" />
        <span>Todas las entidades</span>
      </NuxtLink>

      <div class="flex flex-wrap items-center justify-end gap-2">
        <UButton
          v-if="detailSections.length"
          color="neutral"
          variant="outline"
          icon="i-lucide-columns-3"
          label="Comparar"
          @click="scrollToComparison"
        />
        <UButton
          v-if="providerUrl"
          :to="providerUrl"
          external
          target="_blank"
          rel="noopener noreferrer"
          color="primary"
          icon="i-lucide-external-link"
          :label="`Ir a ${entity.name}`"
          v-on="trackedClickListeners(handleProviderClick)"
        />
      </div>
    </div>

    <div data-guide="entity-header" class="flex flex-wrap items-center gap-3 text-center">
      <UAvatar
        :src="logo"
        :alt="entity.name"
        referrerpolicy="no-referrer"
        :ui="{ image: 'object-contain', root: 'size-20' }"
      />
      <div class="flex flex-col items-start gap-3 text-center">
        <h1 class="text-3xl font-bold text-neutral-900 sm:text-4xl dark:text-white">
          {{ entity.name }}
        </h1>

        <div class="flex flex-wrap items-center gap-1.5">
          <UBadge color="neutral" variant="soft">{{ typeLabel }}</UBadge>
          <ProviderMcpBadge :names="[entity.slug, entity.name, ...entity.aliases]" />
        </div>
      </div>
    </div>

    <UAlert
      v-if="error"
      color="error"
      title="No se pudieron cargar los productos"
      description="Reintentá en unos minutos."
      :actions="[{ label: 'Reintentar', onClick: () => refresh() }]"
    />

    <div v-else-if="status === 'pending' && !data" class="py-12 text-center text-neutral-500">
      Cargando productos…
    </div>

    <p v-else-if="detailSections.length === 0" class="py-12 text-center text-neutral-500">
      Por ahora no hay productos de {{ entity.name }} en nuestras comparativas.
    </p>

    <div v-else data-guide="entity-products" class="grid gap-4">
      <UCard
        v-for="section in detailSections"
        :id="`seccion-${section.key}`"
        :key="section.to"
        :ui="{ body: 'p-0!' }"
      >
        <template #header>
          <div class="flex items-center justify-between gap-3">
            <h2 class="font-semibold text-highlighted">{{ section.label }}</h2>
            <UButton
              :to="section.to"
              size="sm"
              color="neutral"
              variant="ghost"
              trailing-icon="i-lucide-arrow-right"
              label="Ver comparativa"
            />
          </div>
        </template>

        <ul class="divide-y divide-default py-2">
          <li
            v-for="product in section.products"
            :key="`${product.product}-${product.to}-${product.metric ?? ''}`"
            class="py-2 first:pt-0 last:pb-0 px-3"
          >
            <div class="flex items-center justify-between gap-4">
              <NuxtLink
                v-if="product.to !== section.to"
                :to="product.to"
                class="min-w-0 text-sm hover:text-primary hover:underline"
              >
                {{ product.product }}
              </NuxtLink>
              <button
                v-else-if="product.historySlug"
                type="button"
                class="flex min-w-0 items-center gap-1.5 text-left text-sm hover:text-primary"
                :aria-expanded="isDetailOpen(product)"
                @click="toggleDetail(product)"
              >
                <span>{{ product.product }}</span>
                <span class="flex shrink-0 items-center gap-0.5 text-xs text-muted">
                  <UIcon
                    :name="hasSharedChart(section) ? 'i-lucide-info' : 'i-lucide-line-chart'"
                    class="size-3.5"
                  />
                  {{ isDetailOpen(product) ? 'Ocultar detalle' : 'Ver detalle' }}
                </span>
              </button>
              <span v-else class="min-w-0 text-sm">{{ product.product }}</span>
              <span v-if="product.metric" class="shrink-0 text-sm font-medium text-highlighted">
                {{ product.metric }}
              </span>
            </div>

            <div v-if="isDetailOpen(product) && product.historySlug" class="space-y-4 pt-3">
              <AccountConditionsCard :provider-slug="product.historySlug" />
              <AccountHistoryPanel
                v-if="!hasSharedChart(section)"
                :accounts="[{ slug: product.historySlug, name: product.product }]"
              />
            </div>
          </li>
        </ul>

        <div v-if="hasSharedChart(section)" class="border-t border-default p-3">
          <UButton
            size="sm"
            color="neutral"
            variant="ghost"
            icon="i-lucide-line-chart"
            :label="
              isSectionChartOpen(section) ? 'Ocultar evolución' : 'Ver evolución de tasas y límites'
            "
            :aria-expanded="isSectionChartOpen(section)"
            @click="toggleSectionChart(section)"
          />
          <AccountHistoryPanel
            v-if="isSectionChartOpen(section)"
            class="pt-3"
            :accounts="historyAccounts(section)"
          />
        </div>
      </UCard>
    </div>

    <EntityComparison
      v-if="summary && data && detailSections.length"
      id="comparar"
      class="scroll-mt-16 pt-4"
      :current="summary"
      :entities="data.entities"
    />
  </div>
</template>
