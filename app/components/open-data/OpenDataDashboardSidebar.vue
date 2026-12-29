<script setup lang="ts">
import type { NavigationMenuItem } from '@nuxt/ui'
import {
  scrollToOpenDataSection,
  useOpenDataActiveSection,
} from '~/composables/useOpenDataDashboard'
import { useOpenDataGuide } from '~/composables/useOpenDataAnalytics'
import { OPEN_DATA_GUIDE_ID, visibleOpenDataNav } from '~/lib/open-data-dashboard'

const emit = defineEmits<{
  select: []
}>()

const active = useOpenDataActiveSection()
const guide = useOpenDataGuide()

const mainLinks = computed<NavigationMenuItem[]>(() =>
  visibleOpenDataNav(guide.usage.value ? [OPEN_DATA_GUIDE_ID] : []).flatMap((group) => [
    ...(group.label ? [{ label: group.label, type: 'label' as const }] : []),
    ...group.items.map((item) => ({
      label: item.label,
      icon: item.icon,
      active: active.value === item.id,
      onSelect: (event: Event) => {
        event.preventDefault()
        scrollToOpenDataSection(item.id)
        emit('select')
      },
    })),
  ]),
)

const secondaryLinks: NavigationMenuItem[] = [
  {
    label: 'Metodología',
    icon: 'i-lucide-book-open',
    to: '/metodologia',
    onSelect: () => emit('select'),
  },
]
</script>

<template>
  <UNavigationMenu :items="mainLinks" orientation="vertical" color="neutral" />

  <UNavigationMenu :items="secondaryLinks" orientation="vertical" color="neutral" class="mt-auto" />
</template>
