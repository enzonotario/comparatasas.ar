<script setup lang="ts">
import { h, resolveComponent } from 'vue'
import type { TableColumn } from '@nuxt/ui'
import { useRouteQuery } from '@vueuse/router'
import { getEntityBySlug, getEntityLogo } from '~/lib/entities'
import {
  getEntityDetailPath,
  getProviderLinkProps,
  resolveEntitySlugFromNames,
  type ProviderLinkProps,
} from '~/lib/entity-links'
import {
  COMISIONES_BANCARIAS_BCRA_URL,
  COMISIONES_BANCARIAS_CATEGORIAS,
  COMISIONES_BANCARIAS_PRODUCTO_DEFAULT,
  COMISIONES_BANCARIAS_PRODUCTOS,
  formatComisionBancaria,
  formatPeriodo,
  getImporte,
  getConceptosDeProducto,
  getProductoNombre,
  ORDEN_ENTIDAD,
  parseOrden,
  resolveProducto,
  serializeOrden,
  sortComisionesBancarias,
  splitConceptos,
  type ComisionBancaria,
  type ComisionBancariaConcepto,
} from '~/lib/finance/comisiones-bancarias'
import { withOutboundUtm } from '~/lib/outbound-url'
import { withHeaderTooltip } from '~/lib/table-header-tooltip'
import { nextTableSortDesc } from '~/lib/table-sort'
import { ogUpdatedAtDate } from '~/utils/og-data'

definePageMeta({
  pageTitle: 'Comisiones bancarias',
  pageDescription:
    'Compará cuánto cobra cada banco por la caja de ahorro, la cuenta corriente, las tarjetas de crédito y los paquetes.',
})

const NuxtLink = resolveComponent('NuxtLink')
const UButton = resolveComponent('UButton')

interface ComisionRow extends ComisionBancaria {
  displayName: string
  initials: string
  logoUrl?: string
  providerLink?: ProviderLinkProps
}

const { comisiones, periodo, loading, error, fetch: fetchComisiones } = useComisionesBancarias()

await fetchComisiones().catch(() => undefined)

const isDesktop = useClientMediaQuery('(min-width: 1024px)')
const productoQuery = useRouteQuery('producto', COMISIONES_BANCARIAS_PRODUCTO_DEFAULT)
const searchQuery = useRouteQuery('q', '')
const ordenQuery = useRouteQuery('orden', '')

const producto = computed({
  get: () => resolveProducto(productoQuery.value),
  set: (value: string) => {
    productoQuery.value = value
    // Cada producto tiene sus conceptos: volver al orden por defecto.
    ordenQuery.value = ''
  },
})

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()
}

function getInitials(name: string): string {
  const words = name.split(/\s+/).filter(Boolean)
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase()
  return `${words[0]?.[0] ?? ''}${words[1]?.[0] ?? ''}`.toUpperCase()
}

const rows = computed<ComisionRow[]>(() =>
  comisiones.value
    .filter((item) => item.producto === producto.value)
    .map((item) => {
      const names = [item.entidad, item.nombreComercial]
      const slug = resolveEntitySlugFromNames(names)
      const entity = slug ? getEntityBySlug(slug) : undefined
      const displayName = entity?.name ?? item.nombreComercial ?? item.entidad
      return {
        ...item,
        displayName,
        initials: getInitials(displayName),
        logoUrl: item.logo || (entity && getEntityLogo(entity)) || undefined,
        providerLink: getProviderLinkProps(
          getEntityDetailPath(names, 'comisiones-bancarias'),
          undefined,
        ),
      }
    }),
)

const conceptos = computed(() => splitConceptos(getConceptosDeProducto(producto.value), rows.value))
const conceptosGratis = computed(() =>
  conceptos.value.gratis.map((concepto) => concepto.label.toLowerCase()).join(', '),
)
const hasObservaciones = computed(() => rows.value.some((row) => row.observaciones))

const orden = computed({
  get: () =>
    parseOrden(
      ordenQuery.value,
      conceptos.value.variables.map((concepto) => concepto.key),
    ),
  set: (value) => {
    ordenQuery.value = serializeOrden(value)
  },
})

const sorting = computed({
  get: () => [orden.value],
  set: (value) => {
    if (value[0]) orden.value = value[0]
  },
})

const ordenId = computed({
  get: () => orden.value.id,
  set: (id: string) => {
    orden.value = { id, desc: false }
  },
})

