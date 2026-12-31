<script setup lang="ts">
/**
 * Dashboard chrome shared by the dashboard layouts (/fondos, /datos-abiertos): site header,
 * resizable sidebar (a drawer on mobile, opened from `UDashboardNavbar`) and the panel area.
 * On very wide screens the dashboard stops at `max-w-8xl` (1920px) and is centered.
 */
defineProps<{
  /** `UDashboardSidebar` id. */
  sidebarId: string
  /** localStorage key for the sidebar size. */
  storageKey: string
}>()

const nuxtApp = useNuxtApp()

// Desktop: the panel is the only scroll container (fixed between the header and the bottom
// of the viewport), so the document never scrolls. Anything injected after the app (dev
// tools, toasts) cannot add a second scrollbar. Mobile keeps normal page scrolling.
useHead({ htmlAttrs: { class: 'lg:overflow-hidden' } })

const open = ref(false)

function close() {
  open.value = false
}
</script>

<template>
  <UApp>
    <GlobalSearch />

    <UHeader
      class="top-0 left-0 right-0 z-[60] bg-white/80 dark:bg-neutral-900/80 backdrop-blur-md max-lg:sticky lg:fixed"
      :ui="{
        container: 'max-w-8xl gap-1.5 md:gap-3',
        center: '!flex',
        toggle: '!hidden',
      }"
    >
      <template #title>
        <NuxtLink to="/" class="flex items-center gap-2">
          <img
            src="/assets/logo.png"
            alt="ComparaTasas.ar"
            class="w-8 h-8 shrink-0 rounded-full object-cover"
            loading="eager"
            fetchpriority="high"
          />
          <span class="text-lg font-bold text-zinc-900 dark:text-white hidden lg:block">
            ComparaTasas.ar
          </span>
        </NuxtLink>
      </template>

      <template #default>
        <CategorySelector />
      </template>

      <template #right>
        <UButton
          class="hidden h-7 sm:inline-flex"
          color="neutral"
          variant="outline"
          icon="i-lucide-search"
          label="Buscar"
          @click="() => nuxtApp.hooks.callHook('dashboard:search:toggle')"
        >
          <template #trailing>
            <UKbd value="meta" variant="subtle" />
            <UKbd value="k" variant="subtle" />
          </template>
        </UButton>
        <UButton
          class="inline-flex h-7 sm:hidden"
          color="neutral"
          variant="ghost"
          square
          icon="i-lucide-search"
          aria-label="Buscar"
          @click="() => nuxtApp.hooks.callHook('dashboard:search:toggle')"
        />
        <UColorModeSwitch />
      </template>

      <template #body>
        <CategorySelectorMobile />
      </template>
    </UHeader>

    <!-- localStorage, not cookie: a Set-Cookie on SSR responses stops the CDN from caching the HTML. -->
    <UDashboardGroup
      unit="rem"
      storage="local"
      :storage-key="storageKey"
      class="lg:mx-auto lg:max-w-8xl lg:border-x lg:border-default bg-neutral-50 dark:bg-neutral-950 max-lg:relative max-lg:!inset-auto max-lg:!top-auto max-lg:!bottom-auto max-lg:overflow-visible max-lg:h-auto max-lg:min-h-0 lg:fixed lg:!inset-x-0 lg:!top-[var(--ui-header-height)] lg:!bottom-0 lg:overflow-hidden"
    >
      <UDashboardSidebar
        :id="sidebarId"
        v-model:open="open"
        resizable
        :min-size="14"
        :default-size="18"
        :max-size="24"
        class="bg-elevated/25 h-full !min-h-0"
        :ui="{
          root: 'h-full !min-h-0',
          footer: 'lg:border-t lg:border-default',
        }"
      >
        <template #default>
          <slot name="sidebar" :close="close" />
        </template>

        <template v-if="$slots['sidebar-footer']" #footer>
          <slot name="sidebar-footer" />
        </template>
      </UDashboardSidebar>

      <div class="flex min-h-0 min-w-0 flex-1 flex-col max-lg:overflow-visible lg:overflow-hidden">
        <slot />
      </div>
    </UDashboardGroup>
  </UApp>
</template>
