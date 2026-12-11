<script setup lang="ts">
import AccountHistoryTNAChart from '~/components/charts/AccountHistoryTNAChart.vue'
import AccountHistoryTopeChart from '~/components/charts/AccountHistoryTopeChart.vue'
import { useAccountHistory } from '~/composables/useAccountHistory'
import { useAccountHistoryChartZoomSync } from '~/composables/useAccountHistoryChartZoomSync'

/**
 * TNA and tope history charts of one account/wallet, with a shared zoom window.
 * Fetches the history itself, so mount it only when it should be shown.
 */
const props = defineProps<{
  /** History slug from `getProviderSlug` (e.g. `uala-plus-1`). */
  providerSlug: string
  providerName: string
}>()

const { data: history, loading, error } = useAccountHistory(() => props.providerSlug)
const { zoomWindow, setZoomWindow } = useAccountHistoryChartZoomSync(history)

const hasTope = computed(() =>
  (history.value ?? []).some((item) => item.tope !== null && item.tope !== undefined),
)
</script>

<template>
  <div class="space-y-6">
    <UAlert v-if="error" color="error" variant="soft" title="Error cargando historial" />

    <FundsLoading v-if="loading" />

    <template v-else-if="history && history.length > 0">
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
          :history="history"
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
          :history="history"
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
