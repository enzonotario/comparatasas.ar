<script setup lang="ts">
import {
  ENTITY_TYPE_LABELS,
  ENTITIES,
  getEntityLogo,
} from '~/lib/entities'
import {
  buildEntitySearchItems,
  filterBySearchTokens,
  sortByPriorityMap,
} from '~/lib/global-search'
import { cuentasBilleterasNavTabs } from '~/lib/cuentas-billeteras-nav'
import { plazosFijosNavTabs } from '~/lib/plazos-fijos-nav'
import { usdNavTabs } from '~/lib/usd-nav'

const open = ref(false)
const searchTerm = ref('')

function cuentasBilleterasSearchId(to: string) {
  return `cuentas-billeteras-${to.replace(/^\/cuentas-billeteras\/?/, '') || 'ranking'}`
}

function plazosFijosSearchId(to: string) {
  return `plazos-fijos-${to.replace(/^\/plazos-fijos\/?/, '') || 'tradicional'}`
}

function usdSearchId(to: string) {
  return `usd-${to.replace(/^\/usd\/?/, '') || 'inversiones'}`
}

const cuentasBilleterasSubpages = cuentasBilleterasNavTabs.map((tab) => ({
  id: cuentasBilleterasSearchId(tab.to),
  label:
    tab.to === '/cuentas-billeteras'
      ? 'Cuentas y Billeteras'
      : `Cuentas y Billeteras / ${tab.label}`,
  suffix: 'Cuentas y Billeteras',
  icon: tab.icon,
  to: tab.to === '/cuentas-billeteras' ? '/' : tab.to,
}))

const plazosFijosSubpages = plazosFijosNavTabs.map((tab) => ({
  id: plazosFijosSearchId(tab.to),
  label: `Plazo Fijo / ${tab.label}`,
  suffix: 'Plazos Fijos',
  icon: tab.icon,
  to: tab.to,
}))

const usdSubpages = usdNavTabs.map((tab) => ({
  id: usdSearchId(tab.to),
  label: tab.to === '/usd' ? 'Inversiones en USD' : `USD / ${tab.label}`,
  suffix: 'USD',
  icon: tab.icon,
  to: tab.to,
  keywords: ['usd', 'dolar', 'dolares', 'dólares'],
}))

const subpages = [...cuentasBilleterasSubpages, ...plazosFijosSubpages, ...usdSubpages]

/** Prioridad de aparición al buscar (mismo orden que las tabs). */
const searchPriority = {
  ...Object.fromEntries(
    cuentasBilleterasNavTabs.map((tab, index) => [cuentasBilleterasSearchId(tab.to), index]),
  ),
  ...Object.fromEntries(
    plazosFijosNavTabs.map((tab, index) => [plazosFijosSearchId(tab.to), 50 + index]),
  ),
  ...Object.fromEntries(
    usdNavTabs.map((tab, index) => [usdSearchId(tab.to), 100 + index]),
  ),
} as Record<string, number>

function postFilterSearchItems<
  T extends { id?: string; label?: string; suffix?: string; keywords?: string[] },
>(term: string, items: T[]) {
  return sortByPriorityMap(filterBySearchTokens(term, items), searchPriority)
}

/** Solo al escribir: no inundar el menú vacío con todo el directorio. */
function postFilterEntitySearchItems<
  T extends { id?: string; label?: string; suffix?: string; keywords?: string[] },
>(term: string, items: T[]) {
  if (!term.trim()) return []
  return filterBySearchTokens(term, items)
}

const entityItems = buildEntitySearchItems(ENTITIES, ENTITY_TYPE_LABELS).map((item, index) => {
  const logo = getEntityLogo(ENTITIES[index]!)
  if (!logo) return item
  return {
    id: item.id,
    label: item.label,
    suffix: item.suffix,
    keywords: item.keywords,
    to: item.to,
    avatar: { src: logo, alt: item.label, loading: 'lazy' as const },
  }
})

