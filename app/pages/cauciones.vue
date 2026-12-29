<script setup lang="ts">
import { nextTableSortDesc } from '~/lib/table-sort'
import { withHeaderTooltip } from '~/lib/table-header-tooltip'
import { h } from 'vue'
import { UButton } from '#components'
import CaucionYieldCurveChart from '~/components/charts/CaucionYieldCurveChart.vue'
import CaucionesBrokerSelect from '~/components/CaucionesBrokerSelect.vue'
import ComisionesBrokersCta from '~/components/ComisionesBrokersCta.vue'
import { useCaucionesBrokerSelection } from '~/composables/useCaucionesBrokerSelection'
import { useComisionesCaucionesBrokers } from '~/composables/useComisionesCaucionesBrokers'
import { type CaucionMoneda, type CaucionRow, useCauciones } from '~/composables/useCauciones'
import { calcularTasaNetaCaucion } from '~/lib/finance/comision-caucion-broker'
import { simularCaucion } from '~/lib/finance/caucion-simulacion'
import {
  formatCompactNumber,
  formatCurrency,
  formatDate,
  formatPercentAuto,
} from '~/lib/fci-fund-formatters'
import { ogUpdatedAtDate } from '~/utils/og-data'
import type { TableColumn } from '@nuxt/ui'
import { useRouteQuery } from '@vueuse/router'

definePageMeta({
  pageTitle: 'Cauciones',
  pageDescription:
    'Tasas actuales, min./max. del día y montos de cauciones en el mercado argentino.',
})

const route = useRoute()
const monedaQuery = useRouteQuery<CaucionMoneda>('moneda', 'ars')
const moneda = computed<CaucionMoneda>({
  get: () => (monedaQuery.value === 'usd' ? 'usd' : 'ars'),
  set: (value) => {
    monedaQuery.value = value
  },
})

const currencyCode = computed(() => (moneda.value === 'usd' ? 'USD' : 'ARS'))
const pageTitle = computed(() => `Cauciones ${currencyCode.value}: tasas y montos del día`)
const pageDescription = computed(() =>
  moneda.value === 'usd'
    ? 'Tasas actuales, min./max. del día y montos de cauciones en dólares (USD) en el mercado argentino.'
    : 'Tasas actuales, min./max. del día y montos de cauciones en pesos (ARS) en el mercado argentino.',
)
const seoDescription = computed(() =>
  moneda.value === 'usd'
    ? 'Consultá tasa actual, mínima y máxima del día, plazos y montos operados de cauciones en USD en Argentina. Curva de tasas y comisiones de brokers.'
    : 'Consultá tasa actual, mínima y máxima del día, plazos y montos operados de cauciones en ARS en Argentina. Curva de tasas y comisiones de brokers.',
)
const canonicalUrl = computed(() =>
  moneda.value === 'usd'
    ? 'https://comparatasas.ar/cauciones?moneda=usd'
    : 'https://comparatasas.ar/cauciones',
)

watchEffect(() => {
  route.meta.pageTitle = pageTitle.value
  route.meta.pageDescription = pageDescription.value
})

useSeoMeta({
  title: pageTitle,
  description: seoDescription,
  ogTitle: pageTitle,
  ogDescription: seoDescription,
  twitterTitle: pageTitle,
  twitterDescription: seoDescription,
})

useHead({
  link: computed(() => [
    { rel: 'canonical', href: canonicalUrl.value },
    { rel: 'alternate', hreflang: 'es-AR', href: canonicalUrl.value },
    { rel: 'alternate', hreflang: 'x-default', href: canonicalUrl.value },
  ]),
})

const { items, loading, error, fetch, fechaOperacion, fechaActualizacion } = useCauciones(moneda)
await fetch()

/** Las tasas de mercado informadas son solo colocadora. */
const OPERACION_CAUCION = 'colocadora' as const

const { comisiones: comisionesBrokers, fetch: fetchComisionesBrokers } =
  useComisionesCaucionesBrokers()
await fetchComisionesBrokers().catch(() => undefined)