const ordenItems = computed(() => [
  ...conceptos.value.variables.map(({ key, label }) => ({ label, value: key })),
  { label: 'Nombre del banco', value: ORDEN_ENTIDAD },
])

/** Concepto destacado en las cards: el del orden actual, o el principal. */
const conceptoDestacado = computed(
  () =>
    conceptos.value.variables.find((concepto) => concepto.key === orden.value.id) ??
    conceptos.value.variables[0],
)
const conceptosSecundarios = computed(() =>
  conceptos.value.variables.filter((concepto) => concepto !== conceptoDestacado.value),
)

const sortedRows = computed(() => {
  const q = normalizeText(searchQuery.value)
  const filtered = q
    ? rows.value.filter((row) => normalizeText(`${row.displayName} ${row.entidad}`).includes(q))
    : rows.value
  return sortComisionesBancarias(filtered, orden.value, conceptos.value.variables)
})

const productoGroups = COMISIONES_BANCARIAS_CATEGORIAS.map((categoria) => ({
  ...categoria,
  productos: COMISIONES_BANCARIAS_PRODUCTOS.filter((item) => item.categoria === categoria.id),
}))
const productoItems = productoGroups.map((group) => [
  { type: 'label' as const, label: group.label },
  ...group.productos.map((item) => ({ label: item.nombre, value: item.id })),
])

const productoNombre = computed(() => getProductoNombre(producto.value))
const periodoLabel = computed(() => formatPeriodo(periodo.value))
const bcraUrl = computed(() =>
  withOutboundUtm(COMISIONES_BANCARIAS_BCRA_URL, 'comisiones-bancarias'),
)

function importeLabel(row: ComisionRow, concepto: ComisionBancariaConcepto): string {
  const { value, currency } = getImporte(row.conceptos, concepto)
  return formatComisionBancaria(value, currency)
}

function importeClass(row: ComisionRow, concepto: ComisionBancariaConcepto): string {
  const { value } = getImporte(row.conceptos, concepto)
  if (value == null) return 'text-muted'
  return value === 0 ? 'font-medium text-success' : 'font-medium text-highlighted'
}

function sortableHeader(label: string, description?: string) {
  return ({
    column,
  }: {
    column: { getIsSorted: () => false | 'asc' | 'desc'; toggleSorting: (desc?: boolean) => void }
  }) => {
    const isSorted = column.getIsSorted()
    const button = h(UButton, {
      color: 'neutral',
      variant: 'ghost',
      label,
      icon: isSorted
        ? isSorted === 'asc'
          ? 'i-lucide-arrow-up-narrow-wide'
          : 'i-lucide-arrow-down-wide-narrow'
        : 'i-lucide-arrow-up-down',
      class: '-mx-2.5 h-auto min-w-0 items-start whitespace-normal text-left font-semibold',
      ui: { label: 'min-w-0 !whitespace-normal !overflow-visible !text-clip' },
      onClick: () => column.toggleSorting(nextTableSortDesc(isSorted)),
    })
    return withHeaderTooltip(button, description)
  }
}

function renderBankCell(row: ComisionRow) {
  const avatar = row.logoUrl
    ? h('img', {
        src: row.logoUrl,
        alt: '',
        class: 'size-9 shrink-0 rounded-full object-contain',
        loading: 'lazy',
      })
    : h(
        'div',
        {
          class:
            'flex size-9 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-xs font-bold text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200',
        },
        row.initials,
      )
  const name = h(
    'span',
    {
      class: row.providerLink
        ? 'font-medium text-primary-600 group-hover:underline dark:text-primary-400'
        : 'font-medium text-highlighted',
    },
    row.displayName,
  )

  return row.providerLink
    ? h(
        NuxtLink,
        { ...row.providerLink, class: 'group flex min-w-40 items-center gap-3 whitespace-normal' },
        () => [avatar, name],
      )
    : h('div', { class: 'flex min-w-40 items-center gap-3 whitespace-normal' }, [avatar, name])
}

