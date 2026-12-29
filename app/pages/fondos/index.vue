<script setup lang="ts">
import { h, resolveComponent } from 'vue'
import { getPaginationRowModel } from '@tanstack/vue-table'
import { useRouteQuery } from '@vueuse/router'
import type { TableColumn, TabsItem } from '@nuxt/ui'
import { ogUpdatedAtDate, top3Funds } from '~/utils/og-data'
import ComisionesBrokersCta from '~/components/ComisionesBrokersCta.vue'
import { getFundDetailPath } from '~/lib/funds-detail'
import { nextTableSortDesc } from '~/lib/table-sort'
import { withHeaderTooltip } from '~/lib/table-header-tooltip'
import { getVariableFundRiskLevel } from '~/lib/variable-fund-risk'
import { FUND_ACTIVE_REPORT_MAX_AGE_DAYS } from '~/lib/fci-fund-active'
import {
  formatArsEquivalentHint,
  formatCompactNumber,
  formatCompactPatrimonio,
  formatCurrency,
  formatDate,
  formatDecimal,
  formatPercentAuto,
  isUsdCurrency,
  metricTone,
  normalizeCurrencyCode,
  toArsPatrimonio,
} from '~/lib/fci-fund-formatters'
import {
  groupFundCatalogRows,
  toFlatFundCatalogRows,
  type FundCatalogGroupRow,
} from '~/lib/fci-fund-groups'
import {
  summarizeFundsByEntity,
  isFundEntitySummary,
  type CatalogVista,
  type FundEntitySummary,
} from '~/lib/fci-fund-entity-views'
import {
  FCI_COMPARE_MAX_COUNT,
  getFundsCompareTo,
  isFciCompareCurrency,
  type FciCompareCurrency,
} from '~/lib/fci-fund-compare'

definePageMeta({
  layout: 'fondos',
  pageTitle: 'Fondos Comunes de Inversión (FCI)',
  pageDescription:
    'Consultá y compará todos los FCI disponibles en Argentina. Información actualizada diariamente con datos de rendimiento y patrimonio.',
})

const UButton = resolveComponent('UButton')
const UBadge = resolveComponent('UBadge')
const NuxtLink = resolveComponent('NuxtLink')
const table = useTemplateRef<{ tableApi?: any }>('table')
const compareSelectionCurrency = ref<FciCompareCurrency | null>(null)

const {
  rowSelection,
  onSelect: toggleCompareSelection,
  withSelection,
  clearSelection,
} = useComparableTableRows({
  modifierOnly: true,
  canSelectRow: (row) => {
    const currency = getSelectableFundCurrency(row.original)
    if (!currency) return true
    const locked = compareSelectionCurrency.value
    if (!locked) return true
    return currency === locked
  },
})

function getSelectableFundCurrency(original: unknown): FciCompareCurrency | null {
  if (!original || isFundEntitySummary(original as FundEntitySummary)) return null
  const fund = original as FundCatalogGroupRow
  const code = normalizeCurrencyCode(fund.monedaInversion || fund.moneda)
  return isFciCompareCurrency(code) ? code : null
}

const groupByClassQuery = useRouteQuery<'1' | '0'>('agrupar', '1')
const groupByClass = computed({
  get: () => groupByClassQuery.value !== '0',
  set: (value: boolean) => {
    groupByClassQuery.value = value ? '1' : '0'
  },
})

const catalogVistaQuery = useRouteQuery<CatalogVista>('vista', 'fondos')
const catalogVista = computed({
  get: () => {
    const value = catalogVistaQuery.value
    if (value === 'administradoras' || value === 'depositarias') return value
    return 'fondos'
  },
  set: (value: CatalogVista) => {
    catalogVistaQuery.value = value === 'fondos' ? 'fondos' : value
  },
})

const vistaTabs = computed<TabsItem[]>(() => [
  { label: 'Fondos', value: 'fondos', icon: 'i-lucide-layout-list' },
  { label: 'Administradoras', value: 'administradoras', icon: 'i-lucide-briefcase' },
  { label: 'Depositarias', value: 'depositarias', icon: 'i-lucide-landmark' },
])

const currencyTabs = computed<TabsItem[]>(() => [
  { label: 'Todos', value: 'all' },
  { label: 'ARS', value: 'ARS' },
  { label: 'USD', value: 'USD' },
])

const isFondosVista = computed(() => catalogVista.value === 'fondos')

const expanded = ref<Record<string, boolean>>({})