const { brokerOptions, selectedEntidad, selectedComision } = useCaucionesBrokerSelection(
  moneda,
  OPERACION_CAUCION,
  comisionesBrokers,
)

interface CaucionRowConNeta extends CaucionRow {
  tasaNeta: number | null
}

const tableRows = computed<CaucionRowConNeta[]>(() =>
  items.value.map((row) => ({
    ...row,
    tasaNeta: calcularTasaNetaCaucion(
      row.tasaActual,
      row.plazo,
      selectedComision.value,
      OPERACION_CAUCION,
    ),
  })),
)

const MONTO_SIMULACION_DEFAULT: Record<CaucionMoneda, number> = { ars: 1_000_000, usd: 1_000 }
const MONTO_SIMULACION_PRESETS: Record<CaucionMoneda, { label: string; value: number }[]> = {
  ars: [
    { label: '$100 mil', value: 100_000 },
    { label: '$1 M', value: 1_000_000 },
    { label: '$10 M', value: 10_000_000 },
  ],
  usd: [
    { label: 'US$1 mil', value: 1_000 },
    { label: 'US$10 mil', value: 10_000 },
    { label: 'US$100 mil', value: 100_000 },
  ],
}

const montoSimulacion = ref(MONTO_SIMULACION_DEFAULT[moneda.value])
watch(moneda, (value) => {
  montoSimulacion.value = MONTO_SIMULACION_DEFAULT[value]
})

interface CaucionSimulacionRow {
  key: string
  plazo: number
  fechaVencimientoDate: string
  tasaNeta: number
  ganancia: number
  montoFinal: number
  gananciaPorDia: number
}

const simulacionRows = computed<CaucionSimulacionRow[]>(() => {
  const monto = montoSimulacion.value ?? 0
  return tableRows.value
    .flatMap((row) => {
      const sim = simularCaucion(monto, row.tasaNeta, row.plazo)
      if (!sim || row.tasaNeta == null) return []
      return [
        {
          key: `${row.plazo}-${row.fechaVencimientoDate}-${row.montoContado}`,
          plazo: row.plazo,
          fechaVencimientoDate: row.fechaVencimientoDate,
          tasaNeta: row.tasaNeta,
          ...sim,
        },
      ]
    })
    .sort((a, b) => a.plazo - b.plazo)
})

/** Plazo con mayor ganancia neta por día (para comparar plazos día a día). */
const mejorSimulacionKey = computed(() => {
  let best: CaucionSimulacionRow | null = null
  for (const row of simulacionRows.value) {
    if (!best || row.gananciaPorDia > best.gananciaPorDia) best = row
  }
  return best && best.gananciaPorDia > 0 ? best.key : null
})

function formatMontoConDecimales(value: number): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: currencyCode.value,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

function formatUpdatedAt(value: string | null): string {
  if (!value) return ogUpdatedAtDate()
  return new Intl.DateTimeFormat('es-AR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Argentina/Buenos_Aires',
  }).format(new Date(value))
}

const formattedUpdatedAt = computed(() => formatUpdatedAt(fechaActualizacion.value))

defineOgImage('ComparaTasas.takumi', {
  title: pageTitle,
  items: computed(() =>
    [...items.value]
      .sort((a, b) => b.tasaActual - a.tasaActual)
      .slice(0, 3)
      .map((row) => ({
        name: `${row.plazo} días`,
        rate: formatPercentAuto(row.tasaActual),
      })),
  ),
  updatedAt: formattedUpdatedAt,
})

const sorting = ref([
  {
    id: 'plazo',
    desc: false,
  },
])
const { rowSelection, onSelect, withSelection } = useComparableTableRows()

function formatMonto(value: number): string {
  return formatCurrency(value, currencyCode.value)
}

function formatMontoCompact(value: number): string {
  const compact = formatCompactNumber(value)
  return moneda.value === 'usd' ? `${compact} USD` : compact
}

function formatTasaRango(min: number, max: number): string {
  if (min === max) return formatPercentAuto(min)
  return `${formatPercentAuto(min)} – ${formatPercentAuto(max)}`
}