const columns = computed<TableColumn<ComisionRow>[]>(() => {
  const base: TableColumn<ComisionRow>[] = [
    {
      id: ORDEN_ENTIDAD,
      accessorKey: 'displayName',
      header: sortableHeader('Banco'),
      cell: ({ row }) => renderBankCell(row.original),
    },
    ...conceptos.value.variables.map((concepto): TableColumn<ComisionRow> => ({
      id: concepto.key,
      accessorFn: (row) => row.conceptos[concepto.key],
      header: sortableHeader(concepto.label, concepto.description),
      cell: ({ row }) =>
        h(
          'span',
          { class: `tabular-nums ${importeClass(row.original, concepto)}` },
          importeLabel(row.original, concepto),
        ),
    })),
  ]

  if (hasObservaciones.value) {
    base.push({
      id: 'observaciones',
      header: 'Observaciones',
      cell: ({ row }) =>
        h(
          'p',
          { class: 'min-w-56 max-w-80 whitespace-normal text-xs text-muted' },
          row.original.observaciones ?? '—',
        ),
    })
  }

  return base
})

defineOgImage('ComparaTasas.takumi', {
  title: 'Comisiones bancarias',
  items: sortedRows.value
    .filter(
      (row) =>
        conceptoDestacado.value &&
        getImporte(row.conceptos, conceptoDestacado.value).value !== null,
    )
    .slice(0, 3)
    .map((row) => ({
      name: row.displayName,
      rate: importeLabel(row, conceptoDestacado.value!),
    })),
  updatedAt: periodoLabel.value ?? ogUpdatedAtDate(),
})

const seoTitle = 'Comisiones bancarias: cuentas y tarjetas'
const seoDescription =
  'Compará las comisiones máximas de los bancos en Argentina: cajeros, caja de ahorro, cuenta corriente, tarjetas de crédito y paquetes, con datos del BCRA.'

useSeoMeta({
  title: seoTitle,
  description: seoDescription,
  ogTitle: `${seoTitle} - Compara Tasas`,
  ogDescription: seoDescription,
  twitterTitle: `${seoTitle} - Compara Tasas`,
  twitterDescription: seoDescription,
})

useHead({
  link: [
    { rel: 'canonical', href: 'https://comparatasas.ar/comisiones-bancarias' },
    {
      rel: 'alternate',
      hreflang: 'es-AR',
      href: 'https://comparatasas.ar/comisiones-bancarias',
    },
    {
      rel: 'alternate',
      hreflang: 'x-default',
      href: 'https://comparatasas.ar/comisiones-bancarias',
    },
  ],
})
</script>

