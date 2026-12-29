<script setup lang="ts">
import DashboardShell from '~/components/DashboardShell.vue'
import OpenDataDashboardSidebar from '~/components/open-data/OpenDataDashboardSidebar.vue'
</script>

<template>
  <DashboardShell sidebar-id="datos-abiertos" storage-key="datos-abiertos-dashboard">
    <template #sidebar="{ close }">
      <OpenDataDashboardSidebar @select="close" />
    </template>

    <slot />

    <PageGuide />
  </DashboardShell>
</template>
