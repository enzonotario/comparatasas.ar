<script setup lang="ts">
import { cuentasBilleterasNavTabs } from '~/lib/cuentas-billeteras-nav'

const route = useRoute()

const tabs = cuentasBilleterasNavTabs

/** `/` es el canonical del ranking; `/cuentas-billeteras` redirige ahí. */
function normalizeCuentasPath(path: string): string {
  const p = path.replace(/\/$/, '') || '/'
  return p === '/' ? '/cuentas-billeteras' : p
}

function isActive(tabTo: string): boolean {
  return normalizeCuentasPath(route.path) === normalizeCuentasPath(tabTo)
}

function tabTo(tabToPath: string): string {
  return tabToPath === '/cuentas-billeteras' ? '/' : tabToPath
}
</script>

<template>
  <SubTabsNav aria-label="Sección de cuentas y billeteras" inner-class="sm:justify-center">
    <NuxtLink
      v-for="tab in tabs"
      :key="tab.to"
      :to="tabTo(tab.to)"
      class="inline-flex items-center gap-2 px-4 h-full flex-shrink-0 text-sm font-medium border-b-2 transition-colors"
      :class="
        isActive(tab.to)
          ? 'border-primary-500 text-primary-600 dark:text-primary-400'
          : 'border-transparent text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white'
      "
    >
      <UIcon :name="tab.icon" class="size-4 shrink-0" aria-hidden="true" />
      {{ tab.label }}
    </NuxtLink>
  </SubTabsNav>
</template>
