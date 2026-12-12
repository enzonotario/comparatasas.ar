<script setup lang="ts">
import type { OpenDataProviderAvatar } from '~/lib/open-data-icons'

export interface OpenDataRankedItem {
  key: string
  label: string
  value: number
  /** Provider logo / fallback avatar. */
  avatar?: OpenDataProviderAvatar
  /** Section icon URL (categories). Ignored when `avatar` is set. */
  image?: string
  hint?: string
}

const props = defineProps<{
  items: OpenDataRankedItem[]
  label: string
  /** Hide the logo/icon column (rows without a natural image). */
  plain?: boolean
}>()

const numberFormat = new Intl.NumberFormat('es-AR')

const max = computed(() => props.items.reduce((acc, item) => Math.max(acc, item.value), 0))

function width(value: number) {
  return max.value > 0 ? `${Math.max((value / max.value) * 100, 0.5)}%` : '0%'
}
</script>

<template>
  <ol class="space-y-2.5" :aria-label="label">
    <li v-for="(item, index) in items" :key="item.key" class="min-w-0">
      <div class="flex items-center gap-2 text-sm">
        <span class="w-5 shrink-0 text-right text-xs tabular-nums text-muted">{{ index + 1 }}</span>
        <template v-if="plain" />
        <UAvatar
          v-else-if="item.avatar"
          v-bind="item.avatar"
          size="xs"
          loading="lazy"
          referrerpolicy="no-referrer"
          :ui="{ image: 'object-contain bg-white' }"
          class="size-6 shrink-0"
        />
        <img
          v-else-if="item.image"
          :src="item.image"
          alt=""
          width="24"
          height="24"
          loading="lazy"
          class="size-6 shrink-0 object-contain"
        />
        <span v-else class="size-6 shrink-0 rounded-full bg-elevated" />
        <span class="min-w-0 flex-1 truncate" :title="item.label">{{ item.label }}</span>
        <span class="shrink-0 font-medium tabular-nums">{{ numberFormat.format(item.value) }}</span>
      </div>
      <div class="mt-1 flex items-center gap-2" :class="plain ? 'pl-7' : 'pl-[3.75rem]'">
        <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-elevated">
          <div class="h-full rounded-full bg-blue-500" :style="{ width: width(item.value) }" />
        </div>
        <span v-if="item.hint" class="shrink-0 text-xs text-muted">{{ item.hint }}</span>
      </div>
    </li>
  </ol>
</template>
