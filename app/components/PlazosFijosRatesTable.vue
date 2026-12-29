<script setup lang="ts">
import { trackedClickListeners } from '~/lib/tracked-click'
import { ANALYTICS_CATEGORY, type AnalyticsCategory } from '~/lib/analytics-categories'
import { UAvatar, UBadge, UButton } from '#components'
import type { TableColumn } from '@nuxt/ui'
import { resolvePlazoFijoRateAtDays } from '~/composables/usePlazosFijos'
import { useAnalytics } from '~/composables/useAnalytics'
import type { EntityDetailSectionKey } from '~/lib/entities-products'
import { getEntityDetailPath } from '~/lib/entity-links'
import { getPlazoColumnSortId, type PlazoFijoPlazoColumn } from '~/lib/plazo-fijo-rates'
import { nextTableSortDesc } from '~/lib/table-sort'
import { withHeaderTooltip } from '~/lib/table-header-tooltip'
import type { PlazoFijoTableRow } from '~/types/investments'

interface PlazoFijoTableRowWithSimulation extends PlazoFijoTableRow {
  activePlazoKey?: string
  activeTna?: number
  simulationDisabled: boolean
  simulation?: {
    earned: number
    finalAmount: number
    days: number
    tna: number
  }
}

const props = defineProps<{
  rows: PlazoFijoTableRow[]
  columns: PlazoFijoPlazoColumn[]
  showSimulation?: boolean
  simulatorDays?: number
  amount?: number
  /** Entity detail section opened from the institution link (`/entidades/:slug?seccion=`). */
  entitySection?: EntityDetailSectionKey
  /** Analytics category of outbound clicks (defaults to peso fixed terms). */
  category?: AnalyticsCategory
  /** `data-guide` value per plazo column key, for the page guide. */
  guideColumns?: Record<string, string>
}>()

const isDesktop = useClientMediaQuery('(min-width: 768px)')
const { trackProviderClick } = useAnalytics()

const sorting = ref([
  {
    id: getPlazoColumnSortId('30'),
    desc: true,
  },
])
const { rowSelection, onSelect, withSelection } = useComparableTableRows()

