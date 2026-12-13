<script setup lang="ts">
const props = defineProps<{
  /** Nombres candidatos del proveedor (slug de la API, nombre comercial, alias). */
  names: string | null | undefined | Array<string | null | undefined>
}>()

const { getBadge } = useProveedoresMcp()

const badge = computed(() => getBadge(props.names))
</script>

<template>
  <UBadge
    v-if="badge"
    color="primary"
    variant="outline"
    size="sm"
    icon="i-lucide-bot"
    :title="badge.title"
    :aria-label="badge.title"
    class="shrink-0 align-middle text-primary-900 dark:text-primary-100 bg-primary-50 dark:bg-primary-950/40"
  >
    {{ badge.label }}
  </UBadge>
</template>