<template>
  <div class="space-y-6">
    <USelect
      v-model="producto"
      :items="productoItems"
      size="lg"
      class="w-full lg:hidden"
      aria-label="Producto"
    />

    <div class="hidden flex-wrap gap-x-8 gap-y-4 lg:flex">
      <div v-for="group in productoGroups" :key="group.id" class="space-y-2">
        <p class="text-xs font-medium uppercase tracking-wide text-muted">{{ group.label }}</p>
        <div class="flex flex-wrap gap-2">
          <UButton
            v-for="item in group.productos"
            :key="item.id"
            size="sm"
            :color="producto === item.id ? 'primary' : 'neutral'"
            :variant="producto === item.id ? 'soft' : 'outline'"
            :aria-pressed="producto === item.id"
            @click="producto = item.id"
          >
            {{ item.nombre }}
          </UButton>
        </div>
      </div>
    </div>

    <UAlert
      v-if="error"
      color="error"
      title="No se pudieron cargar las comisiones"
      description="Reintentá en unos minutos. Si el problema sigue, avisanos."
      :actions="[{ label: 'Reintentar', onClick: () => fetchComisiones() }]"
    />

    <div v-else-if="loading && comisiones.length === 0" class="py-12 text-center text-muted">
      Cargando comisiones…
    </div>

    <template v-else>
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div class="min-w-0 space-y-1">
          <h2 class="text-lg font-medium text-highlighted">{{ productoNombre }}</h2>
          <p class="max-w-3xl text-sm text-muted">
            Importes máximos, con IVA incluido, que cada banco informa al BCRA. Tu banco puede
            bonificarte una parte o el total.
          </p>
        </div>
        <div class="text-xs text-muted lg:text-right">
          <p v-if="periodoLabel">Vigente en {{ periodoLabel }}</p>
          <p>
            Fuente:
            <a
              :href="bcraUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="font-medium text-primary-800 dark:text-primary-200"
              >BCRA</a
            >, vía
            <a
              href="https://argentinadatos.com/?utm_source=comparatasas&utm_medium=comisiones-bancarias&ref=comparatasas"
              target="_blank"
              rel="noopener noreferrer"
              class="font-medium text-primary-800 dark:text-primary-200"
              >ArgentinaDatos</a
            >
          </p>
        </div>
      </div>

      <UAlert
        v-if="producto === 'caja-ahorro'"
        color="info"
        variant="soft"
        icon="i-lucide-info"
        title="La caja de ahorro es gratuita por norma"
        description="No pagás por abrirla, mantenerla ni por la tarjeta de débito inicial. Lo que cambia entre bancos es, sobre todo, el uso de cajeros. En cuentas sueldo y previsionales no te pueden cobrar las extracciones hasta el total del haber."
      />

      <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
        <UInput
          v-model="searchQuery"
          icon="i-lucide-search"
          placeholder="Buscar banco"
          aria-label="Buscar banco"
          class="w-full sm:max-w-72"
        />
        <div class="flex min-w-0 items-center gap-2 lg:hidden">
          <USelect
            v-model="ordenId"
            :items="ordenItems"
            icon="i-lucide-arrow-up-down"
            aria-label="Ordenar por"
            class="min-w-0 flex-1 sm:w-72"
          />
          <UButton
            color="neutral"
            variant="outline"
            :icon="orden.desc ? 'i-lucide-arrow-down-wide-narrow' : 'i-lucide-arrow-up-narrow-wide'"
            :aria-label="orden.desc ? 'Ordenar de menor a mayor' : 'Ordenar de mayor a menor'"
            @click="orden = { ...orden, desc: !orden.desc }"
          />
        </div>
        <p class="text-xs text-muted sm:ml-auto">
          {{ sortedRows.length }} {{ sortedRows.length === 1 ? 'banco' : 'bancos' }}
        </p>
      </div>

      <UAlert
        v-if="sortedRows.length === 0"
        color="warning"
        variant="soft"
        title="Sin resultados"
        :description="
          searchQuery
            ? 'Ningún banco coincide con la búsqueda.'
            : 'El BCRA no publica comisiones de este producto por ahora.'
        "
      />

      <div v-else-if="isDesktop" class="overflow-x-auto rounded-lg border border-default">
        <UTable
          v-model:sorting="sorting"
          :sorting-options="{ manualSorting: true, enableSortingRemoval: false }"
          :data="sortedRows"
          :columns="columns"
          :get-row-id="(row) => row.codigoEntidad"
          class="min-w-full"
        />
      </div>

      <ul v-else class="flex flex-col gap-3">
        <li
          v-for="row in sortedRows"
          :key="row.codigoEntidad"
          class="rounded-lg border border-default p-3"
        >
          <div class="flex items-center justify-between gap-3">
            <component
              :is="row.providerLink ? NuxtLink : 'div'"
              v-bind="row.providerLink"
              class="flex min-w-0 items-center gap-3"
            >
              <img
                v-if="row.logoUrl"
                :src="row.logoUrl"
                alt=""
                class="size-10 shrink-0 rounded-full object-contain"
                loading="lazy"
              />
              <span
                v-else
                class="flex size-10 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-xs font-bold dark:bg-neutral-800"
              >
                {{ row.initials }}
              </span>
              <span class="min-w-0 font-medium text-highlighted">{{ row.displayName }}</span>
            </component>
            <div v-if="conceptoDestacado" class="max-w-[45%] shrink-0 text-right">
              <p class="text-lg tabular-nums" :class="importeClass(row, conceptoDestacado)">
                {{ importeLabel(row, conceptoDestacado) }}
              </p>
              <p class="text-xs text-muted">{{ conceptoDestacado.label }}</p>
            </div>
          </div>
          <dl
            v-if="conceptosSecundarios.length"
            class="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-default pt-3 text-sm"
          >
            <div v-for="concepto in conceptosSecundarios" :key="concepto.key" class="min-w-0">
              <dt class="text-xs text-muted">{{ concepto.label }}</dt>
              <dd class="tabular-nums" :class="importeClass(row, concepto)">
                {{ importeLabel(row, concepto) }}
              </dd>
            </div>
          </dl>
          <p v-if="row.observaciones" class="mt-3 break-words text-xs text-muted">
            {{ row.observaciones }}
          </p>
        </li>
      </ul>

      <p class="text-xs text-muted">
        <template v-if="conceptosGratis">
          Gratis en todos los bancos: {{ conceptosGratis }}.
        </template>
        N/A: el banco informa que el concepto no aplica.
      </p>
    </template>
  </div>
</template>
