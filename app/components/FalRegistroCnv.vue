<script setup lang="ts">
import { getEntityBySlug, getEntityLogo, resolveEntitySlug } from '~/lib/entities'
import { resolveProviderLogo } from '~/lib/charts/provider-logos'
import { withOutboundUtm } from '~/lib/outbound-url'
import {
  filasRegistroCnvFal,
  filterRegistroCnvFal,
  formatFechaFal,
  labelConocido,
  vehiculoLabels,
  type FilaRegistroCnvFal,
  type RegistroCnvFal,
} from '~/lib/finance/fal'

const props = defineProps<{ registro: RegistroCnvFal }>()

const PAGE_SIZE = 20

const busqueda = defineModel<string>('busqueda', { default: '' })
const entidad = defineModel<string>('entidad', { default: '' })
const vehiculo = ref('all')
const pagina = ref(1)

const filas = computed(() => filasRegistroCnvFal(props.registro))

const filtradas = computed(() =>
  filterRegistroCnvFal(filas.value, {
    q: busqueda.value || '',
    vehiculo: vehiculo.value,
    entidad: entidad.value || null,
  }),
)

onMounted(() => {
  if (entidad.value) {
    nextTick(() => document.getElementById('registro-cnv')?.scrollIntoView({ block: 'start' }))
  }
})

watch([busqueda, entidad, vehiculo], () => {
  pagina.value = 1
})

const visibles = computed(() =>
  filtradas.value.slice((pagina.value - 1) * PAGE_SIZE, pagina.value * PAGE_SIZE),
)

const nombreEntidad = computed(() => {
  if (!entidad.value) return null
  return (
    props.registro.entidadesHabilitadas.find((item) => item.entidad === entidad.value)
      ?.nombreComercial ?? entidad.value
  )
})

const sinVehiculos = computed(() =>
  props.registro.entidadesHabilitadas.filter((item) => item.cantidadVehiculos === 0),
)

const ultimaCuotaparte = computed(
  () =>
    [...(props.registro.cuotapartes ?? [])]
      .filter((item) => item.enlace)
      .sort((a, b) => (b.fecha ?? '').localeCompare(a.fecha ?? ''))[0],
)

const opcionesVehiculo = [
  { value: 'all', label: 'Todos' },
  ...Object.entries(vehiculoLabels).map(([value, label]) => ({ value, label })),
]

const logos = computed(() => {
  const mapa = new Map<string, string | undefined>()
  for (const item of props.registro.entidadesHabilitadas) {
    if (mapa.has(item.entidad)) continue
    const slug = resolveEntitySlug(item.nombreComercial) ?? resolveEntitySlug(item.entidad)
    const conocida = slug ? getEntityBySlug(slug) : undefined
    mapa.set(
      item.entidad,
      (conocida && getEntityLogo(conocida)) || resolveProviderLogo(item.nombreComercial),
    )
  }
  return mapa
})

function iniciales(nombre: string): string {
  const palabras = nombre.split(/\s+/).filter(Boolean)
  if (palabras.length === 1) return palabras[0]!.slice(0, 2).toUpperCase()
  return `${palabras[0]?.[0] ?? ''}${palabras[1]?.[0] ?? ''}`.toUpperCase()
}

function enlaceCnv(url: string): string {
  return withOutboundUtm(url, 'fal')
}

function detalle(row: FilaRegistroCnvFal): string {
  const fecha = formatFechaFal(row.fechaAutorizacion)
  return [
    `N.º ${row.numeroRegistro}`,
    labelConocido(vehiculoLabels, row.vehiculo),
    fecha ? `Autorizado el ${fecha}` : null,
  ]
    .filter(Boolean)
    .join(' · ')
}

function limpiar() {
  busqueda.value = ''
  entidad.value = ''
  vehiculo.value = 'all'
}

const hayFiltros = computed(
  () => Boolean(busqueda.value || entidad.value) || vehiculo.value !== 'all',
)
</script>