const groups = [
  {
    id: 'pages',
    label: 'Páginas',
    ignoreFilter: true,
    postFilter: postFilterSearchItems,
    items: [
      ...subpages,
      {
        id: 'fondos',
        label: 'Fondos de Inversión',
        suffix: 'Comparador',
        icon: 'i-lucide-chart-no-axes-combined',
        to: '/fondos',
      },
      {
        id: 'criptomonedas',
        label: 'Criptomonedas',
        suffix: 'Comparador',
        icon: 'i-lucide-bitcoin',
        to: '/criptomonedas',
      },
      {
        id: 'remesas',
        label: 'Remesas',
        suffix: 'Comparador',
        icon: 'i-lucide-globe',
        to: '/remesas',
        keywords: ['usd', 'dolar', 'dolares', 'dólares', 'envio', 'envío'],
      },
      {
        id: 'contado-cuotas',
        label: 'Contado vs Cuotas',
        suffix: 'Simulador',
        icon: 'i-lucide-credit-card',
        to: '/contado-cuotas',
      },
      {
        id: 'creditos-hipotecarios-uva',
        label: 'Créditos Hipotecarios UVA',
        suffix: 'Comparador',
        icon: 'i-lucide-home',
        to: '/creditos-hipotecarios-uva',
      },
      {
        id: 'prestamos-personales',
        label: 'Préstamos Personales',
        suffix: 'Comparador',
        icon: 'i-lucide-banknote',
        to: '/prestamos-personales',
      },
      {
        id: 'comisiones-bancarias',
        label: 'Comisiones bancarias',
        suffix: 'Comparador',
        icon: 'i-lucide-landmark',
        to: '/comisiones-bancarias',
        keywords: ['caja de ahorro', 'cajero', 'mantenimiento', 'tarjeta de crédito', 'paquete'],
      },
      {
        id: 'comisiones-cobro',
        label: 'Comisiones de cobro',
        suffix: 'Comparador',
        icon: 'i-lucide-receipt',
        to: '/comisiones-cobro',
      },
      {
        id: 'fal',
        label: 'Fondo de Asistencia Laboral',
        suffix: 'Comparador',
        icon: 'i-lucide-shield-check',
        to: '/fal',
        keywords: ['fal', 'fondo de asistencia laboral', 'indemnizaciones'],
      },
      {
        id: 'comisiones-brokers',
        label: 'Comisiones de brokers',
        suffix: 'Comparador',
        icon: 'i-lucide-briefcase-business',
        to: '/comisiones-brokers',
      },
      {
        id: 'bonos-cer',
        label: 'Bonos CER',
        suffix: 'Comparador',
        icon: 'i-lucide-landmark',
        to: '/bonos-cer',
      },
      {
        id: 'lecaps',
        label: 'LECAPs y BONCAPs',
        suffix: 'Comparador',
        icon: 'i-lucide-file-chart-column',
        to: '/lecaps',
        keywords: ['letras', 'letra', 'letras del tesoro', 'boncaps', 'boncap', 'lecap', 'lecaps'],
      },
      {
        id: 'cauciones',
        label: 'Cauciones',
        suffix: 'Comparador',
        icon: 'i-lucide-handshake',
        to: '/cauciones',
        keywords: ['ars', 'pesos'],
      },
      {
        id: 'cauciones-usd',
        label: 'Cauciones en USD',
        suffix: 'Comparador',
        icon: 'i-lucide-handshake',
        to: '/cauciones?moneda=usd',
        keywords: ['usd', 'dolar', 'dolares', 'dólares'],
      },
      {
        id: 'entidades',
        label: 'Entidades',
        suffix: 'Directorio',
        icon: 'i-lucide-building-2',
        to: '/entidades',
        keywords: ['bancos', 'billeteras', 'brokers', 'remesadoras', 'entidad'],
      },
    ],
  },
  {
    id: 'entities',
    label: 'Entidades',
    ignoreFilter: true,
    postFilter: postFilterEntitySearchItems,
    items: entityItems,
  },
  {
    id: 'links',
    label: 'Enlaces',
    ignoreFilter: true,
    postFilter: postFilterSearchItems,
    items: [
      {
        id: 'sumarse',
        label: 'Sumarse',
        suffix: 'Información',
        icon: 'i-lucide-user-plus',
        to: '/sumarse',
      },
      {
        id: 'datos-abiertos',
        label: 'Datos abiertos',
        suffix: 'Estadísticas',
        icon: 'i-lucide-chart-column',
        to: '/datos-abiertos',
        keywords: ['analytics', 'estadisticas', 'visitas', 'clics', 'api', 'open data'],
      },
      {
        id: 'github',
        label: 'GitHub',
        suffix: 'Código abierto',
        icon: 'i-lucide-github',
        href: 'https://github.com/enzonotario/comparatasas.ar?utm_source=comparatasas&utm_medium=search&ref=comparatasas',
        target: '_blank',
      },
      {
        id: 'comparadolar',
        label: 'ComparaDolar.ar',
        suffix: 'Sitio amigo',
        icon: 'i-lucide-arrow-up-right',
        href: 'https://comparadolar.ar/?utm_source=comparatasas&utm_medium=search&ref=comparatasas',
        target: '_blank',
      },
    ],
  },
]

useRuntimeHook('dashboard:search:toggle', () => {
  open.value = !open.value
})

defineShortcuts({
  meta_k: {
    usingInput: true,
    handler: () => {
      open.value = !open.value
    },
  },
})

function onSelect(val: any) {
  if (!val) return
  if (val.to) {
    navigateTo(val.to)
  } else if (val.href) {
    window.open(val.href, val.target || '_blank')
  }
  open.value = false
}
</script>

<template>
  <UModal v-model:open="open" :ui="{ content: 'sm:max-w-lg' }">
    <template #content>
      <UCommandPalette
        v-model:search-term="searchTerm"
        :groups="groups"
        placeholder="Buscar páginas o entidades..."
        :autofocus="true"
        close
        @update:open="open = $event"
        @update:model-value="onSelect"
      />
    </template>
  </UModal>
</template>