function createSortableHeader(label: string, fullLabel?: string, firstDesc = false) {
  return ({ column }: { column: any }) => {
    const isSorted = column.getIsSorted()
    const button = h(UButton, {
      color: 'neutral',
      variant: 'ghost',
      label,
      icon: isSorted
        ? isSorted === 'asc'
          ? 'i-lucide-arrow-up-narrow-wide'
          : 'i-lucide-arrow-down-wide-narrow'
        : 'i-lucide-arrow-up-down',
      class: '-mx-2.5 font-bold',
      onClick: () => column.toggleSorting(nextTableSortDesc(column.getIsSorted(), firstDesc)),
    })
    return withHeaderTooltip(button, fullLabel)
  }
}

const columns = computed<TableColumn<CaucionRowConNeta>[]>(() => {
  return [
    {
      accessorKey: 'plazo',
      header: createSortableHeader('Plazo'),
      cell: ({ row }) =>
        h(
          'span',
          { class: 'font-bold text-neutral-900 dark:text-white tabular-nums' },
          `${row.getValue('plazo')} días`,
        ),
    },
    {
      accessorKey: 'tasaActual',
      header: createSortableHeader('Tasa actual', undefined, true),
      cell: ({ row }) =>
        h(
          'div',
          { class: 'font-bold tabular-nums text-green-800 dark:text-green-200' },
          formatPercentAuto(row.getValue('tasaActual') as number),
        ),
    },
    {
      accessorKey: 'tasaNeta',
      header: createSortableHeader('Tasa neta', 'Tasa neta de comisión', true),
      cell: ({ row }) => {
        const neta = row.original.tasaNeta
        if (neta == null) {
          return h('span', { class: 'text-muted' }, '—')
        }
        return h(
          'div',
          { class: 'font-bold tabular-nums text-primary-800 dark:text-primary-200' },
          formatPercentAuto(neta),
        )
      },
    },
    {
      accessorKey: 'tasaMinDia',
      header: createSortableHeader('Tasa min. día', 'Tasa mínima del día', true),
      cell: ({ row }) =>
        h(
          'div',
          { class: 'tabular-nums text-neutral-700 dark:text-neutral-300' },
          formatPercentAuto(row.getValue('tasaMinDia') as number),
        ),
    },
    {
      accessorKey: 'tasaMaxDia',
      header: createSortableHeader('Tasa max. día', 'Tasa máxima del día', true),
      cell: ({ row }) =>
        h(
          'div',
          { class: 'tabular-nums text-neutral-700 dark:text-neutral-300' },
          formatPercentAuto(row.getValue('tasaMaxDia') as number),
        ),
    },
    {
      accessorKey: 'montoContado',
      header: createSortableHeader(
        'Monto contado',
        `Monto en ${moneda.value === 'usd' ? 'dólares' : 'pesos'} a invertir`,
        true,
      ),
      cell: ({ row }) =>
        h(
          'div',
          { class: 'tabular-nums text-primary-800 dark:text-primary-200 font-medium' },
          formatMonto(row.getValue('montoContado') as number),
        ),
    },
    {
      accessorKey: 'fechaOperacionDate',
      header: createSortableHeader('Operación', undefined, true),
      cell: ({ row }) => h('div', {}, formatDate(row.getValue('fechaOperacionDate') as string)),
    },
    {
      accessorKey: 'fechaVencimientoDate',
      header: createSortableHeader('Vencimiento'),
      cell: ({ row }) => h('div', {}, formatDate(row.getValue('fechaVencimientoDate') as string)),
    },
  ]
})
</script>

