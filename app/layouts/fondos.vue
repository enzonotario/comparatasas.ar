<script setup lang="ts">
import DashboardShell from '~/components/DashboardShell.vue'
import FondosDashboardSidebar from '~/components/funds/FondosDashboardSidebar.vue'
import { withOutboundUtm } from '~/lib/outbound-url'

useFunds()
useAccounts()
</script>

<template>
  <DashboardShell sidebar-id="fondos" storage-key="fondos-dashboard">
    <template #sidebar="{ close }">
      <FondosDashboardSidebar @select="close" />
    </template>

    <template #sidebar-footer>
      <NuxtLink
        :to="withOutboundUtm('https://argentinadatos.com/', 'fondos')"
        target="_blank"
        rel="noopener noreferrer"
        class="flex items-center gap-2 w-full min-w-0 rounded-md hover:bg-elevated/50 transition-colors px-1 py-0.5"
      >
        <div
          class="size-8 shrink-0 rounded-full bg-elevated ring ring-default flex items-center justify-center"
        >
          <UIcon name="i-lucide-database" class="size-4 text-muted" />
        </div>
        <div class="min-w-0 flex-1">
          <p class="text-sm font-medium truncate">ArgentinaDatos</p>
        </div>
      </NuxtLink>
    </template>

    <slot />

    <PageGuide />
  </DashboardShell>
</template>
