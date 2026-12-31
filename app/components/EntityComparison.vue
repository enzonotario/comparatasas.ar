<script setup lang="ts">
import { getEntityBySlug, getEntityLogo } from '~/lib/entities'
import type { EntitySummary } from '~/lib/entities-products'
import {
  buildComparison,
  countComparisonRows,
  ENTITY_COMPARE_QUERY,
  filterComparison,
  MAX_COMPARED,
  parseComparedSlugs,
  rankSimilarEntities,
  suggestEntities,
} from '~/lib/entity-comparison'

const props = defineProps<{
  current: EntitySummary
  entities: EntitySummary[]
}>()

const route = useRoute()
const router = useRouter()

// In the payload, so hydration repeats the suggestion of the (cached) server HTML.
const seed = useState(`entity-comparison-seed-${props.current.slug}`, () =>
  Math.floor(Math.random() * 2 ** 31),
)

const comparable = computed(() => props.entities.filter((entity) => entity.products.length > 0))
const bySlug = computed(() => new Map(comparable.value.map((entity) => [entity.slug, entity])))
const ranked = computed(() => rankSimilarEntities(props.current, comparable.value))

const requestedSlugs = computed(() =>
  parseComparedSlugs(
    route.query[ENTITY_COMPARE_QUERY],
    props.current.slug,
    new Set(bySlug.value.keys()),
  ),
)
const isSuggestion = computed(() => requestedSlugs.value === undefined)
const comparedSlugs = computed(
  () => requestedSlugs.value ?? suggestEntities(ranked.value, { seed: seed.value }),
)
const columns = computed(() => [
  props.current,
  ...comparedSlugs.value.map((slug) => bySlug.value.get(slug)!),
])
const canAdd = computed(
  () => columns.value.length < MAX_COMPARED && comparable.value.length > columns.value.length,
)

function setCompared(slugs: string[]) {
  return router.replace({
    query: { ...route.query, [ENTITY_COMPARE_QUERY]: slugs.join(',') },
    hash: route.hash,
  })
}

function changeEntity(index: number, slug: string) {
  setCompared(comparedSlugs.value.map((item, position) => (position === index ? slug : item)))
}

function removeEntity(slug: string) {
  setCompared(comparedSlugs.value.filter((item) => item !== slug))
}

function addEntity(slug: string | undefined) {
  if (slug) setCompared([...comparedSlugs.value, slug])
}

const canSuggest = computed(() =>
  ranked.value.some(({ entity }) => !comparedSlugs.value.includes(entity.slug)),
)

function suggestAgain() {
  const next = suggestEntities(ranked.value, {
    seed: Math.floor(Math.random() * 2 ** 31),
    count: Math.max(1, comparedSlugs.value.length),
    exclude: comparedSlugs.value,
  })
  if (next.length) setCompared(next)
}

function logoOf(slug: string): string | undefined {
  const entity = getEntityBySlug(slug)
  return entity && getEntityLogo(entity)
}

const SIMILAR_IN_MENU = 8

/** Menu of one slot: every entity except the ones in the other columns. */
function menuItems(ownSlug?: string) {
  const taken = new Set(columns.value.map((entity) => entity.slug).filter((s) => s !== ownSlug))
  const toItem = (entity: EntitySummary) => ({
    label: entity.name,
    value: entity.slug,
    avatar: { src: logoOf(entity.slug), alt: entity.name },
  })
  const similar = ranked.value
    .map(({ entity }) => entity)
    .filter((entity) => !taken.has(entity.slug))
    .slice(0, SIMILAR_IN_MENU)
  const similarSlugs = new Set(similar.map((entity) => entity.slug))
  const rest = comparable.value.filter(
    (entity) => !taken.has(entity.slug) && !similarSlugs.has(entity.slug),
  )

  return [
    { label: 'Parecidas', items: similar },
    { label: similar.length ? 'Todas las demás' : 'Todas', items: rest },
  ]
    .filter((group) => group.items.length)
    .map((group) => [{ type: 'label' as const, label: group.label }, ...group.items.map(toItem)])
}

