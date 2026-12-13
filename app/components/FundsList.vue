<script setup lang="ts">
import { trackedClickListeners } from '~/lib/tracked-click'
import { analyticsForTypeLabel } from '~/lib/analytics-categories'
import {
  ACCOUNT_HISTORY_PROVIDER_SLUGS,
  getProviderApiName,
  getProviderSlug,
} from '~/composables/useAccountHistory'
import { useAnalytics } from '~/composables/useAnalytics'
import { getFundDetailPath, normalizeFundSlug } from '~/lib/funds-detail'
import { comparatasasFondos } from '~/lib/mappings/funds'
import { formatPlazoTierTnaRange } from '~/lib/account-plazo-tiers'
import type { EntityDetailSectionKey } from '~/lib/entities-products'
import { ENTITY_ACCOUNT_QUERY, getEntityDetailPath } from '~/lib/entity-links'

const { trackProviderClick } = useAnalytics()

const props = defineProps<{
  items: any[]
  keyProp?: string
  mode?: 'simple' | 'detailed'
  showSimulation?: boolean
  /**
   * Entity detail section opened when clicking a row (`/entidades/:slug?seccion=`).
   * Rows whose provider has no entity keep their external link.
   */
  entitySection?: EntityDetailSectionKey
  /** Días actuales del simulador (p. ej. PF UVA fuera de rango). */
  simulatorDays?: number
  showFundDetailLink?: boolean
}>()

const { days: simulatorDaysState } = useInvestmentSimulator()

const resolvedSimulatorDays = computed(() => props.simulatorDays ?? simulatorDaysState.value)

/** Solo fondos curados tienen detalle prerenderizado; evita fetch del catálogo completo en generate. */
const availableFundDetailPathSet = computed(() => {
  if (!props.showFundDetailLink) return new Set<string>()
  return new Set(comparatasasFondos.map((slug) => `/fondos/${slug}`))
})

function isUvaSimulationOutOfRange(item: any): boolean {
  return !!(props.showSimulation && item.simulationDisabled)
}

function formatPlazoRange(item: any): string {
  if (item.plazoTiers?.length) {
    const min = Math.min(...item.plazoTiers.map((t: { plazoMinDias: number }) => t.plazoMinDias))
    const max = Math.max(...item.plazoTiers.map((t: { plazoMaxDias: number }) => t.plazoMaxDias))
    return `${min}–${max} días`
  }
  if (item.plazoMaxDias == null) return `desde ${item.plazoMinDias} días`
  return `${item.plazoMinDias}–${item.plazoMaxDias} días`
}

function formatTnaValue(tna: number): string {
  return props.mode === 'simple' ? tna.toFixed(2) : (tna * 100).toFixed(2)
}

function getItemTnaHeadline(item: any): string {
  if (item.plazoTiers?.length && !(props.showSimulation && item.simulation)) {
    return formatPlazoTierTnaRange(item.plazoTiers)
  }
  return `${formatTnaValue(item.tna)}%`
}

/** FCI: TNA anualizada por ventana (ARS ~7D; USD bajo ~30D; USD mod/alto ~90D). */
function isFciEstimatedTnaItem(item: any): boolean {
  if (item?.valorCuotaparte != null) return true
  const type = item?.type
  return (
    type === 'mercadoDinero' ||
    type === 'rentaFija' ||
    type === 'rentaMixta' ||
    type === 'rentaVariable' ||
    type === 'retornoTotal' ||
    type === 'mercadoDineroUsd' ||
    type === 'rentaFijaUsd' ||
    type === 'rentaFijaUsdHighRisk'
  )
}

function defaultFciEstimatePeriod(item: any): '90D' | '30D' | '7D' {
  const type = item?.type
  if (type === 'rentaFijaUsd' || type === 'rentaFijaUsdHighRisk') return '90D'
  if (type === 'mercadoDineroUsd') return '30D'
  return '7D'
}

function getItemTnaSubline(item: any): string | null {
  if (item.plazoTiers?.length && !(props.showSimulation && item.simulation)) {
    return 'TNA según plazo'
  }
  if (isFciEstimatedTnaItem(item)) {
    const period = item.tnaEstimatePeriod ?? defaultFciEstimatePeriod(item)
    return `TNA est. ${period}`
  }
  return null
}

