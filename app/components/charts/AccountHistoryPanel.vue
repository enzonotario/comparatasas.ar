<script setup lang="ts">
import AccountHistoryChart from '~/components/charts/AccountHistoryChart.vue'
import { useAccountHistories } from '~/composables/useAccountHistory'

/**
 * Rate and limit history of one or more accounts of an entity.
 * Fetches the histories itself, so mount it only when it should be shown.
 */
const props = defineProps<{
  accounts: { slug: string; name: string }[]
}>()

const { data, loading } = useAccountHistories(() => props.accounts.map((account) => account.slug))

const series = computed(() =>
  props.accounts
    .map((account) => ({ ...account, history: data.value?.histories[account.slug] ?? [] }))
    .filter((account) => account.history.length > 0),
)

const failedNames = computed(() =>
  props.accounts
    .filter((account) => data.value?.failed.includes(account.slug))
    .map((account) => account.name),
)
</script>

<template>
  <div class="space-y-4">
    <FundsLoading v-if="loading" />

    <template v-else>
      <UAlert
        v-if="failedNames.length"
        color="error"
        variant="soft"
        :title="`No se pudo cargar el historial de ${failedNames.join(', ')}`"
      />

      <UCard v-if="series.length" :ui="{ body: 'p-3! sm:p-6!' }">
        <template #header>
          <div class="flex items-center gap-2">
            <UIcon
              name="i-lucide-line-chart"
              class="size-5 shrink-0 text-primary-600 dark:text-primary-400"
            />
            <h3 class="text-lg font-semibold">Evolución de tasas y límites</h3>
          </div>
        </template>
        <AccountHistoryChart :series="series" />
      </UCard>

      <p v-else-if="!failedNames.length" class="py-6 text-center text-neutral-500">
        No hay datos históricos disponibles.
      </p>
    </template>
  </div>
</template>