function formatTna(value: number): string {
  return `${value.toFixed(2)}%`
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

function calculateSimpleInterest(principal: number, annualRatePct: number, daysInvested: number) {
  const earned = principal * (annualRatePct / 100) * (daysInvested / 365)
  return {
    finalAmount: principal + earned,
    earned,
  }
}

function getCellsForColumn(row: PlazoFijoTableRow, columnKey: string) {
  return row.ratesByPlazo[columnKey] ?? []
}

function isActivePlazoColumn(column: PlazoFijoPlazoColumn): boolean {
  if (!props.showSimulation || props.simulatorDays == null) return false
  const days = props.simulatorDays
  return days >= column.plazoMinDias && (column.plazoMaxDias == null || days <= column.plazoMaxDias)
}

function cellTitle(cells: Array<{ tna: number; label?: string }>): string | undefined {
  if (cells.length <= 1) return cells[0]?.label
  return cells
    .map((cell) => `${cell.label ? `${cell.label}: ` : ''}${formatTna(cell.tna)}`)
    .join(' · ')
}

function isActiveRateCell(cell: { tna: number }, activeTna?: number): boolean {
  return activeTna != null && Math.abs(cell.tna - activeTna) < 0.001
}

function renderRateCells(
  cells: Array<{ tna: number; label?: string }>,
  options: {
    isHighlighted?: boolean
    activeTna?: number
    disabled?: boolean
    underlineActive?: boolean
  } = {},
) {
  const toneClass = options.isHighlighted
    ? 'text-primary-600 dark:text-primary-400'
    : 'text-neutral-900 dark:text-white'

  if (cells.length <= 1) {
    const cell = cells[0]!
    return h(
      'div',
      {
        class: ['text-center leading-tight', options.disabled ? 'opacity-50' : ''],
        title: cell.label,
      },
      [
        h(
          'span',
          {
            class: [
              'font-semibold tabular-nums',
              toneClass,
              options.underlineActive && isActiveRateCell(cell, options.activeTna)
                ? 'underline decoration-2 underline-offset-4'
                : '',
            ],
          },
          formatTna(cell.tna),
        ),
        cell.label
          ? h(
              'span',
              { class: 'block text-[10px] text-neutral-500 dark:text-neutral-400' },
              cell.label,
            )
          : null,
      ],
    )
  }

  return h(
    'div',
    {
      class: ['flex flex-col items-center gap-1 py-0.5', options.disabled ? 'opacity-50' : ''],
      title: cellTitle(cells),
    },
    cells.map((cell) =>
      h('div', { class: 'text-center leading-tight' }, [
        h(
          'span',
          {
            class: [
              'font-semibold tabular-nums text-sm',
              toneClass,
              options.underlineActive && isActiveRateCell(cell, options.activeTna)
                ? 'underline decoration-2 underline-offset-2'
                : '',
            ],
          },
          formatTna(cell.tna),
        ),
        cell.label
          ? h(
              'span',
              { class: 'block text-[10px] text-neutral-500 dark:text-neutral-400' },
              cell.label,
            )
          : null,
      ]),
    ),
  )
}

const rowsWithSimulation = computed((): PlazoFijoTableRowWithSimulation[] => {
  return props.rows.map((row) => {
    const match =
      props.showSimulation && props.simulatorDays != null
        ? resolvePlazoFijoRateAtDays(row, props.simulatorDays, props.amount)
        : null

    if (!match || props.amount == null || props.simulatorDays == null) {
      return {
        ...row,
        activePlazoKey: match?.plazoKey,
        activeTna: match?.tna,
        simulationDisabled: props.showSimulation && !match,
      }
    }

    const result = calculateSimpleInterest(props.amount, match.tna, props.simulatorDays)

    return {
      ...row,
      activePlazoKey: match.plazoKey,
      activeTna: match.tna,
      simulationDisabled: false,
      simulation: {
        earned: result.earned,
        finalAmount: result.finalAmount,
        days: props.simulatorDays,
        tna: match.tna,
      },
    }
  })
})

function createSortableHeader(label: string, fullLabel?: string, firstDesc = false) {
  return ({
    column,
  }: {
    column: { getIsSorted: () => false | 'asc' | 'desc'; toggleSorting: (desc?: boolean) => void }
  }) => {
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
      class: '-mx-2.5 font-bold whitespace-nowrap',
      onClick: () => column.toggleSorting(nextTableSortDesc(column.getIsSorted(), firstDesc)),
    })
    return withHeaderTooltip(button, fullLabel)
  }
}

const tableColumns = computed<TableColumn<any>[]>(() => {
  const institutionColumn: TableColumn<any> = {
    id: 'institution',
    accessorKey: 'institution',
    header: createSortableHeader('Entidad'),
  }

  const plazoColumns: TableColumn<any>[] = props.columns.map((column) => ({
    id: getPlazoColumnSortId(column.key),
    accessorFn: (row: PlazoFijoTableRow) => row.sortTnaByPlazo[column.key] ?? 0,
    header: ({ column: tableColumn }) => {
      const fullLabel = /^\d+d$/.test(column.label)
        ? `TNA a ${column.label.replace(/d$/, ' días')}`
        : `TNA a ${column.label}`
      return h(
        'div',
        {
          'data-guide': props.guideColumns?.[column.key],
          class: [
            'flex justify-center',
            isActivePlazoColumn(column) ? 'text-primary-600 dark:text-primary-400' : '',
          ],
        },
        createSortableHeader(column.label, fullLabel, true)({ column: tableColumn }),
      )
    },
    cell: ({ row }) => {
      const item = row.original as PlazoFijoTableRow & {
        simulationDisabled?: boolean
        activePlazoKey?: string
        activeTna?: number
      }
      const cells = getCellsForColumn(item, column.key)
      const isHighlighted = isActivePlazoColumn(column)

      const guideTarget = props.guideColumns?.[column.key]

      if (!cells.length) {
        return h(
          'div',
          {
            class: `text-center text-neutral-400 ${item.simulationDisabled ? 'opacity-50' : ''}`,
            'data-guide': guideTarget,
          },
          '—',
        )
      }

      const rateCells = renderRateCells(cells, {
        isHighlighted,
        activeTna: item.activeTna,
        disabled: item.simulationDisabled,
        underlineActive: props.showSimulation && item.activePlazoKey === column.key,
      })
      return guideTarget ? h('div', { 'data-guide': guideTarget }, [rateCells]) : rateCells
    },
  }))

  const simulationColumns: TableColumn<any>[] = props.showSimulation
    ? [
        {
          accessorKey: 'simulation.earned',
          header: createSortableHeader('Ganancia', undefined, true),
          cell: ({ row }) => {
            const item = row.original as PlazoFijoTableRow & {
              simulationDisabled?: boolean
              simulation?: { earned: number }
            }
            if (item.simulationDisabled || !item.simulation) {
              return h(
                'div',
                { class: 'text-right text-xs text-neutral-500 dark:text-neutral-400' },
                'Fuera de rango',
              )
            }
            return h(
              'div',
              { class: 'text-right font-bold text-primary-600 dark:text-primary-400 tabular-nums' },
              formatCurrency(item.simulation.earned),
            )
          },
        },
      ]
    : []

  return [institutionColumn, ...plazoColumns, ...simulationColumns]
})

