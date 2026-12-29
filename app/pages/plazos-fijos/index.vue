<script setup lang="ts">
import PlazosFijosRatesTable from '~/components/PlazosFijosRatesTable.vue'
import PlazosFijosTnaBarChart from '~/components/charts/PlazosFijosTnaBarChart.vue'
import { ogUpdatedAtDate, top3PlazosFijos } from '~/utils/og-data'

definePageMeta({
  pageTitle: 'Tasas de Plazos Fijos',
  pageDescription:
    'Comparativa actualizada de las tasas de plazos fijos tradicionales y UVA ofrecidas por los principales bancos y billeteras de Argentina.',
})

const { data: ogItems } = await useAsyncData('og-plazos', () =>
  $fetch<Array<{ entidad: string; tnaClientes: number }>>(
    'https://api.argentinadatos.com/v1/finanzas/tasas/plazoFijo',
  ).then((r) => top3PlazosFijos(r)),
)

defineOgImage('ComparaTasas.takumi', {
  title: 'Top Plazos Fijos',
  items: ogItems.value ?? [],
  updatedAt: ogUpdatedAtDate(),
})

useSeoMeta({
  title: 'Tasas de Plazos Fijos',
  description:
    'Compará las mejores tasas de plazos fijos en Argentina. Encontrá bancos con mayor rendimiento para plazos fijos tradicionales y UVA actualizados diariamente.',
  ogTitle: 'Tasas de Plazos Fijos - Compara Tasas',
  ogDescription:
    'Compará las mejores tasas de plazos fijos en Argentina. Encontrá bancos con mayor rendimiento para plazos fijos tradicionales y UVA actualizados diariamente.',
  twitterTitle: 'Tasas de Plazos Fijos - Compara Tasas',
  twitterDescription:
    'Compará las mejores tasas de plazos fijos en Argentina. Encontrá bancos con mayor rendimiento para plazos fijos tradicionales y UVA actualizados diariamente.',
})

useHead({
  link: [
    { rel: 'canonical', href: 'https://comparatasas.ar/plazos-fijos' },
    { rel: 'alternate', hreflang: 'es-AR', href: 'https://comparatasas.ar/plazos-fijos' },
    { rel: 'alternate', hreflang: 'x-default', href: 'https://comparatasas.ar/plazos-fijos' },
  ],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: 'Plazos Fijos - Compara Tasas',
        description: 'Comparativa de tasas de plazos fijos tradicionales y UVA en Argentina.',
        publisher: {
          '@type': 'Organization',
          name: 'Compara Tasas',
          url: 'https://comparatasas.ar',
        },
      }),
    },
  ],
})

const { plazosFijosTableRows, plazosFijosPlazoColumns, chartItemsForDays, loading, error } =
  usePlazosFijos()

const { amount, days, isSimulating } = useInvestmentSimulator()

const plazosFijosChartItems = computed(() => chartItemsForDays(days.value))

const GUIDE_COLUMNS = { '30': 'tna-30' }

const maxTna30GuideNote = computed(() => {
  const max = Math.max(
    0,
    ...plazosFijosTableRows.value.flatMap((row) =>
      (row.ratesByPlazo['30'] ?? []).map((c) => c.tna),
    ),
  )
  if (!(max > 0)) return undefined
  return `La TNA más alta a 30 días que hay hoy en la tabla es ${max.toFixed(2)}%.`
})
</script>