const showAll = ref(false)
const allSections = computed(() => buildComparison(columns.value))
const sharedSections = computed(() => filterComparison(allSections.value))
const sections = computed(() => (showAll.value ? allSections.value : sharedSections.value))
const hiddenCount = computed(
  () => countComparisonRows(allSections.value) - countComparisonRows(sharedSections.value),
)
const hasBest = computed(() =>
  sections.value.some((section) => section.rows.some((row) => row.cells.some((cell) => cell.best))),
)

// Phones: the row name takes a full line and values sit in equal columns below it.
const gridClass =
  'grid grid-cols-[repeat(var(--columns),minmax(0,1fr))] sm:grid-cols-[minmax(9rem,1.1fr)_repeat(var(--columns),minmax(0,1fr))]'
</script>

<template>
  <section aria-labelledby="comparar-titulo" class="space-y-4">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="min-w-0">
        <h2 id="comparar-titulo" class="text-xl font-bold text-highlighted">
          Compará {{ current.name }} lado a lado
        </h2>
        <p class="mt-1 text-sm text-muted">
          <template v-if="isSuggestion && comparedSlugs.length">
            Te sugerimos una entidad con productos parecidos. Podés cambiarla o sumar otra.
          </template>
          <template v-else>Elegí hasta {{ MAX_COMPARED - 1 }} entidades para comparar.</template>
        </p>
      </div>
      <UButton
        v-if="canSuggest"
        size="sm"
        color="neutral"
        variant="ghost"
        class="max-sm:-ms-2.5"
        icon="i-lucide-shuffle"
        :label="comparedSlugs.length > 1 ? 'Sugerir otras' : 'Sugerir otra'"
        @click="suggestAgain"
      />
    </div>

    <div class="grid gap-2 sm:grid-cols-2">
      <div v-for="(slug, index) in comparedSlugs" :key="slug" class="flex min-w-0 gap-1">
        <USelectMenu
          :model-value="slug"
          value-key="value"
          :items="menuItems(slug)"
          :avatar="{ src: logoOf(slug), alt: bySlug.get(slug)?.name }"
          :search-input="{ placeholder: 'Buscar entidad…' }"
          :aria-label="`Cambiar ${bySlug.get(slug)?.name}`"
          color="neutral"
          class="min-w-0 flex-1"
          @update:model-value="(value: string) => changeEntity(index, value)"
        />
        <UButton
          color="neutral"
          variant="ghost"
          icon="i-lucide-x"
          :aria-label="`Quitar ${bySlug.get(slug)?.name}`"
          @click="removeEntity(slug)"
        />
      </div>
      <USelectMenu
        v-if="canAdd"
        :key="`agregar-${comparedSlugs.join()}`"
        :model-value="undefined"
        value-key="value"
        :items="menuItems()"
        icon="i-lucide-plus"
        placeholder="Agregar entidad"
        aria-label="Agregar entidad"
        :search-input="{ placeholder: 'Buscar entidad…' }"
        color="neutral"
        class="w-full min-w-0"
        @update:model-value="(value: string | undefined) => addEntity(value)"
      />
    </div>

    <p
      v-if="!comparedSlugs.length"
      class="rounded-lg border border-dashed border-default px-4 py-10 text-center text-sm text-muted"
    >
      Agregá una entidad para ver sus productos al lado de los de {{ current.name }}.
    </p>

    <template v-else>
      <!-- No overflow-hidden here: it would disable the sticky header. -->
      <div
        role="table"
        aria-labelledby="comparar-titulo"
        class="rounded-lg border border-default bg-default text-sm"
        :style="{ '--columns': columns.length }"
      >
        <div
          role="rowgroup"
          class="sticky top-[var(--ui-header-height)] z-20 rounded-t-lg border-b border-default bg-default"
        >
          <div role="row" :class="gridClass">
            <span role="columnheader" class="self-center px-3 text-muted max-sm:sr-only">
              Producto
            </span>
            <div
              v-for="column in columns"
              :key="column.slug"
              role="columnheader"
              class="flex min-w-0 flex-col items-center gap-1 px-2 py-2.5 text-center"
            >
              <UAvatar
                :src="logoOf(column.slug)"
                :alt="column.name"
                size="md"
                referrerpolicy="no-referrer"
                :ui="{ image: 'object-contain' }"
              />
              <span
                v-if="column.slug === current.slug"
                class="line-clamp-2 max-w-full text-xs font-semibold text-highlighted sm:text-sm"
              >
                {{ column.name }}
              </span>
              <NuxtLink
                v-else
                :to="`/entidades/${column.slug}`"
                class="line-clamp-2 max-w-full text-xs font-semibold text-primary hover:underline sm:text-sm"
              >
                {{ column.name }}
              </NuxtLink>
            </div>
          </div>
        </div>

        <div v-for="section in sections" :key="section.key" role="rowgroup">
          <div role="row" class="border-b border-default bg-elevated/50">
            <span
              role="rowheader"
              :aria-colspan="columns.length + 1"
              class="block px-3 py-2 font-semibold text-highlighted"
            >
              {{ section.label }}
            </span>
          </div>

          <div
            v-for="row in section.rows"
            :key="row.key"
            role="row"
            class="items-center border-b border-default py-2.5"
            :class="gridClass"
          >
            <div role="rowheader" class="px-3 max-sm:col-span-full max-sm:pb-1.5">
              <span class="text-toned">{{ row.label }}</span>
              <span v-if="row.hint" class="text-xs text-muted max-sm:ml-1.5 sm:block">
                {{ row.hint }}
              </span>
            </div>
            <div
              v-for="(cell, index) in row.cells"
              :key="columns[index]!.slug"
              role="cell"
              class="min-w-0 self-start px-2 text-center sm:self-center"
            >
              <span
                v-if="cell.available"
                class="font-medium"
                :class="cell.best ? 'text-success' : 'text-highlighted'"
              >
                <UIcon
                  v-if="cell.best"
                  name="i-lucide-circle-check"
                  class="mr-0.5 inline-block size-3.5 align-[-0.15em]"
                  aria-hidden="true"
                />{{ cell.text }}<span v-if="cell.best" class="sr-only"> (mejor valor)</span>
              </span>
              <span v-else class="text-dimmed">
                <span aria-hidden="true">—</span><span class="sr-only">No tiene</span>
              </span>
              <span
                v-if="cell.detail"
                class="mt-0.5 line-clamp-3 text-xs break-words text-muted"
                :title="cell.detail"
              >
                {{ cell.detail }}
              </span>
            </div>
          </div>
        </div>

        <p v-if="!sections.length" class="px-4 py-8 text-center text-muted">
          Estas entidades no tienen productos en común en nuestras comparativas.
        </p>

        <div
          v-if="hiddenCount || hasBest"
          class="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"
        >
          <p v-if="hasBest" class="flex items-center gap-1 text-xs text-muted">
            <UIcon
              name="i-lucide-circle-check"
              class="size-3.5 shrink-0 text-success"
              aria-hidden="true"
            />
            Mejor valor entre las comparadas
          </p>
          <UButton
            v-if="hiddenCount"
            size="sm"
            color="neutral"
            variant="outline"
            :icon="showAll ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'"
            :label="
              showAll
                ? 'Ver solo lo que tienen en común'
                : hiddenCount === 1
                  ? 'Ver 1 producto que ofrece solo una'
                  : `Ver ${hiddenCount} productos que ofrece solo una`
            "
            :aria-expanded="showAll"
            @click="showAll = !showAll"
          />
        </div>
      </div>
    </template>
  </section>
</template>
