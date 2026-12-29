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
  /** Optional page the label links to. */
  to?: string
  /** Optional breakdown (e.g. the categories of a section), shown collapsible under the row. */
  children?: Array<{ key: string; label: string; value: number }>
}

const props = defineProps<{
  items: OpenDataRankedItem[]
  label: string
  /** Hide the logo/icon column (rows without a natural image). */
  plain?: boolean
}>()

const numberFormat = new Intl.NumberFormat('es-AR')

const max = computed(() => props.items.reduce((acc, item) => Math.max(acc, item.value), 0))

function childWidth(value: number, parent: number) {
  return parent > 0 ? `${Math.max((value / parent) * 100, 0.5)}%` : '0%'
}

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
        <NuxtLink
          v-if="item.to"
          :to="item.to"
          class="min-w-0 flex-1 truncate hover:underline"
          :title="item.label"
        >
          {{ item.label }}
        </NuxtLink>
        <span v-else class="min-w-0 flex-1 truncate" :title="item.label">{{ item.label }}</span>
        <span class="shrink-0 font-medium tabular-nums">{{ numberFormat.format(item.value) }}</span>
      </div>
      <div class="mt-1 flex items-center gap-2" :class="plain ? 'pl-7' : 'pl-[3.75rem]'">
        <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-elevated">
          <div class="h-full rounded-full bg-blue-500" :style="{ width: width(item.value) }" />
        </div>
        <span v-if="item.hint" class="shrink-0 text-xs text-muted">{{ item.hint }}</span>
      </div>
      <details
        v-if="item.children && item.children.length > 1"
        class="group mt-1"
        :class="plain ? 'pl-7' : 'pl-[3.75rem]'"
      >
        <summary
          class="flex cursor-pointer list-none items-center gap-1 text-xs text-muted hover:text-highlighted [&::-webkit-details-marker]:hidden"
        >
          <UIcon
            name="i-lucide-chevron-right"
            class="size-3.5 transition-transform group-open:rotate-90"
          />
          {{ item.children.length }} categorías
        </summary>
        <ul class="mt-1.5 space-y-1.5 border-l border-default pl-3">
          <li v-for="child in item.children" :key="child.key" class="min-w-0">
            <div class="flex items-center gap-2 text-xs">
              <span class="min-w-0 flex-1 truncate" :title="child.label">{{ child.label }}</span>
              <span class="shrink-0 tabular-nums text-muted">
                {{ numberFormat.format(child.value) }}
              </span>
            </div>
            <div class="mt-0.5 h-1 overflow-hidden rounded-full bg-elevated">
              <div
                class="h-full rounded-full bg-blue-400"
                :style="{ width: childWidth(child.value, item.value) }"
              />
            </div>
          </li>
        </ul>
      </details>
    </li>
  </ol>
</template>