/** Última fecha CNV/VCP entre ítems FCI de la lista (si hay). */
const listUpdatedAt = computed(() => {
  const fechas = props.items
    .filter((item) => isFciEstimatedTnaItem(item) && typeof item?.fecha === 'string' && item.fecha)
    .map((item) => item.fecha as string)
  if (!fechas.length) return null
  return [...fechas].sort().at(-1) ?? null
})

function getFundDetailUrl(item: any): string | null {
  if (!props.showFundDetailLink) return null
  if (!item?.fondo || typeof item.fondo !== 'string') return null

  const detailPath = getFundDetailPath(item.fondo)
  if (availableFundDetailPathSet.value.has(detailPath)) return detailPath

  // Fallback: si el slug del ítem está en el mapping curado
  const slug = normalizeFundSlug(item.fondo)
  return comparatasasFondos.includes(slug) ? `/fondos/${slug}` : null
}

const historySlugs = new Set<string>(ACCOUNT_HISTORY_PROVIDER_SLUGS)

/** Account history slug (cuentas section charts), from the upstream or display name. */
function getHistorySlug(item: any): string | undefined {
  const apiName = item.entidad || getProviderApiName(item.fondo || item.institution || '')
  if (!apiName) return undefined
  const slug = getProviderSlug(apiName)
  return historySlugs.has(slug) ? slug : undefined
}

function getEntityUrl(item: any): string | null {
  // Rows can override the list section (e.g. USD wallet yields → criptomonedas).
  const section: EntityDetailSectionKey | undefined = item.entitySection ?? props.entitySection
  if (!section) return null
  const extraQuery = section === 'cuentas' ? { [ENTITY_ACCOUNT_QUERY]: getHistorySlug(item) } : {}
  return (
    getEntityDetailPath([item.entidad, item.fondo, item.institution], section, extraQuery) ?? null
  )
}

/** Internal page for the row: fund detail first, then the provider's entity page. */
function getInternalUrl(item: any): string | null {
  return getFundDetailUrl(item) || getEntityUrl(item)
}