/** Entity page of the row. `entidad` is the upstream name; `rowKey` may name a product. */
function getEntityPath(row: PlazoFijoTableRow): string | undefined {
  if (!props.entitySection) return undefined
  return getEntityDetailPath([row.entidad, row.institution], props.entitySection)
}

/** Internal entity page first; the provider site only when the entity is unknown. */
function getProviderLink(row: PlazoFijoTableRow): string | undefined {
  return getEntityPath(row) ?? (row.url && row.url !== '#' ? row.url : undefined)
}

function handleProviderClick(row: PlazoFijoTableRow) {
  if (getEntityPath(row) || !row.url || row.url === '#') return
  trackProviderClick({
    providerName: row.institution,
    providerUrl: row.url,
    section: 'plazos-fijos-rates-table',
    contentType: props.category ?? ANALYTICS_CATEGORY.plazoFijo,
  })
}
</script>

<template>
  <div>
    <div v-if="isDesktop" class="border border-default rounded-lg overflow-hidden">
      <div class="overflow-x-auto">
        <UTable
          v-model:sorting="sorting"
          v-model:row-selection="rowSelection"
          :data="rowsWithSimulation"
          :columns="withSelection(tableColumns)"
          :get-row-id="(row) => row.rowKey"
          :on-select="onSelect"
        >
          <template #institution-cell="{ row }">
            <NuxtLink
              v-if="getProviderLink(row.original)"
              :to="getProviderLink(row.original)"
              :external="!getEntityPath(row.original)"
              :target="getEntityPath(row.original) ? undefined : '_blank'"
              class="flex items-center gap-3 min-w-[12rem] hover:underline text-neutral-900 dark:text-white"
              :class="row.original.simulationDisabled ? 'opacity-50' : ''"
              v-on="trackedClickListeners(() => handleProviderClick(row.original))"
            >
              <UAvatar
                v-if="row.original.logo"
                :src="row.original.logo"
                :alt="row.original.institution"
                referrerpolicy="no-referrer"
                :ui="{ image: 'object-contain' }"
              />
              <div class="min-w-0">
                <div class="font-medium">
                  {{ row.original.institution }}
                </div>
                <p
                  v-if="row.original.condicionesCorto"
                  class="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 line-clamp-2 no-underline"
                >
                  {{ row.original.condicionesCorto }}
                </p>
              </div>
            </NuxtLink>
            <div
              v-else
              class="flex items-center gap-3 min-w-[12rem]"
              :class="row.original.simulationDisabled ? 'opacity-50' : ''"
            >
              <UAvatar
                v-if="row.original.logo"
                :src="row.original.logo"
                :alt="row.original.institution"
                referrerpolicy="no-referrer"
                :ui="{ image: 'object-contain' }"
              />
              <div class="min-w-0">
                <div class="font-medium text-neutral-900 dark:text-white">
                  {{ row.original.institution }}
                </div>
                <p
                  v-if="row.original.condicionesCorto"
                  class="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 line-clamp-2"
                >
                  {{ row.original.condicionesCorto }}
                </p>
              </div>
            </div>
          </template>
        </UTable>
      </div>
    </div>

    <div v-else class="flex flex-col gap-3">
      <div
        v-for="row in rowsWithSimulation"
        :key="row.rowKey"
        class="rounded-lg border border-neutral-200 dark:border-neutral-800 px-3 py-3"
        :class="row.simulationDisabled && showSimulation ? 'opacity-60' : ''"
      >
        <div class="flex items-start gap-3">
          <UAvatar
            v-if="row.logo"
            :src="row.logo"
            :alt="row.institution"
            referrerpolicy="no-referrer"
            :ui="{ image: 'object-contain' }"
          />
          <div class="min-w-0 flex-1 space-y-3">
            <div class="min-w-0">
              <NuxtLink
                v-if="getProviderLink(row)"
                :to="getProviderLink(row)"
                :external="!getEntityPath(row)"
                :target="getEntityPath(row) ? undefined : '_blank'"
                class="font-medium text-neutral-900 dark:text-white hover:underline"
                v-on="trackedClickListeners(() => handleProviderClick(row))"
              >
                {{ row.institution }}
              </NuxtLink>
              <div v-else class="font-medium text-neutral-900 dark:text-white">
                {{ row.institution }}
              </div>
              <p
                v-if="row.condicionesCorto"
                class="text-xs text-neutral-500 dark:text-neutral-400 mt-1"
              >
                {{ row.condicionesCorto }}
              </p>
            </div>

            <div class="grid grid-cols-2 gap-2">
              <template v-for="column in columns" :key="`${row.rowKey}-${column.key}`">
                <div
                  v-if="getCellsForColumn(row, column.key).length"
                  :data-guide="guideColumns?.[column.key]"
                  class="rounded-lg border px-3 py-2"
                  :class="
                    isActivePlazoColumn(column)
                      ? 'border-primary-300 bg-primary-50/70 dark:border-primary-700 dark:bg-primary-950/30'
                      : 'border-neutral-200 dark:border-neutral-800'
                  "
                >
                  <div class="text-[11px] text-neutral-500 dark:text-neutral-400">
                    {{ column.label }}
                  </div>
                  <div class="space-y-1" :title="cellTitle(getCellsForColumn(row, column.key))">
                    <div
                      v-for="(cell, cellIndex) in getCellsForColumn(row, column.key)"
                      :key="`${row.rowKey}-${column.key}-${cellIndex}`"
                      class="leading-tight"
                    >
                      <div
                        class="font-semibold tabular-nums"
                        :class="[
                          row.activePlazoKey === column.key &&
                          showSimulation &&
                          isActiveRateCell(cell, row.activeTna)
                            ? 'text-primary-600 dark:text-primary-400 underline decoration-2 underline-offset-2'
                            : isActivePlazoColumn(column)
                              ? 'text-primary-600 dark:text-primary-400'
                              : 'text-neutral-900 dark:text-white',
                        ]"
                      >
                        {{ formatTna(cell.tna) }}
                      </div>
                      <div
                        v-if="cell.label"
                        class="text-[10px] text-neutral-500 dark:text-neutral-400"
                      >
                        {{ cell.label }}
                      </div>
                    </div>
                  </div>
                </div>
              </template>
            </div>

            <div
              v-if="showSimulation && row.simulation"
              class="rounded-lg bg-primary-50 dark:bg-primary-950/20 px-3 py-2"
            >
              <div class="text-xs text-neutral-500 dark:text-neutral-400">
                Ganancia estimada · {{ row.simulation.days }} días ·
                {{ formatTna(row.simulation.tna) }} TNA
              </div>
              <div class="font-bold text-primary-600 dark:text-primary-400 tabular-nums">
                {{ formatCurrency(row.simulation.earned) }}
              </div>
            </div>

            <UBadge
              v-else-if="showSimulation && row.simulationDisabled"
              color="neutral"
              variant="subtle"
            >
              Fuera de rango para {{ simulatorDays }} días
            </UBadge>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
