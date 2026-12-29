<script setup lang="ts">
import { maxRateNote } from '~/lib/guide/notes'
import PlazosFijosPrecancelableUvaHistoryChart from '~/components/charts/PlazosFijosPrecancelableUvaHistoryChart.vue'
import PlazosFijosUvaPagoPeriodicoTnaChart from '~/components/charts/PlazosFijosUvaPagoPeriodicoTnaChart.vue'
import {
  formatPlazoPrecancelableShort,
  matchesPlazoPrecancelableDays,
} from '~/lib/finance/plazo-fijo-precancelable'
import { ogUpdatedAtDate } from '~/utils/og-data'

definePageMeta({
  pageTitle: 'Plazo fijo UVA precancelable',
  pageDescription:
    'Comparativa de plazos fijos UVA precancelables: tasa UVA, tasa de precancelación, plazos, montos y canales.',
})

const PF_UVA_PRE_DIAS_MIN = 90
const PF_UVA_PRE_DIAS_MAX = 370
const uvaPrecancelableSimulatorPresets = [
  { value: 90, label: '90d' },
  { value: 180, label: '180d' },
  { value: 270, label: '270d' },
  { value: 365, label: '365d' },
]

const { data: ogItems } = await useAsyncData('og-plazos-uva-precancelable', async () => {
  type Row = {
    entidad: string
    tna: number | null
    tnaPrecancelacion: number | null
  }
  const rows = await $fetch<Row[]>(
    'https://api.argentinadatos.com/v1/finanzas/tasas/plazoFijoPrecancelable',
  )
  return rows
    .map((row) => ({
      name: row.entidad,
      rate:
        row.tnaPrecancelacion == null
          ? `${((row.tna ?? 0) * 100).toFixed(2)}% TNA UVA`
          : `${(row.tnaPrecancelacion * 100).toFixed(2)}% TNA prec.`,
      sortRate: row.tnaPrecancelacion ?? row.tna ?? 0,
    }))
    .filter((row) => row.sortRate > 0)
    .sort((a, b) => b.sortRate - a.sortRate)
    .slice(0, 3)
    .map(({ name, rate }) => ({ name, rate }))
})

defineOgImage('ComparaTasas.takumi', {
  title: 'PF UVA precancelable',
  items: ogItems.value ?? [],
  updatedAt: ogUpdatedAtDate(),
})

useSeoMeta({
  title: 'Plazo fijo UVA precancelable',
  description:
    'Compará bancos con plazo fijo UVA precancelable en Argentina. Tasas UVA, tasas de precancelación, plazos, montos y canales actualizados.',
  ogTitle: 'Plazo fijo UVA precancelable - Compara Tasas',
  ogDescription:
    'Tasas y condiciones de plazos fijos UVA precancelables por entidad bancaria en Argentina.',
})

useHead({
  link: [
    {
      rel: 'canonical',
      href: 'https://comparatasas.ar/plazos-fijos/uva-precancelable',
    },
    {
      rel: 'alternate',
      hreflang: 'es-AR',
      href: 'https://comparatasas.ar/plazos-fijos/uva-precancelable',
    },
    {
      rel: 'alternate',
      hreflang: 'x-default',
      href: 'https://comparatasas.ar/plazos-fijos/uva-precancelable',
    },
  ],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: 'Plazo fijo UVA precancelable - Compara Tasas',
        description: 'Comparativa de plazos fijos UVA precancelables en Argentina.',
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
  plazosFijosPrecancelablesItems,
  loading: loadingPrecancelables,
  error: errorPrecancelables,
} = usePlazosFijosPrecancelables()

const { uvaHistorica, loading: loadingUVA, error: errorUVA } = useUVA()

const { amount, calculateResults, isSimulating, days } = useInvestmentSimulator()
const plazosFijosPrecancelablesWithSimulation = calculateResults(plazosFijosPrecancelablesItems)

const tnaByPlazoChartItems = computed(() =>
  plazosFijosPrecancelablesItems.value
    .filter((item) => item.tna > 0)
    .map((item) => ({
      rowKey: item.rowKey,
      institution: item.institution,
      logo: item.logo,
      plazoMinDias: item.plazoMinDias,
      plazoMaxDias: item.plazoMaxDias ?? item.plazoMinDias,
      tna: item.tna,
    })),
)

const selectedRowKey = ref<string | undefined>(undefined)

function pickDefaultRowKey(preferInstitution?: string): string | undefined {
  const items = plazosFijosPrecancelablesItems.value
  if (!items.length) return undefined

  const inRange = items.filter((item) => matchesPlazoPrecancelableDays(item, days.value))
  const pool = inRange.length ? inRange : items

  if (preferInstitution) {
    const same = pool.find((item) => item.institution === preferInstitution)
    if (same) return same.rowKey
  }

  return pool[0]?.rowKey
}

watch(
  [plazosFijosPrecancelablesItems, days],
  () => {
    const items = plazosFijosPrecancelablesItems.value
    if (!items.length) {
      selectedRowKey.value = undefined
      return
    }

    const current = items.find((item) => item.rowKey === selectedRowKey.value)
    if (current && matchesPlazoPrecancelableDays(current, days.value)) return

    selectedRowKey.value = pickDefaultRowKey(current?.institution)
  },
  { immediate: true },
)

const selectedPrecancelableItem = computed(() => {
  if (!selectedRowKey.value) return null
  return (
    plazosFijosPrecancelablesItems.value.find((item) => item.rowKey === selectedRowKey.value) ??
    null
  )
})

const institutionSelectItems = computed(() =>
  plazosFijosPrecancelablesItems.value.map((item) => ({
    label: `${item.institution} · ${formatPlazoPrecancelableShort(item.plazoMinDias, item.plazoMaxDias)}`,
    value: item.rowKey,
  })),
)

watch(selectedRowKey, (rowKey) => {
  if (!rowKey) return
  const item = plazosFijosPrecancelablesItems.value.find((row) => row.rowKey === rowKey)
  if (!item) return
  // Tramo puntual: alinear el simulador al plazo del producto elegido.
  if (item.plazoMaxDias != null && item.plazoMinDias === item.plazoMaxDias) {
    if (days.value !== item.plazoMinDias) days.value = item.plazoMinDias
    return
  }
  // Rango: si el plazo actual queda fuera, usar el mínimo del tramo.
  if (!matchesPlazoPrecancelableDays(item, days.value)) {
    days.value = item.plazoMinDias
  }
})

onMounted(() => {
  if (days.value < PF_UVA_PRE_DIAS_MIN) days.value = 180
  if (days.value > PF_UVA_PRE_DIAS_MAX) days.value = PF_UVA_PRE_DIAS_MAX
})

function formatPercent(value: number | null): string {
  if (value == null) return 'No informado'
  return `${value.toFixed(2)}%`
}

function formatCurrency(value: number | null): string {
  if (value == null) return 'No informado'
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value)
}

