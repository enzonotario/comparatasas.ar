<script setup lang="ts">
import type { TabsItem } from '@nuxt/ui'
import { OPEN_DATA_PERIODS, type OpenDataPeriod } from '~/lib/open-data-periods'

defineProps<{
  /** Resolved date range of the selected period, shown under the tabs. */
  range?: string | null
  label: string
}>()

const period = defineModel<OpenDataPeriod>({ required: true })

const items: TabsItem[] = OPEN_DATA_PERIODS.map((item) => ({
  label: item.label,
  value: item.value,
}))
</script>

<template>
  <div class="flex w-full flex-col gap-1 sm:w-auto sm:items-end">
    <UTabs
      v-model="period"
      :items="items"
      :content="false"
      color="neutral"
      size="xs"
      :aria-label="label"
      class="w-full sm:w-auto"
    />
    <p v-if="range" class="text-xs text-muted tabular-nums">{{ range }}</p>
  </div>
</template>