<template>
  <UContainer class="w-full mx-auto space-y-6 max-w-none px-0">
    <InvestmentSimulator
      :default-days="30"
      :preset-days="[
        { value: 30, label: '30d' },
        { value: 60, label: '60d' },
        { value: 90, label: '90d' },
        { value: 180, label: '180d' },
        { value: 365, label: '365d' },
      ]"
      guide-target="simulator"
      days-field-description="Elegí un plazo para resaltar la columna correspondiente y simular la ganancia con interés simple."
    />

    <PlazosFijosNavTabs />

    <div class="space-y-6">
      <div
        class="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-6 max-w-3xl mx-auto sm:px-6 lg:px-8"
      >
        <p class="text-sm text-neutral-600 dark:text-neutral-400">
          Tasas nominales anuales (TNA) por plazo informadas por cada entidad. Si una entidad
          publica varios productos o tramos por monto, cada uno aparece en su propia fila.
        </p>
        <PlazosFijosSource medium="plazos-fijos" />
      </div>

      <UAlert v-if="error" color="error" variant="soft" title="Error cargando plazos fijos" />

      <FundsLoading v-if="loading && !plazosFijosTableRows.length" />

      <PlazosFijosRatesTable
        v-else-if="plazosFijosTableRows.length"
        :rows="plazosFijosTableRows"
        :columns="plazosFijosPlazoColumns"
        :show-simulation="isSimulating"
        :simulator-days="days"
        :amount="amount"
        entity-section="plazos-fijos"
        data-guide="rates-table"
        :guide-columns="GUIDE_COLUMNS"
        :data-guide-note="maxTna30GuideNote ? 'max-tna-30' : undefined"
        :data-guide-value="maxTna30GuideNote"
      />

      <div v-if="!loading && !plazosFijosTableRows.length" class="text-center py-8">
        <UIcon name="i-heroicons-exclamation-triangle" class="w-12 h-12 text-muted mx-auto mb-4" />
        <h3 class="text-lg font-medium text-gray-900 dark:text-white mb-2">
          No se encontraron plazos fijos
        </h3>
        <p class="text-muted">No hay plazos fijos disponibles en este momento.</p>
      </div>

      <div
        v-if="!loading && plazosFijosChartItems.length > 0"
        class="border border-default rounded-lg p-4 bg-white dark:bg-neutral-900"
      >
        <h3 class="mb-4 text-sm font-medium text-neutral-700 dark:text-neutral-300">
          TNA por entidad ({{ days }} días)
        </h3>
        <PlazosFijosTnaBarChart
          :items="plazosFijosChartItems"
          :parent-group-name="`Plazo fijo tradicional · ${days} días`"
        />
      </div>
    </div>

    <section
      class="mt-16 pt-12 border-t border-neutral-200 dark:border-neutral-800 space-y-6 text-neutral-700 dark:text-neutral-300"
    >
      <div class="flex flex-col gap-6 max-w-4xl mx-auto">
        <div class="space-y-4 text-sm leading-relaxed">
          <h3 class="text-2xl font-bold text-neutral-900 dark:text-white">
            ¿Qué es un Plazo Fijo?
          </h3>
          <p>
            El <strong>plazo fijo</strong> es un instrumento de ahorro e inversión en el cual una
            persona deposita una suma de dinero en un banco por un tiempo determinado (normalmente
            30, 60 o 90 días). A cambio, el banco se compromete a devolver el dinero original más un
            interés previamente acordado.
          </p>
          <p>
            En Argentina, existen dos modalidades principales: el
            <strong>plazo fijo tradicional</strong>, que tiene una tasa nominal anual (TNA) fija, y
            el <strong>plazo fijo UVA</strong>, cuyo rendimiento se ajusta según la inflación
            oficial más un pequeño porcentaje de interés adicional.
          </p>
        </div>
        <div class="space-y-4 text-sm leading-relaxed">
          <h3 class="text-2xl font-bold text-neutral-900 dark:text-white">
            Ventajas del Plazo Fijo Tradicional
          </h3>
          <ul class="list-disc list-inside space-y-2">
            <li>
              <strong>Seguridad:</strong> Tus ahorros están respaldados por el Banco Central de la
              República Argentina (BCRA).
            </li>
            <li>
              <strong>Previsibilidad:</strong> Sabés exactamente cuánto dinero vas a cobrar al
              finalizar el plazo.
            </li>
            <li>
              <strong>Sencillez:</strong> Se puede constituir fácilmente desde el Home Banking de
              cualquier entidad.
            </li>
            <li>
              <strong>Tasas competitivas:</strong> Comparar las tasas de distintos bancos te permite
              obtener el mejor rendimiento posible para tus ahorros.
            </li>
          </ul>
        </div>
      </div>
    </section>
  </UContainer>
</template>