const maxTnaGuideNote = computed(() =>
  maxRateNote(
    plazosFijosPrecancelablesItems.value.map((item) => item.tna),
    'La TNA adicional más alta que hay hoy en la lista es',
  ),
)
</script>

<template>
  <div class="space-y-6">
    <InvestmentSimulator
      :default-amount="100000"
      :default-days="180"
      :preset-days="uvaPrecancelableSimulatorPresets"
      :preset-amounts="[
        { value: 100000, label: '$100k' },
        { value: 1000000, label: '$1M' },
        { value: 5000000, label: '$5M' },
      ]"
      :days-min="PF_UVA_PRE_DIAS_MIN"
      :days-max="PF_UVA_PRE_DIAS_MAX"
      interest-info-mode="uvaPagoPeriodico"
      days-field-description="Elegí el plazo contractual: la lista marca fuera de rango los tramos que no aplican y el gráfico de TNA marca ese horizonte."
    />

    <PlazosFijosNavTabs />

    <div class="space-y-4 mt-6">
      <div class="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <p class="text-sm text-neutral-600 dark:text-neutral-400 max-w-3xl">
          Plazos fijos en UVA con opción de precancelación. Cada fila es un tramo de plazo: la TNA
          principal es la tasa adicional sobre UVA si mantenés la colocación hasta el plazo pactado;
          la tasa de precancelación se muestra aparte.
        </p>
        <PlazosFijosSource medium="plazos-fijos-uva-precancelable" />
      </div>

      <UAlert
        v-if="errorPrecancelables"
        color="error"
        variant="soft"
        title="Error cargando plazos fijos UVA precancelables"
      />

      <FundsLoading v-if="loadingPrecancelables && !plazosFijosPrecancelablesItems.length" />

      <FundsList
        v-else
        :items="plazosFijosPrecancelablesWithSimulation"
        mode="simple"
        key-prop="rowKey"
        :show-simulation="isSimulating"
        :simulator-days="days"
        entity-section="plazos-fijos-uva-precancelable"
        data-guide="uva-pre-list"
        :data-guide-note="maxTnaGuideNote ? 'max-tna-uva-pre' : undefined"
        :data-guide-value="maxTnaGuideNote"
      >
        <template #badges-end="{ item }">
          <UBadge
            v-if="item.tnaPrecancelacion != null"
            color="warning"
            variant="outline"
            class="text-amber-800 dark:text-amber-100 bg-amber-50 dark:bg-amber-950/30"
          >
            Precancelación: {{ formatPercent(item.tnaPrecancelacion) }} TNA
          </UBadge>
          <UBadge
            v-if="item.plazoPrecancelacionDias != null"
            color="neutral"
            variant="outline"
            class="text-neutral-800 dark:text-neutral-100 bg-neutral-50 dark:bg-neutral-950/30"
          >
            Desde {{ item.plazoPrecancelacionDias }} días
          </UBadge>
        </template>

        <template #details="{ item }">
          <div
            class="grid gap-2 pt-2 text-xs text-neutral-600 dark:text-neutral-400 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div>
              <span class="font-medium text-neutral-800 dark:text-neutral-200">TEA UVA:</span>
              {{ formatPercent(item.tea) }}
            </div>
            <div>
              <span class="font-medium text-neutral-800 dark:text-neutral-200">TEA prec.:</span>
              {{ formatPercent(item.teaPrecancelacion) }}
            </div>
            <div>
              <span class="font-medium text-neutral-800 dark:text-neutral-200">Monto min.:</span>
              {{ formatCurrency(item.montoMinimo) }}
            </div>
            <div v-if="item.avisoPrecancelacionDias != null">
              <span class="font-medium text-neutral-800 dark:text-neutral-200">Aviso:</span>
              {{ item.avisoPrecancelacionDias }} días
            </div>
            <div v-if="item.canal" class="sm:col-span-2">
              <span class="font-medium text-neutral-800 dark:text-neutral-200">Canal:</span>
              {{ item.canal }}
            </div>
            <div v-if="item.modalidad">
              <span class="font-medium text-neutral-800 dark:text-neutral-200">Modalidad:</span>
              {{ item.modalidad }}
            </div>
          </div>
        </template>
      </FundsList>

      <div
        v-if="!loadingPrecancelables && !plazosFijosPrecancelablesItems.length"
        class="text-center py-8"
      >
        <UIcon name="i-heroicons-exclamation-triangle" class="w-12 h-12 text-muted mx-auto mb-4" />
        <h3 class="text-lg font-medium text-gray-900 dark:text-white mb-2">
          No hay plazos fijos UVA precancelables
        </h3>
        <p class="text-muted">No hay datos disponibles en este momento.</p>
      </div>

      <UCard v-if="!loadingPrecancelables && tnaByPlazoChartItems.length > 0">
        <template #header>
          <div class="flex items-center gap-2">
            <UIcon
              name="i-lucide-chart-line"
              class="size-5 text-primary-600 dark:text-primary-400"
            />
            <h3 class="font-semibold text-lg">TNA adicional UVA por plazo</h3>
          </div>
        </template>
        <p class="text-sm text-neutral-600 dark:text-neutral-400 mb-4 max-w-3xl">
          Cada tramo se ubica en el eje de días. La línea vertical marca el plazo del simulador.
        </p>
        <PlazosFijosUvaPagoPeriodicoTnaChart
          :items="tnaByPlazoChartItems"
          :selected-days="isSimulating ? days : null"
        />
      </UCard>

      <UCard v-if="!loadingPrecancelables && plazosFijosPrecancelablesItems.length > 0">
        <template #header>
          <div class="flex items-center gap-2">
            <UIcon
              name="i-lucide-line-chart"
              class="size-5 text-primary-600 dark:text-primary-400"
            />
            <h3 class="font-semibold text-lg">Monto final histórico (simulación)</h3>
          </div>
        </template>
        <p class="text-sm text-neutral-600 dark:text-neutral-400 mb-4 max-w-3xl">
          Elegí entidad y tramo de plazo. El gráfico usa el capital y los días del simulador (si el
          tramo es puntual, alinea el simulador a ese plazo). UVA + TNA adicional: capital × (UVA
          del día / UVA inicial) × (1 + TNA adicional / 365)<sup>d</sup>. Precancelación: interés
          simple sobre el nominal. Valores orientativos.
        </p>
        <UAlert
          v-if="errorUVA"
          color="error"
          variant="soft"
          title="Error cargando índice UVA"
          class="mb-4"
        />
        <FundsLoading v-else-if="loadingUVA && !uvaHistorica.length" />
        <div v-else class="space-y-4" data-guide="uva-pre-history">
          <USelect
            v-model="selectedRowKey"
            :items="institutionSelectItems"
            value-key="value"
            placeholder="Entidad y plazo"
            class="w-full max-w-md"
          >
            <template #item-label="{ item: opt }">
              {{ opt.label }}
            </template>
          </USelect>
          <PlazosFijosPrecancelableUvaHistoryChart
            :uva-rows="uvaHistorica"
            :item="selectedPrecancelableItem"
            :monto-simulacion="amount"
            :dias-contrato="days"
            :step-dias="1"
          />
        </div>
      </UCard>
    </div>

    <section
      class="mt-16 pt-12 border-t border-neutral-200 dark:border-neutral-800 space-y-6 text-neutral-700 dark:text-neutral-300"
    >
      <div class="flex flex-col gap-6 max-w-4xl mx-auto">
        <div class="space-y-4 text-sm leading-relaxed">
          <h3 class="text-2xl font-bold text-neutral-900 dark:text-white">
            ¿Qué es un plazo fijo UVA precancelable?
          </h3>
          <p>
            Es una colocación en pesos ajustada por UVA, con una tasa adicional informada por la
            entidad. Si necesitás retirar antes del vencimiento, la precancelación aplica desde el
            plazo mínimo indicado y puede usar una tasa distinta.
          </p>
          <p>
            Antes de contratar, verificá el plazo mínimo, el aviso requerido, los montos disponibles
            y el canal habilitado por cada banco.
          </p>
        </div>
      </div>
    </section>
  </div>
</template>