<template>
  <section
    id="registro-cnv"
    class="scroll-mt-20 space-y-4 pt-4"
    aria-labelledby="registro-cnv-titulo"
  >
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="min-w-0 space-y-0.5">
        <h2 id="registro-cnv-titulo" class="text-lg font-medium text-neutral-900 dark:text-white">
          Vehículos FAL autorizados por la CNV
        </h2>
        <p class="max-w-3xl text-xs text-muted">
          {{ registro.vehiculos.length }} vehículos y
          {{ registro.entidadesHabilitadas.length }} entidades habilitadas. La ficha de la CNV reúne
          el reglamento o contrato y las presentaciones de cada vehículo.
        </p>
      </div>
      <div class="flex flex-col items-end gap-0.5 text-xs text-muted">
        <p>
          Fuente:
          <a
            :href="enlaceCnv(registro.fuenteUrl)"
            target="_blank"
            rel="noopener noreferrer"
            class="font-medium text-primary-800 dark:text-primary-200"
          >
            CNV
          </a>
        </p>
        <a
          v-if="ultimaCuotaparte?.enlace"
          :href="enlaceCnv(ultimaCuotaparte.enlace)"
          target="_blank"
          rel="noopener noreferrer"
          class="text-primary-600 hover:underline dark:text-primary-400"
        >
          Cuotapartes al {{ formatFechaFal(ultimaCuotaparte.fecha) }}
        </a>
      </div>
    </div>

    <div class="flex flex-wrap items-end gap-3">
      <UFormField label="Buscar en el registro" class="w-full sm:w-72">
        <UInput
          v-model="busqueda"
          icon="i-lucide-search"
          placeholder="Fondo, entidad o N.º de registro"
          class="w-full"
        />
      </UFormField>
      <div class="flex flex-wrap gap-2">
        <UButton
          v-for="opcion in opcionesVehiculo"
          :key="opcion.value"
          size="sm"
          :color="vehiculo === opcion.value ? 'primary' : 'neutral'"
          :variant="vehiculo === opcion.value ? 'soft' : 'outline'"
          :aria-pressed="vehiculo === opcion.value"
          @click="vehiculo = opcion.value"
        >
          {{ opcion.label }}
        </UButton>
        <UButton
          v-if="nombreEntidad"
          size="sm"
          color="primary"
          variant="soft"
          trailing-icon="i-lucide-x"
          :aria-label="`Quitar filtro ${nombreEntidad}`"
          @click="entidad = ''"
        >
          {{ nombreEntidad }}
        </UButton>
        <UButton
          v-if="hayFiltros"
          color="neutral"
          variant="ghost"
          size="sm"
          label="Limpiar"
          @click="limpiar"
        />
      </div>
    </div>

    <p class="text-xs text-muted" role="status">{{ filtradas.length }} vehículos</p>

    <UAlert
      v-if="filtradas.length === 0"
      color="warning"
      variant="soft"
      title="Sin resultados"
      description="Probá con otro nombre o número de registro."
    />

    <ul v-else class="divide-y divide-default rounded-lg border border-default">
      <li
        v-for="row in visibles"
        :key="row.numeroRegistro"
        class="flex flex-col gap-2 px-3 py-3 sm:flex-row sm:items-center sm:gap-4"
      >
        <div class="flex min-w-0 flex-1 items-start gap-3">
          <img
            v-if="logos.get(row.entidad)"
            :src="logos.get(row.entidad)"
            alt=""
            class="size-8 shrink-0 rounded-full object-contain"
            loading="lazy"
          />
          <div
            v-else
            class="flex size-8 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[11px] font-bold text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
            aria-hidden="true"
          >
            {{ iniciales(row.nombreComercial) }}
          </div>
          <div class="min-w-0 space-y-0.5">
            <p class="break-words text-sm font-medium text-neutral-900 dark:text-white">
              {{ row.denominacion }}
            </p>
            <p class="break-words text-xs text-neutral-600 dark:text-neutral-300">
              <button
                type="button"
                class="font-medium hover:underline"
                :title="`Ver todos los vehículos de ${row.nombreComercial}`"
                @click="entidad = row.entidad"
              >
                {{ row.nombreComercial }}
              </button>
              <span v-if="row.nombreComercial !== row.entidadHabilitada" class="text-muted">
                · {{ row.entidadHabilitada }}
              </span>
            </p>
            <p class="text-xs text-muted">{{ detalle(row) }}</p>
          </div>
        </div>
        <div class="flex shrink-0 gap-3 pl-11 text-xs sm:pl-0">
          <a
            v-if="row.contratoUrl"
            :href="enlaceCnv(row.contratoUrl)"
            target="_blank"
            rel="noopener noreferrer"
            class="text-primary-600 hover:underline dark:text-primary-400"
          >
            Contrato
          </a>
          <a
            :href="enlaceCnv(row.enlace)"
            target="_blank"
            rel="noopener noreferrer"
            class="text-primary-600 hover:underline dark:text-primary-400"
            :aria-label="`Ficha CNV de ${row.denominacion}`"
          >
            Ficha CNV
          </a>
        </div>
      </li>
    </ul>

    <div v-if="filtradas.length > PAGE_SIZE" class="flex justify-end">
      <UPagination
        v-model:page="pagina"
        :items-per-page="PAGE_SIZE"
        :total="filtradas.length"
        :sibling-count="1"
        show-edges
        size="sm"
        color="neutral"
        active-color="neutral"
      />
    </div>

    <p v-if="sinVehiculos.length && !hayFiltros" class="text-xs text-muted">
      Entidades habilitadas sin vehículos autorizados:
      {{ sinVehiculos.map((item) => item.denominacion).join(' · ') }}
    </p>
  </section>
</template>
