<script setup lang="ts">
import { getProviderSlug } from '~/composables/useAccountHistory'
import { useAccounts } from '~/composables/useAccounts'

/** Current rate, limit and conditions of one account/wallet. */
const props = defineProps<{
  /** History slug from `getProviderSlug` (e.g. `uala-plus-1`). */
  providerSlug: string
}>()

interface AccountConditions {
  tna: number
  tope: number | null
  fecha?: string
  condiciones?: string | null
  condicionesCorto?: string | null
  typeLabel?: string
}

const { allAccounts, latestRates } = useAccounts()

// Accounts that no listing shows still have a current rate in the API.
const account = computed<AccountConditions | undefined>(
  () =>
    allAccounts.value.find(
      (item) => getProviderSlug(item.entidad ?? item.fondo) === props.providerSlug,
    ) ?? latestRates.value.find((item) => getProviderSlug(item.fondo) === props.providerSlug),
)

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
</script>

<template>
  <UCard v-if="account" :ui="{ body: '!py-4' }">
    <div class="flex items-start justify-between gap-4">
      <div class="min-w-0 space-y-2">
        <div
          v-if="isPresent(account.condicionesCorto)"
          class="text-sm text-neutral-600 dark:text-neutral-400"
        >
          {{ account.condicionesCorto }}
        </div>
        <div
          v-if="isPresent(account.condiciones) && account.condiciones !== account.condicionesCorto"
          class="text-sm text-neutral-500"
        >
          {{ account.condiciones }}
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <UBadge
            v-if="account.typeLabel"
            color="info"
            variant="outline"
            class="bg-blue-50 text-blue-800 dark:bg-blue-950/30 dark:text-blue-100"
          >
            {{ account.typeLabel }}
          </UBadge>
          <UBadge
            v-if="account.tope"
            color="error"
            variant="outline"
            class="bg-red-50 text-red-800 dark:bg-red-950/30 dark:text-red-100"
          >
            Límite: {{ formatCompactCurrency(account.tope) }}
          </UBadge>
          <UBadge
            v-else-if="account.tope === null"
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
          {{ (account.tna * 100).toFixed(2) }}%
        </div>
        <div class="text-xs text-neutral-500 dark:text-neutral-400">
          TNA
          <div v-if="account.fecha">vigente desde el {{ formatDate(account.fecha) }}</div>
        </div>
      </div>
    </div>
  </UCard>
</template>
