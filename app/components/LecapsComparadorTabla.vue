<script setup lang="ts">
import { UBadge, UButton } from '#components'
import type { TableColumn } from '@nuxt/ui'
import type { LecapItem } from '~/composables/useLecaps'
import { costoCompraLetrasPct, type ComisionBrokerApi } from '~/lib/finance/comision-caucion-broker'
import { calcularFilaLecap, type LecapCalculoResultado } from '~/lib/finance/lecap-calculos'
import { nextTableSortDesc } from '~/lib/table-sort'
import { withHeaderTooltip } from '~/lib/table-header-tooltip'
import { resolvePlazoFijoRateForHorizon } from '~/composables/usePlazosFijos'
import { STANDARD_PLAZO_COLUMNS } from '~/lib/plazo-fijo-rates'
import type { PlazoFijoTableRow } from '~/types/investments'

export type LecapComparadorRow = {
  item: LecapItem
  calc: LecapCalculoResultado
  symbol: string
  days: number
  maturity: string
  precio1Vn: number
  gananciaDirecta: number
  /** TNA de mercado (Docta), sin comisión. */
  tna: number
  /** TNA tras comisión de compra de letras (+ IVA si aplica). */
  tnaNeta: number
  tem: number
  comisionPorcentaje: number
  /** Tramo de PF usado en vs PF (p. ej. "30", "60"); null si no aplica. */
  plazoFijoPlazoKey: string | null
}

const props = defineProps<{
  items: LecapItem[]
  comision: ComisionBrokerApi | null
  /** Monto global a invertir. */
  montoInvertir: number
  /** Banco de PF seleccionado; la TNA se resuelve por días al vto. de cada fila. */
  plazoFijoRow: PlazoFijoTableRow | null
}>()

const rows = computed<LecapComparadorRow[]>(() =>
  props.items.map((item) => {
    const comisionPorcentaje = costoCompraLetrasPct(props.comision, item.days)
    const pfMatch = props.plazoFijoRow
      ? resolvePlazoFijoRateForHorizon(props.plazoFijoRow, item.days, props.montoInvertir)
      : null
    const calc = calcularFilaLecap(
      {
        precioArs: item.price,
        tnaMercado: item.tna,
        dias: item.days,
        variacionPorcentaje: item.variacionPorcentaje,
      },
      {
        comisionPorcentaje,
        tnaPlazoFijoPorcentaje: pfMatch?.tna ?? 0,
        montoInvertir: props.montoInvertir,
        cantidadVn: null,
      },
    )

    return {
      item,
      calc,
      symbol: item.symbol,
      days: item.days,
      maturity: item.maturity,
      precio1Vn: calc.precio1Vn,
      gananciaDirecta: calc.gananciaDirecta,
      tna: item.tna,
      tnaNeta: calc.tna,
      tem: calc.tem,
      comisionPorcentaje,
      plazoFijoPlazoKey: pfMatch?.plazoKey ?? null,
    }
  }),
)

const sorting = ref([{ id: 'days', desc: false }])
const { rowSelection, onSelect, withSelection } = useComparableTableRows()

function formatPrecio1Vn(value: number): string {
  return new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  }).format(value)
}

function formatMoney(value: number | null | undefined, digits = 0): string {
  if (value == null || !Number.isFinite(value)) return '—'
  return `$${new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)}`
}

function formatMoneyDiff(value: number): string {
  const abs = new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.abs(value))
  if (value > 0) return `+$${abs}`
  if (value < 0) return `-$${abs}`
  return `$${abs}`
}

function formatCantidadVn(value: number): string {
  if (!(value > 0)) return '—'
  return new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value)
}

function formatPercent(value: number | null | undefined, digits = 2): string {
  if (value == null || !Number.isFinite(value)) return '—'
  const sign = value > 0 ? '+' : ''
  return `${sign}${(value * 100).toFixed(digits)}%`
}

