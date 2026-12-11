<script setup lang="ts">
import AccountHistoryTNAChart from '~/components/charts/AccountHistoryTNAChart.vue'
import AccountHistoryTopeChart from '~/components/charts/AccountHistoryTopeChart.vue'
import { getProviderSlug, useAccountHistory } from '~/composables/useAccountHistory'
import { useAccountHistoryChartZoomSync } from '~/composables/useAccountHistoryChartZoomSync'
import { useAccounts } from '~/composables/useAccounts'

interface AccountSummary {
  tna: number
  tope: number | null
  fecha?: string
  condiciones?: string | null
  condicionesCorto?: string | null
  typeLabel?: string
}

/**
 * Current conditions plus TNA and tope history charts of one account/wallet,
 * with a shared zoom window.
 * Fetches the history itself, so mount it only when it should be shown.
 */
const props = defineProps<{
  /** History slug from `getProviderSlug` (e.g. `uala-plus-1`). */
  providerSlug: string
  providerName: string
}>()

const { data: history, loading, error } = useAccountHistory(() => props.providerSlug)
/**
 * The API only stores changes, so an unchanged rate has a single point. Carry
 * the last value to today so the chart draws its current level up to now.
 */
const chartHistory = computed(() => {
  const items = history.value ?? []
  const last = items.at(-1)
  if (!last) return items
  const now = new Date()
  const today = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-')
  return last.fecha < today ? [...items, { ...last, fecha: today }] : items
})

const { zoomWindow, setZoomWindow } = useAccountHistoryChartZoomSync(chartHistory)

const { allAccounts } = useAccounts()

const currentAccount = computed(() =>
  allAccounts.value.find(
    (account) => getProviderSlug(account.entidad ?? account.fondo) === props.providerSlug,
  ),
)

const accountSummary = computed<AccountSummary | null>(() => {
  const account = currentAccount.value
  if (account) {
    return {
      tna: account.tna,
      tope: account.tope,
      fecha: account.fecha,
      condiciones: account.condiciones,
      condicionesCorto: account.condicionesCorto,
      typeLabel: account.typeLabel,
    }
  }
  const latest = history.value?.at(-1)
  if (!latest) return null
  return {
    tna: latest.tna,
    tope: latest.tope,
    fecha: latest.fecha,
    condiciones: latest.condiciones,
    condicionesCorto: latest.condicionesCorto,
  }
})

function isPresent(value: string | null | undefined): value is string {
  return Boolean(value) && value !== 'null'
}

function formatDate(dateString: string): string {
  const parts = dateString.split('-')
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`
  const date = new Date(dateString)
  const day = String(date.getDate()).padStart(2, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  return `${day}/${month}/${date.getFullYear()}`
}

function formatCompactCurrency(value: number): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    notation: 'compact',
  }).format(value)
}

const hasTope = computed(() =>
  (history.value ?? []).some((item) => item.tope !== null && item.tope !== undefined),
)
</script>

<template>
  <div class="space-y-6">
    <UCard v-if="accountSummary" :ui="{ body: '!py-4' }">
      <div class="flex items-start justify-between gap-4">
        <div class="min-w-0 space-y-2">
          <div
            v-if="isPresent(accountSummary.condicionesCorto)"
            class="text-sm text-neutral-600 dark:text-neutral-400"
          >
            {{ accountSummary.condicionesCorto }}
          </div>
          <div
            v-if="
              isPresent(accountSummary.condiciones) &&
              accountSummary.condiciones !== accountSummary.condicionesCorto
            "
            class="text-sm text-neutral-500"
          >
            {{ accountSummary.condiciones }}
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <UBadge
              v-if="accountSummary.typeLabel"
              color="info"
              variant="outline"
              class="bg-blue-50 text-blue-800 dark:bg-blue-950/30 dark:text-blue-100"
            >
              {{ accountSummary.typeLabel }}
            </UBadge>
            <UBadge
              v-if="accountSummary.tope"
              color="error"
              variant="outline"
              class="bg-red-50 text-red-800 dark:bg-red-950/30 dark:text-red-100"
            >
              Límite: {{ formatCompactCurrency(accountSummary.tope) }}
            </UBadge>
            <UBadge
              v-else-if="accountSummary.tope === null"
              color="neutral"
              variant="outline"
              class="bg-neutral-50 text-neutral-800 dark:bg-neutral-950/30 dark:text-neutral-100"
            >
              Sin Límites
            </UBadge>
          </div>
        </div>

        <div class="shrink-0 text-right">
          <div class="text-2xl font-semibold text-primary-600 dark:text-primary-400">
            {{ (accountSummary.tna * 100).toFixed(2) }}%
          </div>
          <div class="text-xs text-neutral-500 dark:text-neutral-400">
            TNA
            <div v-if="accountSummary.fecha">
              vigente desde el {{ formatDate(accountSummary.fecha) }}
            </div>
          </div>
        </div>
      </div>
    </UCard>

    <UAlert v-if="error" color="error" variant="soft" title="Error cargando historial" />

    <FundsLoading v-if="loading" />

    <template v-else-if="chartHistory.length > 1">
      <UCard>
        <template #header>
          <div class="flex items-center gap-2">
            <UIcon
              name="i-lucide-line-chart"
              class="size-5 text-primary-600 dark:text-primary-400"
            />
            <h3 class="font-semibold text-lg">Evolución de TNA</h3>
          </div>
        </template>
        <AccountHistoryTNAChart
          :history="chartHistory"
          :provider-name="providerName"
          :zoom-window="zoomWindow"
          @update:zoom-window="setZoomWindow"
        />
      </UCard>

      <UCard v-if="hasTope">
        <template #header>
          <div class="flex items-center gap-2">
            <UIcon
              name="i-lucide-trending-up"
              class="size-5 text-primary-600 dark:text-primary-400"
            />
            <h3 class="font-semibold text-lg">Evolución de Tope</h3>
          </div>
        </template>
        <AccountHistoryTopeChart
          :history="chartHistory"
          :provider-name="providerName"
          :zoom-window="zoomWindow"
          @update:zoom-window="setZoomWindow"
        />
      </UCard>
    </template>

    <div v-else-if="!loading" class="py-6 text-center">
      <p class="text-neutral-500">No hay datos históricos disponibles para este proveedor.</p>
    </div>
  </div>
</template>