<template>
  <UContainer class="w-full mx-auto space-y-6 max-w-none px-0">
    <div class="flex flex-wrap items-center justify-between gap-3 mb-2">
      <div class="min-w-0 space-y-0.5">
        <h2 class="text-lg font-medium scroll-mt-16 text-neutral-900 dark:text-white">Cauciones</h2>
        <p v-if="fechaOperacion || fechaActualizacion" class="text-xs text-muted">
          <template v-if="fechaOperacion">Operación del {{ formatDate(fechaOperacion) }}</template>
          <template v-if="fechaOperacion && fechaActualizacion"> · </template>
          <template v-if="fechaActualizacion">Act. {{ formattedUpdatedAt }}</template>
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-3">
        <UFieldGroup size="sm" class="shrink-0">
          <UButton
            label="ARS"
            color="neutral"
            :variant="moneda === 'ars' ? 'solid' : 'outline'"
            @click="moneda = 'ars'"
          />
          <UButton
            label="USD"
            color="neutral"
            :variant="moneda === 'usd' ? 'solid' : 'outline'"
            @click="moneda = 'usd'"
          />
        </UFieldGroup>
        <div class="text-xs text-muted">
          Fuente:
          <a
            href="https://www.invertironline.com/?utm_source=comparatasas&utm_medium=cauciones&ref=comparatasas"
            target="_blank"
            rel="noopener noreferrer"
            class="text-primary-800 dark:text-primary-200 font-medium"
          >
            IOL
          </a>
          vía
          <a
            href="https://argentinadatos.com/?utm_source=comparatasas&utm_medium=cauciones&ref=comparatasas"
            target="_blank"
            rel="noopener noreferrer"
            class="text-primary-800 dark:text-primary-200 font-medium"
          >
            ArgentinaDatos
          </a>
        </div>
      </div>
    </div>

    <p v-if="brokerOptions.length" class="text-xs text-muted -mt-2">
      Tasa neta colocadora: mercado ajustado por comisión (+ IVA si aplica) y derecho de mercado
      prorrateado al plazo (BYMA c/90d cuando aplica). Las tasas de mercado informadas son
      colocadora. Si el broker cobra membresía de plan (monto fijo mensual), aparece en el selector;
      no se prorratea en la tasa neta.
    </p>

    <div v-if="brokerOptions.length" class="max-w-xs">
      <UFormField label="Comisión broker">
        <CaucionesBrokerSelect
          v-model="selectedEntidad"
          :items="brokerOptions"
          size="sm"
          class="w-full"
        />
      </UFormField>
    </div>

    <UAlert v-if="error" color="error" variant="soft" title="Error cargando cauciones" />

    <FundsLoading v-if="loading && !items.length" />

    <div v-else-if="items.length" class="space-y-6">
      <div data-guide="cauciones-table" class="sm:hidden flex flex-col gap-3">
        <div
          v-for="item in tableRows"
          :key="`${item.plazo}-${item.fechaVencimientoDate}-${item.montoContado}`"
          class="rounded-lg border border-neutral-200 dark:border-neutral-800 px-3 py-3"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0 space-y-1">
              <span class="font-bold text-neutral-900 dark:text-white">
                {{ item.plazo }} días
              </span>
              <p class="text-xs text-muted">
                Op. {{ formatDate(item.fechaOperacionDate) }} · Vence
                {{ formatDate(item.fechaVencimientoDate) }}
              </p>
              <p class="text-xs text-muted tabular-nums">
                Monto {{ formatMontoCompact(item.montoContado) }}
              </p>
              <p class="text-xs text-muted tabular-nums">
                Rango {{ formatTasaRango(item.tasaMinDia, item.tasaMaxDia) }}
              </p>
            </div>

            <div class="text-right space-y-1 shrink-0">
              <div class="font-bold tabular-nums text-green-800 dark:text-green-200">
                {{ formatPercentAuto(item.tasaActual) }}
              </div>
              <div class="text-xs text-muted">Mercado</div>
              <div
                v-if="item.tasaNeta != null"
                class="font-bold tabular-nums text-primary-800 dark:text-primary-200"
              >
                {{ formatPercentAuto(item.tasaNeta) }}
              </div>
              <div v-if="item.tasaNeta != null" class="text-xs text-muted">Neta</div>
            </div>
          </div>
        </div>
      </div>

      <!-- sm+: tabla -->
      <div
        data-guide="cauciones-table"
        class="hidden sm:block border border-default rounded-lg overflow-hidden"
      >
        <UTable
          v-model:sorting="sorting"
          v-model:row-selection="rowSelection"
          :data="tableRows"
          :columns="withSelection(columns)"
          :loading="loading"
          :get-row-id="(row) => `${row.moneda}-${row.plazo}-${row.fechaVencimiento}`"
          :on-select="onSelect"
        >
          <template #empty>
            <div class="py-12 text-center text-muted">No hay cauciones disponibles.</div>
          </template>
        </UTable>
      </div>

      <div
        id="simulador"
        data-guide="cauciones-simulator"
        class="border border-default rounded-lg p-4 bg-white dark:bg-neutral-900 space-y-4 scroll-mt-16"
      >
        <div class="space-y-1">
          <h3 class="text-sm font-medium text-neutral-700 dark:text-neutral-300">
            ¿Cuánto ganás en cada plazo?
          </h3>
          <p class="text-xs text-muted">
            Ingresá un monto y compará la ganancia neta y el monto final de cada plazo, con la tasa
            neta<template v-if="brokerOptions.length"> del broker elegido</template>.
          </p>
        </div>

        <UFormField :label="`Monto a colocar (${currencyCode})`" class="max-w-xs">
          <div class="space-y-1.5">
            <UInputNumber
              v-model="montoSimulacion"
              :min="1"
              :step="1"
              size="sm"
              :format-options="{
                style: 'currency',
                currency: currencyCode,
                minimumFractionDigits: 0,
                maximumFractionDigits: 0,
              }"
              class="w-full"
            />
            <div class="flex flex-wrap gap-1">
              <UButton
                v-for="preset in MONTO_SIMULACION_PRESETS[moneda]"
                :key="preset.value"
                size="xs"
                color="neutral"
                :variant="montoSimulacion === preset.value ? 'solid' : 'outline'"
                :label="preset.label"
                @click="montoSimulacion = preset.value"
              />
            </div>
          </div>
        </UFormField>

        <div v-if="simulacionRows.length" class="overflow-x-auto">
          <table class="w-full text-sm tabular-nums">
            <thead>
              <tr class="border-b border-default text-xs text-muted">
                <th class="py-2 pr-2 text-left font-medium">Plazo</th>
                <th class="py-2 px-2 text-right font-medium">Ganancia neta</th>
                <th class="py-2 pl-2 text-right font-medium">Monto final</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in simulacionRows"
                :key="row.key"
                class="border-b border-default last:border-b-0"
                :class="
                  row.key === mejorSimulacionKey ? 'bg-primary-50 dark:bg-primary-950/40' : ''
                "
              >
                <td class="py-2 pr-2 align-top">
                  <div class="flex flex-wrap items-center gap-1">
                    <span class="font-bold text-neutral-900 dark:text-white whitespace-nowrap">
                      {{ row.plazo }} {{ row.plazo === 1 ? 'día' : 'días' }}
                    </span>
                    <UBadge
                      v-if="row.key === mejorSimulacionKey"
                      size="xs"
                      variant="soft"
                      color="primary"
                      label="Mejor por día"
                    />
                  </div>
                  <div class="text-xs text-muted">
                    TNA neta {{ formatPercentAuto(row.tasaNeta) }} · vence
                    {{ formatDate(row.fechaVencimientoDate) }}
                  </div>
                </td>
                <td class="py-2 px-2 text-right align-top">
                  <div
                    class="font-semibold"
                    :class="
                      row.ganancia >= 0
                        ? 'text-green-800 dark:text-green-200'
                        : 'text-red-800 dark:text-red-200'
                    "
                  >
                    {{ formatMontoConDecimales(row.ganancia) }}
                  </div>
                  <div class="text-xs text-muted whitespace-nowrap">
                    {{ formatMontoConDecimales(row.gananciaPorDia) }}/día
                  </div>
                </td>
                <td class="py-2 pl-2 text-right align-top font-medium">
                  {{ formatMontoConDecimales(row.montoFinal) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-else class="text-xs text-muted">Ingresá un monto mayor a cero para simular.</p>

        <p class="text-xs text-muted">
          Interés simple sobre la TNA neta (base 365 días). «Por día» es la ganancia neta dividida
          por los días del plazo, para comparar plazos distintos. No incluye membresías de plan ni
          reinversiones; valores orientativos.
        </p>
      </div>

      <div class="border border-default rounded-lg p-4 bg-white dark:bg-neutral-900">
        <h3 class="mb-4 text-sm font-medium text-neutral-700 dark:text-neutral-300">
          Curva de tasas (tasa actual vs plazo)
        </h3>
        <CaucionYieldCurveChart :items="items" :moneda="moneda" />
      </div>
    </div>

    <div v-else-if="!loading" class="text-center py-12 text-muted">
      No hay datos de cauciones {{ moneda.toUpperCase() }} en este momento.
    </div>

    <ComisionesBrokersCta producto="cauciones" :moneda="currencyCode" operacion="colocadora" />

    <section
      class="mt-16 pt-12 border-t border-neutral-200 dark:border-neutral-800 space-y-6 text-neutral-700 dark:text-neutral-300"
    >
      <div class="flex flex-col gap-6 max-w-4xl mx-auto text-sm leading-relaxed">
        <div class="space-y-4">
          <h3 class="text-2xl font-bold text-neutral-900 dark:text-white">
            ¿Qué son las cauciones?
          </h3>
          <p>
            Las <strong>cauciones</strong> son operaciones de corto plazo en el mercado de capitales
            argentino: un tomador recibe dinero hoy y se compromete a devolverlo en una fecha
            futura, dejando títulos en garantía. Quien coloca (colocador) obtiene una tasa por el
            plazo acordado.
          </p>
          <p>
            En esta página se muestran <strong>plazo</strong>, <strong>tasa actual</strong>,
            <strong>tasa mínima y máxima del día</strong>, <strong>monto contado</strong>,
            <strong>fecha de operación</strong> y <strong>vencimiento</strong> de cauciones en
            <strong>{{ currencyCode }}</strong
            >, según datos agregados por ArgentinaDatos. Podés cambiar entre ARS y USD con el
            selector de moneda. Filtramos filas cuyo plazo no es coherente con la fecha de
            vencimiento. Son valores <strong>orientativos</strong> de mercado; no constituyen
            asesoramiento financiero.
          </p>
        </div>
        <div class="space-y-4">
          <h3 class="text-2xl font-bold text-neutral-900 dark:text-white">Comisiones de brokers</h3>
          <p>
            Además de la tasa de mercado, cada ALyC cobra una comisión por operar cauciones. Los
            aranceles retail (canal web/app) se comparan en
            <NuxtLink
              :to="
                moneda === 'usd'
                  ? '/comisiones-brokers?moneda=USD&operacion=colocadora'
                  : '/comisiones-brokers?operacion=colocadora'
              "
              class="text-primary-800 dark:text-primary-200 font-medium underline underline-offset-2"
            >
              comisiones de brokers
            </NuxtLink>
            , con la tasa publicada y su equivalente anual para comparar entre bases mensuales,
            anuales o TNA, en rol <strong>colocadora</strong> (las tasas de mercado que informamos
            son colocadora). Los valores son orientativos y pueden variar por plan, mínimos o IVA.
          </p>
          <p>
            Podés elegir un <strong>broker</strong> arriba de la tabla y ver la
            <strong>tasa neta</strong> por plazo: TNA de mercado menos comisión (+ IVA si
            corresponde) y derecho de mercado. El selector arranca con un broker al azar y queda en
            la URL (`?broker=`).
          </p>
        </div>
        <div class="space-y-4">
          <h3 class="text-2xl font-bold text-neutral-900 dark:text-white">Tasas del día</h3>
          <p>
            La <strong>tasa actual</strong> es la tasa informada para ese plazo. La
            <strong>tasa min. día</strong> y la <strong>tasa max. día</strong> corresponden al rango
            observado en la rueda de la fecha de operación. En la curva, el tamaño de cada punto
            refleja el monto contado relativo de ese plazo.
          </p>
        </div>
      </div>
    </section>
  </UContainer>
</template>