function formatRatePercent(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return null
  return new Intl.NumberFormat('es-AR', {
    style: 'percent',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

function mutedDash() {
  return h('span', { class: 'text-muted' }, '—')
}

function renderFundCatalogNameCell(
  original: FundCatalogGroupRow,
  {
    depthClass = '',
    rowDepth = 0,
    classBadgeAtDepth = null,
  }: {
    depthClass?: string
    rowDepth?: number
    classBadgeAtDepth?: number | null
  } = {},
) {
  const label = original.displayName || original.fondo
  const currencyCode = normalizeCurrencyCode(original.monedaInversion || original.moneda)
  const nameNode = original.isGroup
    ? h('div', { class: 'font-medium text-highlighted truncate' }, label)
    : h(
        NuxtLink,
        {
          to: getFundDetailPath(original.fondo),
          class: 'font-medium text-highlighted truncate hover:underline focus-visible:underline',
          onClick: (event: Event) => event.stopPropagation(),
        },
        () => label,
      )

  return h('div', { class: `flex items-center gap-2 min-w-0 ${depthClass}` }, [
    nameNode,
    h(
      UBadge,
      {
        color: isUsdCurrency(currencyCode) ? 'primary' : 'neutral',
        variant: 'subtle',
        size: 'sm',
        class: 'shrink-0 tabular-nums',
      },
      () => currencyCode,
    ),
    original.isGroup
      ? h(
          UBadge,
          { color: 'neutral', variant: 'subtle', size: 'sm', class: 'shrink-0' },
          () => `${original.classCount} clases`,
        )
      : original.classLabel && classBadgeAtDepth === rowDepth
        ? h(
            UBadge,
            { color: 'neutral', variant: 'outline', size: 'sm', class: 'shrink-0' },
            () => original.classLabel,
          )
        : null,
  ])
}

function finiteOrUndefined(value: number | null | undefined) {
  return value == null || !Number.isFinite(value) ? undefined : value
}

const { allFundsCache, data: fundsData, fetch: fetchPageFunds } = useFunds()
const { allFunds, loading, error } = useFondosCatalog()
const { usdArsRate } = useDolarBolsa()
const {
  searchQuery,
  selectedTipo,
  selectedHorizonte,
  selectedMoneda,
  selectedRegion,
  selectedAdministradora,
  selectedDepositaria,
  selectedPlazo,
  tipoItems,
  horizonteItems,
  monedaItems,
  regionItems,
  administradoraItems,
  depositariaItems,
  plazoItems,
  onlyActiveFunds,
  hasActiveFilters,
  activeFilterCount,
  clearFilters,
  filteredFunds,
  pageSizeOptions,
  currentPage,
  pageSize,
  pagination,
  stats,
} = useFondosFilters(allFunds)

const filtersOpen = ref(false)

function catalogRowCurrency(row: FundCatalogGroupRow) {
  return row.monedaInversion || row.moneda
}

function catalogRowPatrimonioValue(row: FundCatalogGroupRow) {
  return row.isGroup ? row.patrimonioTotal : row.patrimonio
}

/** Valor comparable en ARS para ordenar (USD → MEP). */
function catalogRowPatrimonioSortValue(row: FundCatalogGroupRow) {
  const value = catalogRowPatrimonioValue(row)
  const currency = catalogRowCurrency(row)
  if (isUsdCurrency(currency)) {
    return toArsPatrimonio(value, currency, usdArsRate.value) ?? undefined
  }
  return finiteOrUndefined(value)
}

function renderPatrimonioCell(
  value: number | null | undefined,
  options: {
    currency?: string | null
    emphasize?: boolean
    footnote?: string | null
  } = {},
) {
  const currency = options.currency
  const formatted = formatCompactPatrimonio(value, currency)

  if (formatted === '—') return mutedDash()

  const hint = formatArsEquivalentHint(value, currency, usdArsRate.value)

  return h(
    'div',
    {
      class: `text-right text-sm ${options.emphasize ? 'font-medium' : ''}`,
    },
    [
      formatted,
      hint ? h('span', { class: 'block text-[10px] text-muted font-normal' }, hint) : null,
      options.footnote
        ? h('span', { class: 'block text-[10px] text-muted font-normal' }, options.footnote)
        : null,
    ],
  )
}

const tableData = computed(() => {
  if (groupByClass.value) {
    return groupFundCatalogRows(filteredFunds.value)
  }
  return toFlatFundCatalogRows(filteredFunds.value)
})

const entityTableData = computed(() => {
  const rate = usdArsRate.value
  if (catalogVista.value === 'administradoras') {
    return summarizeFundsByEntity(filteredFunds.value, 'administradora', rate)
  }
  if (catalogVista.value === 'depositarias') {
    return summarizeFundsByEntity(filteredFunds.value, 'depositaria', rate)
  }
  return [] as FundEntitySummary[]
})

const activeTableData = computed(() =>
  isFondosVista.value ? tableData.value : entityTableData.value,
)

const groupedFundsCount = computed(() => tableData.value.length)
const multiClassGroupsCount = computed(() => tableData.value.filter((row) => row.isGroup).length)

const tableTotalPages = computed(() =>
  Math.max(1, Math.ceil(activeTableData.value.length / pageSize.value)),
)

const tablePageRange = computed(() => {
  if (!activeTableData.value.length) {
    return { from: 0, to: 0 }
  }

  const from = (currentPage.value - 1) * pageSize.value + 1
  const to = Math.min(currentPage.value * pageSize.value, activeTableData.value.length)

  return { from, to }
})

watch(catalogVista, () => {
  expanded.value = {}
  currentPage.value = 1
  sorting.value = [{ id: 'patrimonio', desc: true }]
  clearSelection()
})

watch(groupByClass, () => {
  expanded.value = {}
  currentPage.value = 1
  clearSelection()
})

watch(selectedMoneda, () => {
  currentPage.value = 1
  clearSelection()
})

watch(
  [rowSelection, selectedMoneda],
  () => {
    const selected = table.value?.tableApi?.getSelectedRowModel()?.rows ?? []
    for (const row of selected) {
      const currency = getSelectableFundCurrency(row.original)
      if (currency) {
        compareSelectionCurrency.value = currency
        return
      }
    }

    if (selectedMoneda.value === 'ARS' || selectedMoneda.value === 'USD') {
      compareSelectionCurrency.value = selectedMoneda.value
      return
    }

    compareSelectionCurrency.value = null
  },
  { deep: true, immediate: true },
)

watch(tableTotalPages, (value) => {
  if (currentPage.value > value) {
    currentPage.value = value
  }
})

const { data: ogItems } = await useAsyncData('og-fondos', async () => {
  await fetchPageFunds()
  const accountsFunds = allFundsCache.value.filter((i) => i?.meta?.showInAccounts)
  const mercadoDineroFunds = (fundsData.value?.mercadoDinero ?? []).filter(
    (i) => i?.meta?.showInFunds,
  )
  const combined = [...accountsFunds, ...mercadoDineroFunds]
  const seen = new Set<string>()
  const resolved = combined.filter((item) => {
    const key = `${item.fondo}-${item.institution}-${item.displayName}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  const riesgoMuyBajo = resolved.filter((f) => getVariableFundRiskLevel(f) === 'muyBajo')
  return top3Funds(
    riesgoMuyBajo.map((f) => ({
      fondo: f.fondo,
      displayName: f.displayName,
      tna: f.tna,
      meta: f.meta,
    })),
  )
})

defineOgImage('ComparaTasas.takumi', {
  title: 'Top Fondos Money Market',
  items: ogItems.value ?? [],
  updatedAt: ogUpdatedAtDate(),
})

useSeoMeta({
  title: 'Fondos Comunes de Inversión (FCI)',
  description:
    'Consultá y compará todos los fondos comunes de inversión (FCI) en Argentina. Información actualizada con datos de rendimiento y patrimonio.',
  ogTitle: 'Fondos Comunes de Inversión (FCI) - Compara Tasas',
  ogDescription:
    'Consultá y compará todos los fondos comunes de inversión (FCI) en Argentina. Información actualizada con datos de rendimiento y patrimonio.',
  twitterTitle: 'Fondos Comunes de Inversión (FCI) - Compara Tasas',
  twitterDescription:
    'Consultá y compará todos los fondos comunes de inversión (FCI) en Argentina. Información actualizada con datos de rendimiento y patrimonio.',
})

useHead({
  link: [
    { rel: 'canonical', href: 'https://comparatasas.ar/fondos' },
    { rel: 'alternate', hreflang: 'es-AR', href: 'https://comparatasas.ar/fondos' },
    { rel: 'alternate', hreflang: 'x-default', href: 'https://comparatasas.ar/fondos' },
  ],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: 'Fondos Comunes de Inversión - Compara Tasas',
        description: 'Comparativa de fondos comunes de inversión (FCI) en Argentina.',
        publisher: {
          '@type': 'Organization',
          name: 'Compara Tasas',
          url: 'https://comparatasas.ar',
        },
      }),
    },
  ],
})

function getSortableHeader(
  label: string,
  align: 'left' | 'right' | 'center' = 'left',
  fullLabel?: string,
  firstDesc = false,
) {
  return ({ column }: { column: any }) => {
    const isSorted = column.getIsSorted()

    const button = h(UButton, {
      color: 'neutral',
      variant: 'ghost',
      size: 'xs',
      label,
      icon: isSorted
        ? isSorted === 'asc'
          ? 'i-lucide-arrow-up-narrow-wide'
          : 'i-lucide-arrow-down-wide-narrow'
        : 'i-lucide-arrow-up-down',
      class: ['-mx-1.5', isSorted ? 'text-highlighted' : 'text-muted hover:text-highlighted'],
      ui: {
        label: 'font-medium',
        leadingIcon: 'size-3.5 opacity-70',
      },
      onClick: () => column.toggleSorting(nextTableSortDesc(column.getIsSorted(), firstDesc)),
    })

    const content = withHeaderTooltip(button, fullLabel)
    if (align === 'right') {
      return h('div', { class: 'text-right' }, content)
    }
    if (align === 'center') {
      return h('div', { class: 'text-center' }, content)
    }
    return content
  }
}

/** Marks the 30d and TNA columns for the page guide. */
function withReturnsGuide<T>(render: (context: T) => any) {
  return (context: T) => h('div', { 'data-guide': 'funds-returns' }, [render(context)])
}

// A click that ends a text selection (drag or double-click) must not expand/navigate.
function hasTextSelection() {
  return !!window.getSelection()?.toString()
}

function handleFundRowSelect(e: Event, row: any) {
  if (toggleCompareSelection(row, e)) return
  if (hasTextSelection()) return
  if (row?.getCanExpand?.()) {
    row.toggleExpanded()
    return
  }
  const original = row?.original as FundCatalogGroupRow | undefined
  const fundName = original?.primaryFondo || original?.fondo
  if (!fundName) return
  navigateTo(getFundDetailPath(fundName))
}

function handleEntityRowSelect(e: Event, row: any) {
  if (toggleCompareSelection(row, e)) return
  if (hasTextSelection()) return
  const original = row?.original
  if (!original) return

  if (isFundEntitySummary(original)) {
    if (row.getCanExpand?.()) row.toggleExpanded()
    return
  }

  handleFundRowSelect(e, row)
}

function entityDepthClass(depth: number) {
  if (depth <= 0) return ''
  if (depth === 1) return 'pl-4'
  return 'pl-8'
}

const entityColumns: TableColumn<FundEntitySummary>[] = [
  {
    id: 'expand',
    enableHiding: false,
    enableSorting: false,
    header: () => null,
    cell: ({ row }) => {
      if (!row.getCanExpand()) return null

      return h(UButton, {
        color: 'neutral',
        variant: 'ghost',
        size: 'xs',
        square: true,
        icon: row.getIsExpanded() ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right',
        onClick: (event: Event) => {
          event.stopPropagation()
          row.toggleExpanded()
        },
      })
    },
  },
  {
    id: 'name',
    accessorFn: (row) => (isFundEntitySummary(row) ? row.name : row.displayName || row.fondo),
    header: getSortableHeader('Nombre'),
    cell: ({ row }) => {
      const original = row.original as FundEntitySummary | FundCatalogGroupRow
      const depthClass = entityDepthClass(row.depth)

      if (isFundEntitySummary(original)) {
        return h('div', { class: `min-w-0 ${depthClass}` }, [
          h('div', { class: 'font-medium text-highlighted truncate' }, original.name),
        ])
      }

      return renderFundCatalogNameCell(original, {
        depthClass,
        rowDepth: row.depth,
        classBadgeAtDepth: 1,
      })
    },
  },
  {
    id: 'fondos',
    accessorFn: (row) => (isFundEntitySummary(row) ? row.fondos : undefined),
    header: getSortableHeader('Fondos', 'right', undefined, true),
    cell: ({ row }) => {
      const original = row.original as FundEntitySummary | FundCatalogGroupRow
      if (!isFundEntitySummary(original)) return mutedDash()
      return h('div', { class: 'text-right text-sm tabular-nums' }, String(original.fondos))
    },
    sortUndefined: 'last',
    sortingFn: 'basic',
  },
  {
    id: 'clases',
    accessorFn: (row) => (isFundEntitySummary(row) ? row.clases : row.isGroup ? row.classCount : 1),
    header: getSortableHeader('Clases', 'right', undefined, true),
    cell: ({ row }) => {
      const original = row.original as FundEntitySummary | FundCatalogGroupRow
      const value = isFundEntitySummary(original)
        ? original.clases
        : original.isGroup
          ? original.classCount
          : 1
      return h('div', { class: 'text-right text-sm tabular-nums' }, String(value))
    },
  },
  {
    id: 'typeLabel',
    accessorFn: (row) => (isFundEntitySummary(row) ? undefined : row.typeLabel),
    header: getSortableHeader('Tipo'),
    cell: ({ row }) => {
      const original = row.original as FundEntitySummary | FundCatalogGroupRow
      if (isFundEntitySummary(original)) {
        return h('div', { class: 'text-sm text-muted' }, `${original.tipos} tipos`)
      }
      if (!original.typeLabel || original.typeLabel === '—') return mutedDash()
      return h('div', { class: 'text-sm' }, original.typeLabel)
    },
    sortUndefined: 'last',
    sortingFn: 'basic',
  },
  {
    id: 'patrimonio',
    accessorFn: (row) =>
      finiteOrUndefined(
        isFundEntitySummary(row) ? row.patrimonio : catalogRowPatrimonioSortValue(row),
      ),
    header: getSortableHeader('Patrimonio', 'right', undefined, true),
    cell: ({ row }) => {
      const original = row.original as FundEntitySummary | FundCatalogGroupRow
      if (isFundEntitySummary(original)) {
        const formatted = formatCompactNumber(original.patrimonio)
        if (formatted === '—') return mutedDash()
        return h('div', { class: 'text-right text-sm font-medium' }, [
          formatted,
          original.patrimonioEnArs
            ? h('span', { class: 'block text-[10px] text-muted font-normal' }, 'ARS · USD×MEP')
            : null,
        ])
      }
      return renderPatrimonioCell(catalogRowPatrimonioValue(original), {
        currency: catalogRowCurrency(original),
        emphasize: original.isGroup,
        footnote: original.isGroup ? 'suma clases' : null,
      })
    },
    sortUndefined: 'last',
    sortingFn: 'basic',
  },
]

const columns: TableColumn<FundCatalogGroupRow>[] = [
  {
    id: 'expand',
    enableHiding: false,
    enableSorting: false,
    header: () => null,
    cell: ({ row }) => {
      if (!row.getCanExpand()) return null

      return h(UButton, {
        color: 'neutral',
        variant: 'ghost',
        size: 'xs',
        square: true,
        icon: row.getIsExpanded() ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right',
        onClick: (event: Event) => {
          event.stopPropagation()
          row.toggleExpanded()
        },
      })
    },
  },
  {
    accessorKey: 'displayName',
    header: getSortableHeader('Fondo'),
    cell: ({ row }) => {
      const original = row.original
      const depthClass = row.depth === 1 ? 'pl-4' : row.depth > 1 ? 'pl-8' : ''

      return renderFundCatalogNameCell(original, {
        depthClass,
        rowDepth: row.depth,
        classBadgeAtDepth: 0,
      })
    },
    meta: {
      class: {
        th: 'whitespace-nowrap',
        td: 'max-w-xs whitespace-nowrap',
      },
    },
  },
  {
    accessorKey: 'typeLabel',
    header: getSortableHeader('Tipo'),
    cell: ({ row }) => {
      const label = row.original.typeLabel
      if (!label || label === '—') return mutedDash()
      return h('div', { class: 'text-sm' }, label)
    },
  },
  {
    accessorKey: 'horizonte',
    header: getSortableHeader('Horizonte'),
    cell: ({ row }) => {
      const horizonte = row.original.horizonte
      if (!horizonte) return mutedDash()
      return h('div', { class: 'text-sm' }, horizonte)
    },
  },
  {
    accessorKey: 'administradora',
    header: getSortableHeader('Administradora'),
    cell: ({ row }) => {
      const value = row.original.administradora
      if (!value) return mutedDash()
      return h('div', { class: 'text-sm truncate max-w-[10rem]', title: value }, value)
    },
  },
  {
    accessorKey: 'depositaria',
    header: getSortableHeader('Depositaria'),
    cell: ({ row }) => {
      const value = row.original.depositaria
      if (!value) return mutedDash()
      return h('div', { class: 'text-sm truncate max-w-[10rem]', title: value }, value)
    },
  },
  {
    id: 'retorno1d',
    accessorFn: (row) => finiteOrUndefined(row.retorno1d),
    header: getSortableHeader('1d', 'right', 'Retorno últimos 7 días', true),
    cell: ({ row }) => {
      const value = row.original.retorno1d
      const formatted = formatPercentAuto(value)
      if (formatted === '—') return mutedDash()
      return h('div', { class: `text-right font-medium text-sm ${metricTone(value)}` }, formatted)
    },
    sortUndefined: 'last',
    sortingFn: 'basic',
  },
  {
    id: 'retorno30d',
    accessorFn: (row) => finiteOrUndefined(row.retorno30d),
    header: withReturnsGuide(getSortableHeader('30d', 'right', 'Retorno últimos 30 días', true)),
    cell: withReturnsGuide(({ row }) => {
      const value = row.original.retorno30d
      const formatted = formatPercentAuto(value)
      if (formatted === '—') return mutedDash()
      return h('div', { class: `text-right font-medium text-sm ${metricTone(value)}` }, formatted)
    }),
    sortUndefined: 'last',
    sortingFn: 'basic',
  },
  {
    id: 'tna',
    accessorFn: (row) => finiteOrUndefined(row.tna),
    header: withReturnsGuide(getSortableHeader('TNA est.', 'right', 'TNA estimada anual', true)),
    cell: withReturnsGuide(({ row }) => {
      const formatted = formatRatePercent(row.original.tna)
      if (!formatted) return mutedDash()
      return h(
        'div',
        {
          class: `text-right font-semibold text-sm tabular-nums ${metricTone(row.original.tna != null ? row.original.tna * 100 : null)}`,
        },
        formatted,
      )
    }),
    sortUndefined: 'last',
    sortingFn: 'basic',
  },
  {
    id: 'retornoYtd',
    accessorFn: (row) => finiteOrUndefined(row.retornoYtd),
    header: getSortableHeader('YTD', 'right', 'Retorno acumulado en el año (YTD)', true),
    cell: ({ row }) => {
      const value = row.original.retornoYtd
      const formatted = formatPercentAuto(value)
      if (formatted === '—') return mutedDash()
      return h('div', { class: `text-right font-medium text-sm ${metricTone(value)}` }, formatted)
    },
    sortUndefined: 'last',
    sortingFn: 'basic',
  },
  {
    id: 'vcp',
    accessorFn: (row) => finiteOrUndefined(row.vcp),
    header: getSortableHeader('VCP', 'right', 'Valor de la cuotaparte'),
    cell: ({ row }) => {
      const formatted = formatDecimal(row.original.vcp)
      if (formatted === '—') return mutedDash()
      return h('div', { class: 'text-right font-mono text-sm' }, formatted)
    },
    sortUndefined: 'last',
    sortingFn: 'basic',
  },
  {
    id: 'patrimonio',
    accessorFn: (row) => catalogRowPatrimonioSortValue(row),
    header: getSortableHeader('Patrimonio', 'right', undefined, true),
    cell: ({ row }) =>
      renderPatrimonioCell(catalogRowPatrimonioValue(row.original), {
        currency: catalogRowCurrency(row.original),
        emphasize: row.original.isGroup,
        footnote: row.original.isGroup ? 'suma clases' : null,
      }),
    sortUndefined: 'last',
    sortingFn: 'basic',
  },
  {
    accessorKey: 'fecha',
    header: getSortableHeader('Último reporte', 'left', undefined, true),
    cell: ({ row }) => {
      const formatted = formatDate(row.original.fecha)
      if (formatted === '—') return mutedDash()
      return h('div', { class: 'text-sm tabular-nums whitespace-nowrap' }, formatted)
    },
  },
  {
    id: 'inversionMinima',
    accessorFn: (row) => finiteOrUndefined(row.inversionMinima),
    header: getSortableHeader('Inversión mínima', 'right'),
    cell: ({ row }) => {
      const formatted = formatCurrency(
        row.original.inversionMinima,
        row.original.monedaInversion ?? 'ARS',
      )
      if (formatted === '—') return mutedDash()
      return h('div', { class: 'text-right text-sm' }, formatted)
    },
    sortUndefined: 'last',
    sortingFn: 'basic',
  },
  {
    id: 'plazoLiquidacionDias',
    accessorFn: (row) => finiteOrUndefined(row.plazoLiquidacionDias),
    header: getSortableHeader('Plazo liquidación', 'center'),
    cell: ({ row }) => {
      const days = row.original.plazoLiquidacionDias
      if (days == null || !Number.isFinite(days)) return mutedDash()
      const label = days === 1 ? 'día' : 'días'
      return h('div', { class: 'text-center text-sm' }, `${days} ${label}`)
    },
    sortUndefined: 'last',
    sortingFn: 'basic',
  },
  {
    accessorKey: 'region',
    header: getSortableHeader('Región'),
    cell: ({ row }) => {
      const value = row.original.region
      if (!value) return mutedDash()
      return h('div', { class: 'text-sm' }, value)
    },
  },
]

const sortQuery = useRouteQuery<string>('sort', '[{"id":"patrimonio","desc":true}]')
const columnVisibility = ref<Record<string, boolean>>({
  expand: true,
  administradora: true,
  depositaria: true,
  retorno1d: true,
  retorno30d: true,
  tna: true,
  retornoYtd: true,
  fecha: true,
  inversionMinima: false,
  plazoLiquidacionDias: false,
  vcp: false,
  region: false,
})

type SortingState = Array<{ id: string; desc: boolean }>

function parseSorting(value: string): SortingState {
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return [{ id: 'patrimonio', desc: true }]
  }
}

const sorting = ref<SortingState>(parseSorting(sortQuery.value))

watch(sortQuery, (value) => {
  const next = parseSorting(value)
  if (JSON.stringify(next) !== JSON.stringify(sorting.value)) {
    sorting.value = next
  }
})

watch(
  sorting,
  (value) => {
    const serialized = JSON.stringify(value ?? [])
    if (sortQuery.value !== serialized) {
      sortQuery.value = serialized
    }
  },
  { deep: true },
)

const columnLabelMap: Record<string, string> = {
  displayName: 'Fondo',
  typeLabel: 'Tipo',
  horizonte: 'Horizonte',
  retorno1d: '1d',
  retorno30d: '30d',
  tna: 'TNA est.',
  retornoYtd: 'YTD',
  vcp: 'VCP',
  patrimonio: 'Patrimonio',
  fecha: 'Último reporte',
  inversionMinima: 'Inversión mínima',
  plazoLiquidacionDias: 'Plazo liquidación',
  region: 'Región',
  administradora: 'Administradora',
  depositaria: 'Depositaria',
}

const displayMenuItems = computed(() => {
  const api = table.value?.tableApi
  if (!api) return []

  return api
    .getAllColumns()
    .filter((column: any) => column.getCanHide())
    .map((column: any) => ({
      label: columnLabelMap[column.id] ?? column.id,
      type: 'checkbox' as const,
      checked: column.getIsVisible(),
      onUpdateChecked(checked: boolean) {
        column.toggleVisibility(!!checked)
      },
      onSelect(e?: Event) {
        e?.preventDefault()
      },
    }))
})

const avgTnaLabel = computed(() => formatRatePercent(stats.value.avgTna) ?? '—')
const avgTnaGuideNote = computed(() => {
  const rate = formatRatePercent(stats.value.avgTna)
  return rate ? `La TNA estimada promedio de lo que estás viendo es ${rate}.` : undefined
})
const isDesktopLayout = useClientMediaQuery('(min-width: 1024px)')

const selectedCatalogRows = computed((): FundCatalogGroupRow[] => {
  // Depend on rowSelection so the bar updates when checkboxes change.
  void rowSelection.value

  const selected = table.value?.tableApi?.getSelectedRowModel()?.rows ?? []
  const rows: FundCatalogGroupRow[] = []

  for (const row of selected) {
    const original = row.original as FundEntitySummary | FundCatalogGroupRow | undefined
    if (!original || isFundEntitySummary(original)) continue
    rows.push(original)
  }

  return rows
})

const selectionCompare = computed(() => getFundsCompareTo(selectedCatalogRows.value))

const selectionCompareTo = computed(() => ({
  path: selectionCompare.value.path,
  query: selectionCompare.value.query,
}))

const selectionCompareCount = computed(() => selectionCompare.value.uniqueCount)

const selectionCompareHint = computed(() => {
  const { mixedCurrency, truncated, currency } = selectionCompare.value
  const parts: string[] = []

  if (mixedCurrency) return 'No se pueden mezclar monedas'
  if (!selectionCompare.value.keys.length) {
    return compareSelectionCurrency.value
      ? `Solo fondos en ${compareSelectionCurrency.value}`
      : 'Seleccioná fondos comparables'
  }
  if (truncated) {
    parts.push(`máx. ${FCI_COMPARE_MAX_COUNT}`)
  } else if (compareSelectionCurrency.value) {
    parts.push(currency)
  }

  return parts.length ? parts.join(' · ') : null
})
</script>

<template>
  <UDashboardPanel
    id="fondos-catalog"
    class="max-lg:h-auto max-lg:min-h-0 lg:h-full lg:min-h-0"
    :ui="{
      root: 'max-lg:!min-h-0 max-lg:h-auto lg:h-full lg:min-h-0 lg:!min-h-0',
      body: 'max-lg:!overflow-visible max-lg:!flex-none lg:overflow-hidden lg:min-h-0 p-0! gap-0!',
    }"
  >
    <template #header>
      <div
        data-guide-sticky
        class="max-lg:sticky max-lg:top-[var(--ui-header-height)] max-lg:z-40 max-lg:bg-default/95 max-lg:backdrop-blur-md max-lg:border-b max-lg:border-default"
      >
        <UDashboardNavbar
          title="Fondos Comunes de Inversión (FCI)"
          :ui="{
            root: 'bg-transparent',
            title: 'truncate max-w-[55vw] sm:max-w-none text-base sm:text-lg',
            right: 'max-sm:min-w-0 max-sm:shrink max-sm:overflow-x-auto max-sm:*:shrink-0',
          }"
        >
          <template #trailing>
            <UBadge
              v-if="activeFilterCount"
              color="neutral"
              variant="subtle"
              :label="`${activeFilterCount} filtros`"
            />
          </template>

          <template #right>
            <UButton
              to="/fondos/comparar"
              color="neutral"
              variant="ghost"
              size="xs"
              icon="i-lucide-columns-2"
              label="Comparar"
              class="max-md:hidden"
            />
            <UButton
              to="/fondos/mercado"
              color="neutral"
              variant="ghost"
              size="xs"
              icon="i-lucide-chart-pie"
              label="Mercado"
              class="max-md:hidden"
            />
            <UTabs
              v-model="selectedMoneda"
              :items="currencyTabs"
              :content="false"
              color="neutral"
              size="xs"
              class="w-auto"
            />
            <UTabs
              v-model="catalogVista"
              :items="vistaTabs"
              :content="false"
              color="neutral"
              size="xs"
              variant="link"
              class="w-auto"
            />
          </template>
        </UDashboardNavbar>

        <UDashboardToolbar
          data-guide="funds-toolbar"
          :ui="{
            root: 'bg-transparent',
          }"
        >
          <template #left>
            <UInput
              v-model="searchQuery"
              color="neutral"
              icon="i-lucide-search"
              placeholder="Buscar por nombre, administradora o depositaria..."
              class="w-full max-w-sm"
            />

            <USelect
              v-model="selectedTipo"
              color="neutral"
              :items="tipoItems"
              value-key="value"
              placeholder="Tipo"
              class="w-44 hidden lg:block"
              size="sm"
            />

            <USelect
              v-model="selectedHorizonte"
              color="neutral"
              :items="horizonteItems"
              value-key="value"
              placeholder="Horizonte"
              class="w-44 hidden xl:block"
              size="sm"
            />
          </template>

          <template #right>
            <UButton
              v-if="isFondosVista"
              color="neutral"
              :variant="onlyActiveFunds ? 'soft' : 'outline'"
              icon="i-lucide-activity"
              :label="onlyActiveFunds ? 'Solo activos' : 'Incluye inactivos'"
              size="sm"
              :title="`Último reporte en los últimos ${FUND_ACTIVE_REPORT_MAX_AGE_DAYS} días`"
              @click="onlyActiveFunds = !onlyActiveFunds"
            />

            <UButton
              v-if="isFondosVista"
              color="neutral"
              :variant="groupByClass ? 'soft' : 'outline'"
              icon="i-lucide-layers"
              :label="groupByClass ? 'Agrupado' : 'Todas las clases'"
              size="sm"
              @click="groupByClass = !groupByClass"
            />

            <USlideover v-model:open="filtersOpen" title="Filtros del catálogo">
              <UButton
                color="neutral"
                variant="outline"
                icon="i-lucide-sliders-horizontal"
                label="Filtros"
                size="sm"
              >
                <template v-if="activeFilterCount" #trailing>
                  <UKbd>{{ activeFilterCount }}</UKbd>
                </template>
              </UButton>

              <template #body>
                <div class="flex flex-col gap-4">
                  <USwitch
                    v-model="onlyActiveFunds"
                    color="neutral"
                    label="Solo fondos activos"
                    :description="`Último reporte en los últimos ${FUND_ACTIVE_REPORT_MAX_AGE_DAYS} días`"
                  />

                  <div class="space-y-1.5">
                    <p class="text-xs text-muted">Tipo</p>
                    <USelect
                      v-model="selectedTipo"
                      color="neutral"
                      :items="tipoItems"
                      value-key="value"
                      placeholder="Tipo"
                      class="w-full"
                    />
                  </div>

                  <div class="space-y-1.5">
                    <p class="text-xs text-muted">Horizonte</p>
                    <USelect
                      v-model="selectedHorizonte"
                      color="neutral"
                      :items="horizonteItems"
                      value-key="value"
                      placeholder="Horizonte"
                      class="w-full"
                    />
                  </div>

                  <div class="space-y-1.5">
                    <p class="text-xs text-muted">Moneda</p>
                    <USelect
                      v-model="selectedMoneda"
                      color="neutral"
                      :items="monedaItems"
                      value-key="value"
                      placeholder="Moneda"
                      class="w-full"
                    />
                  </div>

                  <div class="space-y-1.5">
                    <p class="text-xs text-muted">Región</p>
                    <USelect
                      v-model="selectedRegion"
                      color="neutral"
                      :items="regionItems"
                      value-key="value"
                      placeholder="Región"
                      class="w-full"
                    />
                  </div>

                  <div class="space-y-1.5">
                    <p class="text-xs text-muted">Administradora</p>
                    <USelect
                      v-model="selectedAdministradora"
                      color="neutral"
                      :items="administradoraItems"
                      value-key="value"
                      placeholder="Administradora"
                      class="w-full"
                    />
                  </div>

                  <div class="space-y-1.5">
                    <p class="text-xs text-muted">Depositaria</p>
                    <USelect
                      v-model="selectedDepositaria"
                      color="neutral"
                      :items="depositariaItems"
                      value-key="value"
                      placeholder="Depositaria"
                      class="w-full"
                    />
                  </div>

                  <div class="space-y-1.5">
                    <p class="text-xs text-muted">Plazo de liquidación</p>
                    <USelect
                      v-model="selectedPlazo"
                      color="neutral"
                      :items="plazoItems"
                      value-key="value"
                      placeholder="Plazo"
                      class="w-full"
                    />
                  </div>
                </div>
              </template>

              <template #footer>
                <div class="flex items-center justify-between gap-2 w-full">
                  <UButton
                    color="neutral"
                    variant="outline"
                    label="Limpiar"
                    :disabled="!hasActiveFilters"
                    @click="clearFilters"
                  />
                  <UButton label="Aplicar" color="neutral" @click="filtersOpen = false" />
                </div>
              </template>
            </USlideover>

            <UButton
              v-if="hasActiveFilters"
              color="neutral"
              variant="ghost"
              icon="i-lucide-x"
              label="Limpiar"
              size="sm"
              @click="clearFilters"
            />

            <UDropdownMenu
              v-if="isFondosVista"
              :items="displayMenuItems"
              :content="{ align: 'end' }"
            >
              <UButton
                label="Columnas"
                color="neutral"
                variant="outline"
                trailing-icon="i-lucide-settings-2"
                size="sm"
              />
            </UDropdownMenu>

            <USelect
              v-model="pageSize"
              color="neutral"
              :items="pageSizeOptions"
              value-key="value"
              class="w-36"
              size="sm"
            />
          </template>
        </UDashboardToolbar>
      </div>
    </template>

    <template #body>
      <div class="shrink-0 grid gap-2 sm:grid-cols-4 p-2">
        <UPageCard
          title="Clases cargadas"
          icon="i-lucide-database"
          variant="subtle"
          :ui="{
            container: 'relative flex flex-col flex-1 gap-y-0 p-2.5 sm:p-3',
            header: 'mb-0.5',
            leading: 'inline-flex items-center mb-1',
            title: 'font-normal text-muted text-[10px] uppercase tracking-wide',
            leadingIcon: 'size-3.5 shrink-0 text-muted',
          }"
        >
          <p class="text-lg font-semibold text-highlighted leading-tight">{{ stats.total }}</p>
        </UPageCard>
        <UPageCard
          :title="groupByClass ? 'Fondos en vista' : 'Clases filtradas'"
          icon="i-lucide-filter"
          variant="subtle"
          :ui="{
            container: 'relative flex flex-col flex-1 gap-y-0 p-2.5 sm:p-3',
            header: 'mb-0.5',
            leading: 'inline-flex items-center mb-1',
            title: 'font-normal text-muted text-[10px] uppercase tracking-wide',
            leadingIcon: 'size-3.5 shrink-0 text-muted',
          }"
        >
          <p class="text-lg font-semibold text-highlighted leading-tight">
            {{ groupByClass ? groupedFundsCount : stats.filtered }}
          </p>
          <p v-if="groupByClass" class="text-[10px] text-muted leading-tight">
            {{ stats.filtered }} clases · {{ multiClassGroupsCount }} con varias clases
          </p>
        </UPageCard>
        <UPageCard
          title="TNA promedio"
          icon="i-lucide-percent"
          variant="subtle"
          :ui="{
            container: 'relative flex flex-col flex-1 gap-y-0 p-2.5 sm:p-3',
            header: 'mb-0.5',
            leading: 'inline-flex items-center mb-1',
            title: 'font-normal text-muted text-[10px] uppercase tracking-wide',
            leadingIcon: 'size-3.5 shrink-0 text-muted',
          }"
        >
          <p class="text-lg font-semibold text-highlighted leading-tight">{{ avgTnaLabel }}</p>
        </UPageCard>
        <UPageCard
          title="Tipos en vista"
          icon="i-lucide-layers"
          variant="subtle"
          :ui="{
            container: 'relative flex flex-col flex-1 gap-y-0 p-2.5 sm:p-3',
            header: 'mb-0.5',
            leading: 'inline-flex items-center mb-1',
            title: 'font-normal text-muted text-[10px] uppercase tracking-wide',
            leadingIcon: 'size-3.5 shrink-0 text-muted',
          }"
        >
          <p class="text-lg font-semibold text-highlighted leading-tight">{{ stats.types }}</p>
        </UPageCard>
      </div>

      <UAlert
        v-if="error"
        class="shrink-0"
        color="error"
        variant="soft"
        title="Error cargando fondos"
      >
        No se pudieron cargar los fondos. Por favor, intenta nuevamente.
      </UAlert>

      <UTable
        ref="table"
        v-model:sorting="sorting"
        v-model:pagination="pagination"
        v-model:column-visibility="columnVisibility"
        v-model:expanded="expanded"
        v-model:row-selection="rowSelection"
        data-guide-restore-scroll
        :data-guide="loading ? undefined : 'funds-table'"
        :data-guide-note="avgTnaGuideNote ? 'avg-tna-funds' : undefined"
        :data-guide-value="avgTnaGuideNote"
        :sticky="isDesktopLayout ? 'header' : false"
        :data="activeTableData"
        :columns="withSelection(isFondosVista ? columns : entityColumns)"
        :loading="loading"
        :get-sub-rows="
          isFondosVista
            ? (row: FundCatalogGroupRow) => row.children
            : (row: FundEntitySummary | FundCatalogGroupRow) => row.children
        "
        :pagination-options="{ getPaginationRowModel: getPaginationRowModel() }"
        :on-select="isFondosVista ? handleFundRowSelect : handleEntityRowSelect"
        class="w-full shrink-0 lg:flex-1 lg:min-h-0 lg:shrink"
        :ui="{
          root: 'relative overflow-x-auto overflow-y-visible lg:overflow-auto',
          base: 'table-fixed border-separate border-spacing-0',
          thead:
            '!bg-default/95 backdrop-blur-md [&>tr]:bg-transparent [&>tr]:after:content-none shadow-[inset_0_-1px_0_0_var(--ui-border)]',
          tbody:
            'divide-y divide-default [&>tr]:last:[&>td]:border-b-0 [&>tr[data-expanded=true]+tr:has(>td[colspan]:only-child)]:hidden [&>tr]:data-[selectable=true]:hover:bg-elevated/50 [&>tr]:data-[selectable=true]:data-[selected=true]:hover:bg-primary-200 dark:[&>tr]:data-[selectable=true]:data-[selected=true]:hover:bg-primary-800/70',
          th: 'py-1.5 px-3 bg-default/95 backdrop-blur-md border-0 text-muted font-medium',
          td: 'py-2.5 border-b border-default',
          separator: 'h-0',
          tr: 'cursor-pointer data-[selected=true]:bg-primary-100 dark:data-[selected=true]:bg-primary-900/55',
        }"
      >
        <template #expanded />
        <template #empty>
          <div class="py-12 text-center">
            <UIcon name="i-lucide-search-x" class="w-12 h-12 text-muted mx-auto mb-4" />
            <h3 class="text-lg font-medium mb-2">
              {{ isFondosVista ? 'No se encontraron fondos' : 'No se encontraron resultados' }}
            </h3>
            <p class="text-muted">
              {{
                searchQuery || selectedTipo || selectedHorizonte
                  ? 'Intenta ajustar los filtros'
                  : 'No hay datos disponibles en este momento'
              }}
            </p>
          </div>
        </template>
      </UTable>

      <div
        class="shrink-0 flex flex-col gap-3 md:flex-row md:items-center md:justify-between mt-1 p-2 border-t border-default"
      >
        <p class="text-sm text-muted">
          Mostrando {{ tablePageRange.from }}-{{ tablePageRange.to }} de
          <template v-if="isFondosVista">
            {{ groupedFundsCount }}
            {{ groupByClass ? 'fondos' : 'clases' }}
            <span v-if="groupByClass"> ({{ stats.filtered }} clases)</span>
          </template>
          <template v-else>
            {{ entityTableData.length }}
            {{ catalogVista === 'administradoras' ? 'administradoras' : 'depositarias' }}
          </template>
          <span v-if="tableTotalPages > 1">
            · Página {{ currentPage }} de {{ tableTotalPages }}
          </span>
        </p>

        <UPagination
          v-if="activeTableData.length > pageSize"
          v-model:page="currentPage"
          :items-per-page="pageSize"
          :total="activeTableData.length"
          :sibling-count="1"
          show-edges
          size="sm"
          color="neutral"
          active-color="neutral"
        />
      </div>

      <ComisionesBrokersCta
        class="shrink-0 px-2 pb-2"
        producto="fci"
        :moneda="selectedMoneda === 'USD' || selectedMoneda === 'ARS' ? selectedMoneda : undefined"
      />
    </template>
  </UDashboardPanel>

  <FundsCompareSelectionBar
    :count="selectionCompareCount"
    :to="selectionCompareTo"
    :disabled="!selectionCompare.keys.length"
    :hint="selectionCompareHint"
    @clear="clearSelection"
  />
</template>
