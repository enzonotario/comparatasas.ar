<script setup lang="ts">
import { maxRateNote } from '~/lib/guide/notes'
import PlazosFijosRatesTable from '~/components/PlazosFijosRatesTable.vue'
import PlazosFijosTnaBarChart from '~/components/charts/PlazosFijosTnaBarChart.vue'
import { ogUpdatedAtDate } from '~/utils/og-data'
import { ANALYTICS_CATEGORY } from '~/lib/analytics-categories'

definePageMeta({
  pageTitle: 'Plazos fijos en dólares',
  pageDescription:
    'Comparativa de plazos fijos tradicionales en dólares (USD) para personas: TNA por plazo informada por cada entidad.',
})

const { data: ogItems } = await useAsyncData('og-usd-plazos-fijos', async () => {
  type Row = {
    entidad: string
    tna: number | null
    tasas?: Array<{ plazoMinDias: number; tna: number }>
  }
  const rows = await $fetch<Row[]>('https://api.argentinadatos.com/v1/finanzas/tasas/plazoFijoUsd')
  return rows
    .map((row) => {
      const tna30 = row.tasas?.find((t) => t.plazoMinDias === 30)?.tna ?? row.tna ?? 0
      return {
        name: row.entidad,
        rate: `${(tna30 * 100).toFixed(2)}% TNA 30d`,
        sortRate: tna30,
      }
    })
    .filter((row) => row.sortRate > 0)
    .sort((a, b) => b.sortRate - a.sortRate)
    .slice(0, 3)
    .map(({ name, rate }) => ({ name, rate }))
})

defineOgImage('ComparaTasas.takumi', {
  title: 'Plazos fijos en USD',
  items: ogItems.value ?? [],
  updatedAt: ogUpdatedAtDate(),
})

useSeoMeta({
  title: 'Plazos fijos en dólares',
  description:
    'Compará tasas de plazos fijos en dólares (USD) para personas en Argentina. TNA por plazo actualizadas.',
  ogTitle: 'Plazos fijos en dólares - Compara Tasas',
  ogDescription:
    'Tasas de plazos fijos tradicionales en dólares por entidad bancaria en Argentina.',
})

useHead({
  link: [
    { rel: 'canonical', href: 'https://comparatasas.ar/usd/plazos-fijos' },
    {
      rel: 'alternate',
      hreflang: 'es-AR',
      href: 'https://comparatasas.ar/usd/plazos-fijos',
    },
    {
      rel: 'alternate',
      hreflang: 'x-default',
      href: 'https://comparatasas.ar/usd/plazos-fijos',
    },
  ],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: 'Plazos fijos en dólares - Compara Tasas',
        description: 'Comparativa de plazos fijos tradicionales en dólares en Argentina.',
        publisher: {
          '@type': 'Organization',
          name: 'Compara Tasas',
          url: 'https://comparatasas.ar',
        },
      }),
    },
  ],
})

const {
  plazosFijosUsdTableRows,
  plazosFijosUsdPlazoColumns,
  chartItemsForDays,
  loading,
  error,
} = usePlazosFijosUsd()

const { amount, days, isSimulating } = useInvestmentSimulator()

const chartItems = computed(() => chartItemsForDays(days.value))

const maxTnaGuideNote = computed(() =>
  maxRateNote(
    plazosFijosUsdTableRows.value.flatMap((row) =>
      Object.values(row.ratesByPlazo).flatMap((cells) => (cells ?? []).map((c) => c.tna)),
    ),
    'La TNA más alta que hay hoy en esta tabla es',
  ),
)
</script>

<template>
  <UContainer class="w-full mx-auto space-y-6 max-w-none px-0">
    <InvestmentSimulator
      guide-target="simulator"
      interest-info-mode="simple"
      :default-days="30"
      :preset-days="[
        { value: 30, label: '30d' },
        { value: 60, label: '60d' },
        { value: 90, label: '90d' },
        { value: 180, label: '180d' },
        { value: 365, label: '365d' },
      ]"
      :preset-amounts="[
        { value: 1000, label: '$1k' },
        { value: 5000, label: '$5k' },
        { value: 10000, label: '$10k' },
        { value: 50000, label: '$50k' },
      ]"
      days-field-description="Elegí un plazo para resaltar la columna correspondiente y simular la ganancia con interés simple (en USD)."
    />

    <UsdNavTabs />

    <div class="space-y-6">
      <div
        class="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-6 max-w-3xl mx-auto sm:px-6 lg:px-8"
      >
        <p class="text-sm text-neutral-600 dark:text-neutral-400">
          Tasas nominales anuales (TNA) de plazos fijos tradicionales en dólares para personas. Por
          ahora incluimos entidades que publican el tarifario; iremos sumando más providers.
        </p>
        <PlazosFijosSource medium="usd-plazos-fijos" />
      </div>

      <UAlert v-if="error" color="error" variant="soft" title="Error cargando plazos fijos en USD" />

      <FundsLoading v-if="loading && !plazosFijosUsdTableRows.length" />

      <PlazosFijosRatesTable
        v-else-if="plazosFijosUsdTableRows.length"
        data-guide="usd-rates"
        :data-guide-note="maxTnaGuideNote ? 'max-tna-usd' : undefined"
        :data-guide-value="maxTnaGuideNote"
        :rows="plazosFijosUsdTableRows"
        :columns="plazosFijosUsdPlazoColumns"
        :show-simulation="isSimulating"
        :simulator-days="days"
        :amount="amount"
        entity-section="usd-plazos-fijos"
        :category="ANALYTICS_CATEGORY.plazoFijoUsd"
      />

      <div v-if="!loading && !plazosFijosUsdTableRows.length" class="text-center py-8">
        <UIcon name="i-heroicons-exclamation-triangle" class="w-12 h-12 text-muted mx-auto mb-4" />
        <h3 class="text-lg font-medium text-gray-900 dark:text-white mb-2">
          No se encontraron plazos fijos en dólares
        </h3>
        <p class="text-muted">No hay tasas USD disponibles en este momento.</p>
      </div>

      <div
        v-if="!loading && chartItems.length > 0"
        class="border border-default rounded-lg p-4 bg-white dark:bg-neutral-900"
      >
        <h3 class="mb-4 text-sm font-medium text-neutral-700 dark:text-neutral-300">
          TNA por entidad ({{ days }} días)
        </h3>
        <PlazosFijosTnaBarChart
          :items="chartItems"
          :parent-group-name="`Plazo fijo USD · ${days} días`"
        />
      </div>
    </div>

    <section
      class="mt-16 pt-12 border-t border-neutral-200 dark:border-neutral-800 space-y-6 text-neutral-700 dark:text-neutral-300"
    >
      <div class="flex flex-col gap-6 max-w-4xl mx-auto">
        <div class="space-y-4 text-sm leading-relaxed">
          <h3 class="text-2xl font-bold text-neutral-900 dark:text-white">
            ¿Qué es un plazo fijo en dólares?
          </h3>
          <p>
            Es un depósito a plazo en moneda extranjera (USD): depositás dólares por un tiempo
            acordado y el banco paga una TNA fija en dólares. Las tasas suelen ser más bajas que en
            pesos; el objetivo es preservar valor en moneda dura sin exposición cambiaria adicional.
          </p>
          <p>
            Las tasas mostradas corresponden a
            <strong>banca individuos / personas</strong>
            (no empresas) según el tarifario publicado por cada entidad.
          </p>
        </div>
      </div>
    </section>
  </UContainer>
</template>
