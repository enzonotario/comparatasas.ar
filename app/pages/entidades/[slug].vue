<script setup lang="ts">
import { trackedClickListeners } from '~/lib/tracked-click'
import { ANALYTICS_CATEGORY } from '~/lib/analytics-categories'
import { ENTITY_TYPE_LABELS, getEntityBySlug, getEntityLogo, getEntityUrl } from '~/lib/entities'
import AccountHistoryCharts from '~/components/charts/AccountHistoryCharts.vue'
import {
  buildEntityDetailSections,
  type EntitiesResponse,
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

/** History panels the user opened or closed by hand; the rest follow `?seccion=`. */
const historyToggles = ref<Record<string, boolean>>({})

watch(
  // Not the whole query: changing `?comparar=` must not close open charts.
  () => [route.query[ENTITY_SECTION_QUERY], route.query[ENTITY_ACCOUNT_QUERY]].join('|'),
  () => {
    historyToggles.value = {}
  },
)

onMounted(() => {
  if (!activeSectionKey.value) return
  document
    .getElementById(`seccion-${activeSectionKey.value}`)
    ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
})

/** Account charts open by default: the one from `?cuenta=`, else the first with history. */
const defaultHistorySlug = computed(() => {
  if (activeSectionKey.value !== 'cuentas') return undefined
  const slugs = detailSections.value
    .find((section) => section.key === 'cuentas')
    ?.products.map((product) => product.historySlug)
    .filter((slug): slug is string => Boolean(slug))
  if (!slugs?.length) return undefined
  const requested = activeAccountSlug.value
  return requested && slugs.includes(requested) ? requested : slugs[0]
})

function isHistoryOpen(product: EntityProduct): boolean {
  if (!product.historySlug) return false
  const toggled = historyToggles.value[product.historySlug]
  if (toggled !== undefined) return toggled
  return product.historySlug === defaultHistorySlug.value
}

function toggleHistory(product: EntityProduct) {
  if (!product.historySlug) return
  historyToggles.value[product.historySlug] = !isHistoryOpen(product)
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
                :aria-expanded="isHistoryOpen(product)"
                @click="toggleHistory(product)"
              >
                <span>{{ product.product }}</span>
                <span class="flex shrink-0 items-center gap-0.5 text-xs text-muted">
                  <UIcon name="i-lucide-line-chart" class="size-3.5" />
                  {{ isHistoryOpen(product) ? 'Ocultar detalle' : 'Ver detalle' }}
                </span>
              </button>
              <span v-else class="min-w-0 text-sm">{{ product.product }}</span>
              <span v-if="product.metric" class="shrink-0 text-sm font-medium text-highlighted">
                {{ product.metric }}
              </span>
            </div>

            <AccountHistoryCharts
              v-if="isHistoryOpen(product) && product.historySlug"
              class="pt-3"
              :provider-slug="product.historySlug"
              :provider-name="product.product"
            />
          </li>
        </ul>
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