function formatDate(dateString: string): string {
  if (!dateString) return ''

  const parts = dateString.split('-')
  if (parts.length === 3) {
    const year = parts[0]
    const month = parts[1]
    const day = parts[2]
    return `${day}/${month}/${year}`
  }

  const date = new Date(dateString)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${day}/${month}/${year}`
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

function handleProviderClick(item: any) {
  if (item.url) {
    const providerName = item.fondo || item.institution || 'unknown'
    // Explicit tracking category first; otherwise the canonical category of the
    // display `typeLabel`, with the label itself as detail.
    const analytics = item.analyticsCategory
      ? { category: item.analyticsCategory, detail: item.analyticsDetail }
      : analyticsForTypeLabel(item.typeLabel)
    trackProviderClick({
      providerName,
      providerUrl: item.url,
      section: 'funds-list',
      contentType: analytics.category,
      contentDetail: analytics.detail,
    })
  }
}
</script>

<template>
  <div class="flex flex-col gap-3">
    <p v-if="listUpdatedAt" class="text-xs text-muted">
      Actualizado el {{ formatDate(listUpdatedAt) }}
    </p>
    <template
      v-for="(item, index) in items"
      :key="keyProp ? `${item[keyProp]}-${index}` : `item-${index}`"
    >
      <NuxtLink
        v-if="getInternalUrl(item)"
        :to="getInternalUrl(item)!"
        class="relative block"
        :class="item.condicionesEspeciales ? 'mt-2' : undefined"
      >
        <UBadge
          v-if="item.condicionesEspeciales"
          color="warning"
          variant="outline"
          size="sm"
          icon="i-lucide-badge-info"
          class="absolute -top-2.5 left-3 z-10 pointer-events-none !bg-warning-50 dark:!bg-warning-950 !text-warning-950 dark:!text-warning-100 !ring-warning-500"
        >
          {{ item.condicionesEspecialesLabel || 'Condiciones especiales' }}
        </UBadge>
        <UCard
          :ui="{ body: '!py-3', root: 'hover:ring-indigo-500 dark:hover:ring-indigo-400' }"
          :class="isUvaSimulationOutOfRange(item) ? 'opacity-50 saturate-50' : ''"
        >
          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-3">
                <div>
                  <UAvatar
                    v-if="item.logo"
                    :src="item.logo"
                    :alt="item.fondo || item.institution"
                    referrerpolicy="no-referrer"
                    :ui="{
                      image: 'object-contain',
                    }"
                  />
                </div>

                <div class="flex flex-col gap-1 flex-1">
                  <div class="font-medium flex items-center gap-1.5 flex-wrap">
                    {{ item.fondo || item.institution }}
                    <ProviderMcpBadge :names="[item.entidad, item.fondo, item.institution]" />
                  </div>
                  <span v-if="item.displayName" class="text-sm">
                    {{ item.displayName }}
                  </span>

                  <div
                    v-if="item.condicionesCorto && item.condicionesCorto !== 'null'"
                    class="text-sm text-neutral max-w-sm"
                  >
                    {{ item.condicionesCorto }}
                  </div>

                  <div class="flex items-center gap-1 flex-wrap">
                    <slot name="badges-start" :item="item" />
                    <UBadge
                      v-if="item.typeLabel"
                      color="info"
                      variant="outline"
                      class="text-info-900 dark:text-info-100 bg-info-50 dark:bg-info-950/40"
                    >
                      {{ item.typeLabel }}
                    </UBadge>
                    <UBadge
                      v-if="item.tope"
                      color="error"
                      variant="outline"
                      class="text-error-900 dark:text-error-100 bg-error-50 dark:bg-error-950/40"
                    >
                      Límite:
                      {{
                        new Intl.NumberFormat('es-AR', {
                          style: 'currency',
                          currency: 'ARS',
                          notation: 'compact',
                        }).format(item.tope)
                      }}
                    </UBadge>
                    <UBadge
                      v-if="item.tope === null"
                      color="neutral"
                      variant="outline"
                      class="text-neutral-800 dark:text-neutral-100 bg-neutral-50 dark:bg-neutral-950/30"
                    >
                      Sin Límites
                    </UBadge>
                    <UBadge
                      v-if="item.patrimonio"
                      color="neutral"
                      variant="outline"
                      class="text-neutral-800 dark:text-neutral-100 bg-neutral-50 dark:bg-neutral-950/30"
                    >
                      Patrimonio:
                      {{
                        new Intl.NumberFormat('es-AR', { notation: 'compact' }).format(
                          item.patrimonio,
                        )
                      }}
                    </UBadge>
                    <slot name="badges-end" :item="item" />
                  </div>
                </div>
              </div>

              <div class="text-right space-y-1 max-w-[13rem] ml-auto">
                <div v-if="isUvaSimulationOutOfRange(item)" class="space-y-1">
                  <UBadge color="neutral" variant="subtle" class="tabular-nums">
                    Fuera de rango
                  </UBadge>
                  <p class="text-xs text-neutral-500 dark:text-neutral-400 leading-snug">
                    <template v-if="simulatorDays != null">
                      Con {{ resolvedSimulatorDays }} días en el simulador esta fila no aplica
                      (plazo {{ formatPlazoRange(item) }}).
                    </template>
                    <template v-else> Plazo de esta tasa: {{ formatPlazoRange(item) }}. </template>
                  </p>
                  <div class="text-sm font-medium text-neutral-500 dark:text-neutral-400">
                    {{ getItemTnaHeadline(item) }}
                  </div>
                </div>
                <div v-else-if="showSimulation && item.simulation" class="space-y-1">
                  <div class="text-primary-600 dark:text-primary-400 font-semibold text-lg">
                    {{ formatCurrency(item.simulation.earned) }}
                  </div>
                  <div class="text-xs text-neutral">
                    Ganancia en {{ item.simulation.days }} días
                    <span v-if="item.simulation.isPlazoFijo" class="text-neutral-500"
                      >(plazo fijo)</span
                    >
                  </div>
                  <div
                    v-if="item.simulation.exceedsLimit"
                    class="text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1"
                  >
                    <UIcon name="i-lucide-alert-triangle" class="size-3" />
                    <span>Tope: {{ formatCurrency(item.simulation.limit) }}</span>
                  </div>
                  <div
                    v-if="item.simulation.isFiwind"
                    class="text-xs text-blue-600 dark:text-blue-400 flex items-start gap-1"
                  >
                    <UIcon name="i-lucide-info" class="size-3 mt-0.5 shrink-0" />
                    <span>
                      Hasta {{ formatCurrency(item.simulation.limit) }}:
                      {{ (item.tna * 100).toFixed(2) }}% TNA. Excedente:
                      {{ (item.simulation.deltaPesosTna * 100).toFixed(2) }}% TNA (Delta Pesos -
                      Clase A).
                    </span>
                  </div>
                  <div class="text-xs text-neutral-500 dark:text-neutral-600">
                    TNA:
                    {{ mode === 'simple' ? item.tna.toFixed(2) : (item.tna * 100).toFixed(2) }}%
                  </div>
                </div>
                <div v-else>
                  <div class="text-primary-600 dark:text-primary-400 font-semibold">
                    {{ getItemTnaHeadline(item) }}
                  </div>
                  <div class="text-xs text-neutral">
                    <template v-if="getItemTnaSubline(item)">
                      {{ getItemTnaSubline(item) }}
                    </template>
                    <template v-else>
                      TNA
                      <template v-if="!isFciEstimatedTnaItem(item)">
                        <div v-if="item.fechaAnterior && item.fecha">
                          <span>Entre </span>

                          <span
                            >{{ formatDate(item.fechaAnterior) }} y
                            {{ formatDate(item.fecha) }}</span
                          >
                        </div>
                        <div v-else-if="item.fecha">
                          <span>TNA vigente desde el </span>
                          <span>{{ formatDate(item.fecha) }}</span>
                        </div>
                      </template>
                    </template>
                  </div>
                </div>
              </div>
            </div>

            <AccountPlazoTnaBar
              v-if="item.plazoTiers?.length"
              :tiers="item.plazoTiers"
              :selected-days="showSimulation ? resolvedSimulatorDays : undefined"
            />

            <slot name="details" :item="item" />
          </div>
        </UCard>
      </NuxtLink>
      <a
        v-else
        :href="item.url ? item.url : undefined"
        :target="item.url ? '_blank' : undefined"
        :rel="item.url ? 'noopener noreferrer' : undefined"
        class="relative block"
        :class="item.condicionesEspeciales ? 'mt-2' : undefined"
        v-on="trackedClickListeners(() => handleProviderClick(item))"
      >
        <UBadge
          v-if="item.condicionesEspeciales"
          color="warning"
          variant="outline"
          size="sm"
          icon="i-lucide-badge-info"
          class="absolute -top-2.5 left-3 z-10 shadow-sm pointer-events-none !bg-warning-50 dark:!bg-warning-950 !text-warning-950 dark:!text-warning-100 !ring-warning-500"
        >
          {{ item.condicionesEspecialesLabel || 'Condiciones especiales' }}
        </UBadge>
        <UCard
          :ui="{ body: '!py-3', root: 'hover:ring-indigo-500 dark:hover:ring-indigo-400' }"
          :class="isUvaSimulationOutOfRange(item) ? 'opacity-50 saturate-50' : ''"
        >
          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-3">
                <div>
                  <UAvatar
                    v-if="item.logo"
                    :src="item.logo"
                    :alt="item.fondo || item.institution"
                    referrerpolicy="no-referrer"
                    :ui="{
                      image: 'object-contain',
                    }"
                  />
                </div>

                <div class="flex flex-col gap-1 flex-1">
                  <div class="font-medium flex items-center gap-1.5 flex-wrap">
                    {{ item.fondo || item.institution }}
                    <ProviderMcpBadge :names="[item.entidad, item.fondo, item.institution]" />
                  </div>
                  <span v-if="item.displayName" class="text-sm">
                    {{ item.displayName }}
                  </span>

                  <div
                    v-if="item.condicionesCorto && item.condicionesCorto !== 'null'"
                    class="text-sm text-neutral max-w-sm"
                  >
                    {{ item.condicionesCorto }}
                  </div>

                  <div class="flex items-center gap-1 flex-wrap">
                    <slot name="badges-start" :item="item" />
                    <UBadge
                      v-if="item.typeLabel"
                      color="info"
                      variant="outline"
                      class="text-info-900 dark:text-info-100 bg-info-50 dark:bg-info-950/40"
                    >
                      {{ item.typeLabel }}
                    </UBadge>
                    <UBadge
                      v-if="item.tope"
                      color="error"
                      variant="outline"
                      class="text-error-900 dark:text-error-100 bg-error-50 dark:bg-error-950/40"
                    >
                      Límite:
                      {{
                        new Intl.NumberFormat('es-AR', {
                          style: 'currency',
                          currency: 'ARS',
                          notation: 'compact',
                        }).format(item.tope)
                      }}
                    </UBadge>
                    <UBadge
                      v-if="item.tope === null"
                      color="neutral"
                      variant="outline"
                      class="text-neutral-800 dark:text-neutral-100 bg-neutral-50 dark:bg-neutral-950/30"
                    >
                      Sin Límites
                    </UBadge>
                    <UBadge
                      v-if="item.patrimonio"
                      color="neutral"
                      variant="outline"
                      class="text-neutral-800 dark:text-neutral-100 bg-neutral-50 dark:bg-neutral-950/30"
                    >
                      Patrimonio:
                      {{
                        new Intl.NumberFormat('es-AR', { notation: 'compact' }).format(
                          item.patrimonio,
                        )
                      }}
                    </UBadge>
                    <slot name="badges-end" :item="item" />
                  </div>
                </div>
              </div>

              <div class="text-right space-y-1 max-w-[13rem] ml-auto">
                <div v-if="isUvaSimulationOutOfRange(item)" class="space-y-1">
                  <UBadge color="neutral" variant="subtle" class="tabular-nums">
                    Fuera de rango
                  </UBadge>
                  <p class="text-xs text-neutral-500 dark:text-neutral-400 leading-snug">
                    <template v-if="simulatorDays != null">
                      Con {{ resolvedSimulatorDays }} días en el simulador esta fila no aplica
                      (plazo {{ formatPlazoRange(item) }}).
                    </template>
                    <template v-else> Plazo de esta tasa: {{ formatPlazoRange(item) }}. </template>
                  </p>
                  <div class="text-sm font-medium text-neutral-500 dark:text-neutral-400">
                    {{ getItemTnaHeadline(item) }}
                  </div>
                </div>
                <div v-else-if="showSimulation && item.simulation" class="space-y-1">
                  <div class="text-primary-600 dark:text-primary-400 font-semibold text-lg">
                    {{ formatCurrency(item.simulation.earned) }}
                  </div>
                  <div class="text-xs text-neutral">
                    Ganancia en {{ item.simulation.days }} días
                    <span v-if="item.simulation.isPlazoFijo" class="text-neutral-500"
                      >(plazo fijo)</span
                    >
                  </div>
                  <div
                    v-if="item.simulation.exceedsLimit"
                    class="text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1"
                  >
                    <UIcon name="i-lucide-alert-triangle" class="size-3" />
                    <span>Tope: {{ formatCurrency(item.simulation.limit) }}</span>
                  </div>
                  <div
                    v-if="item.simulation.isFiwind"
                    class="text-xs text-blue-600 dark:text-blue-400 flex items-start gap-1"
                  >
                    <UIcon name="i-lucide-info" class="size-3 mt-0.5 shrink-0" />
                    <span>
                      Hasta {{ formatCurrency(item.simulation.limit) }}:
                      {{ (item.tna * 100).toFixed(2) }}% TNA. Excedente:
                      {{ (item.simulation.deltaPesosTna * 100).toFixed(2) }}% TNA (Delta Pesos -
                      Clase A).
                    </span>
                  </div>
                  <div class="text-xs text-neutral-500 dark:text-neutral-600">
                    TNA:
                    {{ mode === 'simple' ? item.tna.toFixed(2) : (item.tna * 100).toFixed(2) }}%
                  </div>
                </div>
                <div v-else>
                  <div class="text-primary-600 dark:text-primary-400 font-semibold">
                    {{ getItemTnaHeadline(item) }}
                  </div>
                  <div class="text-xs text-neutral">
                    <template v-if="getItemTnaSubline(item)">
                      {{ getItemTnaSubline(item) }}
                    </template>
                    <template v-else>
                      TNA
                      <template v-if="!isFciEstimatedTnaItem(item)">
                        <div v-if="item.fechaAnterior && item.fecha">
                          <span>Entre </span>

                          <span
                            >{{ formatDate(item.fechaAnterior) }} y
                            {{ formatDate(item.fecha) }}</span
                          >
                        </div>
                        <div v-else-if="item.fecha">
                          <span>TNA vigente desde el </span>
                          <span>{{ formatDate(item.fecha) }}</span>
                        </div>
                      </template>
                    </template>
                  </div>
                </div>
              </div>
            </div>

            <AccountPlazoTnaBar
              v-if="item.plazoTiers?.length"
              :tiers="item.plazoTiers"
              :selected-days="showSimulation ? resolvedSimulatorDays : undefined"
            />

            <slot name="details" :item="item" />
          </div>
        </UCard>
      </a>
    </template>
  </div>
</template>
