<script setup lang="ts">
import {
  OPEN_DATA_ENDPOINTS,
  openDataEndpointPath,
  openDataEndpointUrl,
} from '~/lib/open-data-analytics'
</script>

<template>
  <ul class="divide-y divide-default">
    <li
      v-for="endpoint in OPEN_DATA_ENDPOINTS"
      :key="endpoint.file"
      class="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
    >
      <div class="min-w-0 space-y-1">
        <p class="flex flex-wrap items-center gap-2 text-sm font-medium text-highlighted">
          {{ endpoint.title }}
          <UBadge v-if="endpoint.heavy" color="warning" variant="subtle" size="sm">
            Archivo pesado (~1 MB)
          </UBadge>
        </p>
        <p class="text-sm text-muted">{{ endpoint.description }}</p>
        <code class="block truncate text-xs text-muted">{{
          openDataEndpointUrl(endpoint.file)
        }}</code>
      </div>
      <div class="flex shrink-0 gap-2">
        <UButton
          :to="openDataEndpointPath(endpoint.file)"
          target="_blank"
          external
          size="xs"
          color="neutral"
          variant="outline"
          icon="i-lucide-external-link"
          :aria-label="`Abrir ${endpoint.file}`"
        >
          Abrir
        </UButton>
        <UButton
          :to="openDataEndpointPath(endpoint.file)"
          :download="endpoint.file"
          external
          size="xs"
          color="neutral"
          variant="soft"
          icon="i-lucide-download"
          :aria-label="`Descargar ${endpoint.file}`"
        >
          Descargar
        </UButton>
      </div>
    </li>
  </ul>
</template>