function formatPercentPts(value: number | null | undefined, digits = 2): string {
  if (value == null || !Number.isFinite(value)) return '—'
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(digits)}%`
}

function formatDate(value: string): string {
  if (!value) return '—'
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year!, month! - 1, day)
  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
  }).format(date)
}

function formatPfPlazoHint(plazoKey: string | null): string | null {
  if (!plazoKey) return null
  const column = STANDARD_PLAZO_COLUMNS.find((c) => c.key === plazoKey)
  return column ? `PF ${column.label}` : `PF ${plazoKey}d`
}

type ColumnHelpKey =
  | 'symbol'
  | 'maturity'
  | 'days'
  | 'precio1Vn'
  | 'variacion'
  | 'precioConComision'
  | 'aRecibir1Vn'
  | 'vnARecibir'
  | 'totalARecibir'
  | 'gananciaDirecta'
  | 'tna'
  | 'tnaNeta'
  | 'tem'
  | 'plazoFijo'
  | 'vsPlazoFijo'

type ColumnHelp = {
  label: string
  fullLabel?: string
  description: string
  /** First click sorts highest first. */
  firstDesc?: boolean
}

/** Explicación breve de cada columna: se usa en los tooltips y en "¿Cómo leer esta tabla?". */
const COLUMN_HELP: Record<ColumnHelpKey, ColumnHelp> = {
  symbol: {
    label: 'Ticker',
    description: 'Código de la letra. L = LECAP, B = BONCAP.',
  },
  maturity: {
    label: 'Vto.',
    fullLabel: 'Vencimiento',
    description: 'Fecha en la que la letra paga el capital más los intereses.',
  },
  days: {
    label: 'Días',
    fullLabel: 'Días al vencimiento',
    description: 'Días corridos que faltan hasta el vencimiento.',
  },
  precio1Vn: {
    label: 'Precio',
    fullLabel: 'Precio por 1 VN',
    description: 'Cotización de mercado por cada 1 VN (cotización por 100 VN ÷ 100), sin comisión.',
  },
  variacion: {
    label: 'Var.',
    fullLabel: 'Variación diaria',
    description: 'Cuánto subió o bajó el precio respecto del cierre anterior.',
    firstDesc: true,
  },
  precioConComision: {
    label: 'P. c/com.',
    fullLabel: 'Precio con comisión',
    description:
      'Lo que pagás por cada 1 VN sumando la comisión de compra del broker (+ IVA si corresponde).',
  },
  aRecibir1Vn: {
    label: 'A recibir',
    fullLabel: 'A recibir al vencimiento por 1 VN',
    description: 'Pesos que paga cada 1 VN al vencimiento, implícitos en el precio y la TNA.',
    firstDesc: true,
  },
  vnARecibir: {
    label: 'VN',
    fullLabel: 'Valor nominal',
    description: 'Cantidad de VN que comprás con el monto ingresado (monto ÷ precio con comisión).',
    firstDesc: true,
  },
  totalARecibir: {
    label: 'Total',
    fullLabel: 'Total a recibir al vencimiento',
    description: 'Pesos que cobrás al vencimiento por todos tus VN (VN × a recibir por 1 VN).',
    firstDesc: true,
  },
  gananciaDirecta: {
    label: 'Gan.',
    fullLabel: 'Ganancia directa',
    description:
      'Rendimiento total hasta el vencimiento, ya descontada la comisión. No está anualizado.',
    firstDesc: true,
  },
  tna: {
    label: 'TNA',
    fullLabel: 'Tasa nominal anual de mercado',
    description: 'Tasa anual que paga la letra al precio de mercado, sin comisión del broker.',
    firstDesc: true,
  },
  tnaNeta: {
    label: 'TNA Neta',
    fullLabel: 'TNA neta de comisión',
    description:
      'La ganancia directa llevada a un año (× 365 ÷ días): lo que rinde en términos anuales después de la comisión.',
    firstDesc: true,
  },
  tem: {
    label: 'TEM',
    fullLabel: 'Tasa efectiva mensual',
    description:
      'Rendimiento mensual equivalente (base 30 días, con capitalización), neto de comisión.',
    firstDesc: true,
  },
  plazoFijo: {
    label: 'PF',
    fullLabel: 'Plazo fijo equivalente',
    description:
      'Lo que tendrías al vencimiento si pusieras el mismo monto en un plazo fijo del banco elegido (tasa del tramo más largo que entra en esos días). Requiere 30 días o más.',
    firstDesc: true,
  },
  vsPlazoFijo: {
    label: 'vs PF',
    fullLabel: 'Diferencia contra plazo fijo',
    description:
      'Total de la letra menos el monto del plazo fijo, en pesos y en % del monto invertido. Positivo = rinde más la letra.',
    firstDesc: true,
  },
}

const COLUMN_HELP_LIST = Object.values(COLUMN_HELP)

const helpOpen = ref(false)

function helpHeader(key: ColumnHelpKey) {
  const help = COLUMN_HELP[key]
  return createSortableHeader(help.label, help.fullLabel, help.description, help.firstDesc)
}

function createSortableHeader(
  label: string,
  fullLabel?: string,
  description?: string,
  firstDesc = false,
) {
  return ({ column }: { column: any }) => {
    const isSorted = column.getIsSorted()
    const button = h(UButton, {
      color: 'neutral',
      variant: 'ghost',
      size: 'sm',
      label,
      icon: isSorted
        ? isSorted === 'asc'
          ? 'i-lucide-arrow-up-narrow-wide'
          : 'i-lucide-arrow-down-wide-narrow'
        : 'i-lucide-arrow-up-down',
      class: '-mx-1.5 px-1 font-semibold',
      onClick: () => column.toggleSorting(nextTableSortDesc(column.getIsSorted(), firstDesc)),
    })
    return withHeaderTooltip(button, fullLabel, description)
  }
}

const hasMonto = computed(() => props.montoInvertir > 0)

const columns = computed<TableColumn<LecapComparadorRow>[]>(() => [
  {
    accessorKey: 'symbol',
    header: helpHeader('symbol'),
    cell: ({ row }) =>
      h('div', { class: 'flex items-center gap-1' }, [
        h('span', { class: 'font-semibold text-neutral-900 dark:text-white' }, row.original.symbol),
        h(
          UBadge,
          {
            variant: 'soft',
            size: 'xs',
            color: row.original.item.type === 'BONCAP' ? 'primary' : 'success',
            class: 'font-semibold px-1',
          },
          () => (row.original.item.type === 'BONCAP' ? 'B' : 'L'),
        ),
      ]),
  },
  {
    accessorKey: 'maturity',
    header: helpHeader('maturity'),
    cell: ({ row }) =>
      h('div', { class: 'tabular-nums text-muted' }, formatDate(row.original.maturity)),
  },
  {
    accessorKey: 'days',
    header: helpHeader('days'),
    meta: { class: { th: 'text-right', td: 'text-right' } },
    cell: ({ row }) => h('div', { class: 'tabular-nums' }, String(row.original.days)),
  },
  {
    accessorKey: 'precio1Vn',
    header: helpHeader('precio1Vn'),
    meta: { class: { th: 'text-right', td: 'text-right' } },
    cell: ({ row }) =>
      h(
        'div',
        {
          class: 'tabular-nums font-semibold text-primary-800 dark:text-primary-200',
        },
        formatPrecio1Vn(row.original.precio1Vn),
      ),
  },
  {
    id: 'variacion',
    accessorFn: (row) => row.item.variacionPorcentaje ?? Number.NEGATIVE_INFINITY,
    header: helpHeader('variacion'),
    meta: { class: { th: 'text-right', td: 'text-right' } },
    cell: ({ row }) => {
      const v = row.original.item.variacionPorcentaje
      if (v == null) return h('div', { class: 'text-muted' }, '—')
      const cls = v >= 0 ? 'text-green-800 dark:text-green-200' : 'text-red-800 dark:text-red-200'
      return h('div', { class: `tabular-nums ${cls}` }, formatPercentPts(v))
    },
  },
  {
    id: 'precioConComision',
    accessorFn: (row) => row.calc.precioConComision,
    header: helpHeader('precioConComision'),
    meta: { class: { th: 'text-right', td: 'text-right' } },
    cell: ({ row }) =>
      h('div', { class: 'tabular-nums' }, formatPrecio1Vn(row.original.calc.precioConComision)),
  },
  {
    id: 'aRecibir1Vn',
    accessorFn: (row) => row.calc.aRecibir1Vn,
    header: helpHeader('aRecibir1Vn'),
    meta: { class: { th: 'text-right', td: 'text-right' } },
    cell: ({ row }) =>
      h('div', { class: 'tabular-nums' }, formatPrecio1Vn(row.original.calc.aRecibir1Vn)),
  },
  {
    id: 'vnARecibir',
    accessorFn: (row) => row.calc.vnARecibir,
    header: helpHeader('vnARecibir'),
    meta: { class: { th: 'text-right', td: 'text-right' } },
    cell: ({ row }) =>
      h('div', { class: 'tabular-nums' }, formatCantidadVn(row.original.calc.vnARecibir)),
  },
  {
    id: 'totalARecibir',
    accessorFn: (row) => row.calc.totalARecibir,
    header: helpHeader('totalARecibir'),
    meta: { class: { th: 'text-right', td: 'text-right' } },
    cell: ({ row }) =>
      h(
        'div',
        { class: 'tabular-nums font-medium' },
        row.original.calc.totalARecibir > 0 ? formatMoney(row.original.calc.totalARecibir) : '—',
      ),
  },
  {
    accessorKey: 'gananciaDirecta',
    header: helpHeader('gananciaDirecta'),
    meta: { class: { th: 'text-right', td: 'text-right' } },
    cell: ({ row }) => {
      const v = row.original.gananciaDirecta
      const cls = v >= 0 ? 'text-green-800 dark:text-green-200' : 'text-red-800 dark:text-red-200'
      return h('div', { class: `tabular-nums font-semibold ${cls}` }, formatPercent(v))
    },
  },
  {
    accessorKey: 'tna',
    header: helpHeader('tna'),
    meta: { class: { th: 'text-right', td: 'text-right' } },
    cell: ({ row }) =>
      h(
        'div',
        { class: 'tabular-nums font-semibold text-green-800 dark:text-green-200' },
        formatPercent(row.original.tna),
      ),
  },
  {
    accessorKey: 'tnaNeta',
    header: helpHeader('tnaNeta'),
    meta: { class: { th: 'text-right', td: 'text-right' } },
    cell: ({ row }) =>
      h(
        'div',
        { class: 'tabular-nums font-semibold text-primary-800 dark:text-primary-200' },
        formatPercent(row.original.tnaNeta),
      ),
  },
  {
    accessorKey: 'tem',
    header: helpHeader('tem'),
    meta: { class: { th: 'text-right', td: 'text-right' } },
    cell: ({ row }) =>
      h(
        'div',
        { class: 'tabular-nums font-semibold text-sky-600 dark:text-sky-400' },
        formatPercent(row.original.tem),
      ),
  },
  {
    id: 'plazoFijo',
    accessorFn: (row) => row.calc.plazoFijoMonto ?? Number.NEGATIVE_INFINITY,
    header: helpHeader('plazoFijo'),
    meta: { class: { th: 'text-right', td: 'text-right' } },
    cell: ({ row }) => {
      const monto = row.original.calc.plazoFijoMonto
      const hint = formatPfPlazoHint(row.original.plazoFijoPlazoKey)
      if (monto == null) return h('div', { class: 'text-muted' }, '—')
      return h('div', { class: 'tabular-nums leading-tight' }, [
        h('div', formatMoney(monto)),
        hint ? h('div', { class: 'text-[0.65rem] text-muted' }, hint) : null,
      ])
    },
  },
  {
    id: 'vsPlazoFijo',
    accessorFn: (row) => row.calc.vsPlazoFijo ?? Number.NEGATIVE_INFINITY,
    header: helpHeader('vsPlazoFijo'),
    meta: { class: { th: 'text-right', td: 'text-right' } },
    cell: ({ row }) => {
      const v = row.original.calc.vsPlazoFijo
      const pct = row.original.calc.vsPlazoFijoPorcentaje
      if (v == null) return h('div', { class: 'text-muted' }, '—')
      const cls = v >= 0 ? 'text-green-800 dark:text-green-200' : 'text-red-800 dark:text-red-200'
      const label =
        pct != null ? `${formatMoneyDiff(v)} (${formatPercent(pct)})` : formatMoneyDiff(v)
      return h('div', { class: `tabular-nums font-medium whitespace-nowrap ${cls}` }, label)
    },
  },
])
</script>

<template>
  <div class="space-y-3">
    <UCollapsible v-model:open="helpOpen">
      <UButton
        color="neutral"
        variant="ghost"
        size="sm"
        icon="i-lucide-circle-help"
        :trailing-icon="helpOpen ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'"
        label="¿Cómo leer esta tabla?"
        class="-mx-2"
      />

      <template #content>
        <dl
          class="mt-2 grid gap-x-6 gap-y-2 rounded-lg border border-default p-3 text-xs sm:grid-cols-2"
        >
          <div v-for="help in COLUMN_HELP_LIST" :key="help.label" class="leading-relaxed">
            <dt class="inline font-semibold text-highlighted">
              {{ help.label
              }}<template v-if="help.fullLabel && help.fullLabel !== help.label">
                ({{ help.fullLabel }})</template
              >:
            </dt>
            <dd class="inline text-muted">{{ help.description }}</dd>
          </div>
        </dl>
      </template>
    </UCollapsible>

    <!-- Mobile: lista -->
    <div class="sm:hidden flex flex-col gap-3">
      <div
        v-for="{ item, calc } in rows"
        :key="item.symbol"
        class="rounded-lg border border-neutral-200 dark:border-neutral-800 px-3 py-3 space-y-2"
      >
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0 space-y-1">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="font-bold text-neutral-900 dark:text-white">{{ item.symbol }}</span>
              <UBadge
                variant="soft"
                size="xs"
                :color="item.type === 'BONCAP' ? 'primary' : 'success'"
                class="font-bold"
              >
                {{ item.type === 'BONCAP' ? 'B' : 'L' }}
              </UBadge>
            </div>
            <p class="text-xs text-muted">{{ formatDate(item.maturity) }} · {{ item.days }} días</p>
            <p class="text-xs text-muted tabular-nums">
              Precio {{ formatPrecio1Vn(calc.precio1Vn) }}
              <span
                v-if="item.variacionPorcentaje != null"
                :class="
                  item.variacionPorcentaje >= 0
                    ? 'text-green-800 dark:text-green-200'
                    : 'text-red-800 dark:text-red-200'
                "
              >
                · {{ formatPercentPts(item.variacionPorcentaje) }}
              </span>
            </p>
          </div>
          <div class="text-right shrink-0 space-y-0.5">
            <div
              class="font-bold tabular-nums"
              :class="
                calc.gananciaDirecta >= 0
                  ? 'text-green-800 dark:text-green-200'
                  : 'text-red-800 dark:text-red-200'
              "
            >
              {{ formatPercent(calc.gananciaDirecta) }}
            </div>
            <div class="text-xs text-muted">Ganancia</div>
            <div class="text-xs tabular-nums text-green-800 dark:text-green-200">
              TNA {{ formatPercent(item.tna) }}
            </div>
            <div class="text-xs tabular-nums text-primary-800 dark:text-primary-200">
              TNA Neta {{ formatPercent(calc.tna) }}
            </div>
            <div class="text-xs tabular-nums text-sky-600 dark:text-sky-400">
              TEM {{ formatPercent(calc.tem) }}
            </div>
          </div>
        </div>

        <div
          v-if="hasMonto"
          class="text-xs text-muted flex flex-wrap justify-between gap-2 tabular-nums border-t border-neutral-200 dark:border-neutral-800 pt-2"
        >
          <span>VN {{ formatCantidadVn(calc.vnARecibir) }}</span>
          <span>Total {{ formatMoney(calc.totalARecibir) }}</span>
          <span
            v-if="calc.vsPlazoFijo != null"
            class="text-right"
            :class="
              calc.vsPlazoFijo >= 0
                ? 'text-green-800 dark:text-green-200'
                : 'text-red-800 dark:text-red-200'
            "
          >
            vs PF {{ formatMoneyDiff(calc.vsPlazoFijo)
            }}<template v-if="calc.vsPlazoFijoPorcentaje != null">
              ({{ formatPercent(calc.vsPlazoFijoPorcentaje) }})</template
            >
          </span>
        </div>
      </div>
    </div>

    <!-- sm+: tabla -->
    <div class="hidden sm:block border border-default rounded-lg overflow-hidden">
      <div class="overflow-x-auto">
        <UTable
          v-model:sorting="sorting"
          v-model:row-selection="rowSelection"
          :data="rows"
          :columns="withSelection(columns)"
          :get-row-id="(row) => row.symbol"
          :on-select="onSelect"
          class="w-full"
        >
          <template #empty>
            <div class="py-12 text-center text-muted">No hay LECAPs o BONCAPs disponibles.</div>
          </template>
        </UTable>
      </div>
    </div>

    <p class="text-xs text-muted leading-relaxed max-w-4xl">
      L = LECAP, B = BONCAP. Los valores netos incluyen la comisión de letras del broker elegido (+
      IVA si corresponde). TNA de mercado: Docta. Pasá el mouse por cada columna o abrí «¿Cómo leer
      esta tabla?» para ver qué significa cada dato.
    </p>
  </div>
</template>
