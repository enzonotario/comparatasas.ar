<script setup lang="ts">
import type { TabsItem } from '@nuxt/ui'
import { OPEN_DATA_PERIODS, type OpenDataPeriod } from '~/lib/open-data-periods'

defineProps<{
  /** Resolved date range of the selected period, shown under the tabs. */
  range?: string | null
  label: string
  /** Range next to the tabs (navbar) instead of under them; hidden on small screens. */
  inline?: boolean
}>()

const period = defineModel<OpenDataPeriod>({ required: true })

const items: TabsItem[] = OPEN_DATA_PERIODS.map((item) => ({
  label: item.label,
  value: item.value,
}))
</script>

<template>
  <div
    class="flex gap-1"
    :class="
      inline
        ? 'min-w-0 flex-row-reverse items-center gap-3'
        : 'w-full flex-col sm:w-auto sm:items-end'
    "
  >
    <UTabs
      v-model="period"
      :items="items"
      :content="false"
      color="neutral"
      size="xs"
      :aria-label="label"
      :class="inline ? 'shrink-0' : 'w-full sm:w-auto'"
    />
    <p
      v-if="range"
      class="text-xs text-muted tabular-nums"
      :class="inline ? 'whitespace-nowrap max-md:hidden' : ''"
    >
      {{ range }}
    </p>
  </div>
</template>
