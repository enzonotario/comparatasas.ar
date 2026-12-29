<script setup lang="ts">
import { guideRevealBindings } from '~/lib/guide/markers'

interface PresetAmount {
  value: number
  label: string
}

interface PresetDay {
  value: number
  label: string
}

const props = withDefaults(
  defineProps<{
    fixedDays?: number
    /** Días iniciales si no hay `fixedDays` (se aplica al montar el componente). */
    defaultDays?: number
    /** Monto inicial por defecto (p. ej. 1M en LECAPs). */
    defaultAmount?: number
    presetAmounts?: PresetAmount[]
    presetDays?: PresetDay[]
    /** Mínimo de días editables (p. ej. 90 para PF UVA pago periódico). */
    daysMin?: number
    /** Máximo de días editables (p. ej. 1095). */
    daysMax?: number
    /** Modo informativo del recuadro ámbar (plazo fijo tradicional vs PF UVA). */
    interestInfoMode?: 'default' | 'uvaPagoPeriodico'
    daysFieldDescription?: string
    /** `data-guide` value for the page guide, which shows the desktop panel. */
    guideTarget?: string
  }>(),
  {
    presetAmounts: () => [
      { value: 100000, label: '$100k' },
      { value: 500000, label: '$500k' },
      { value: 1000000, label: '$1M' },
    ],
    presetDays: () => [
      { value: 1, label: '1d' },
      { value: 7, label: '7d' },
      { value: 14, label: '14d' },
      { value: 30, label: '30d' },
    ],
    interestInfoMode: 'default',
  },
)

const { amount, days, isOpen, isSimulating } = useInvestmentSimulator()

function clampDaysToBounds() {
  if (props.fixedDays !== undefined) return
  let d = days.value
  if (props.daysMin !== undefined && d < props.daysMin) d = props.daysMin
  if (props.daysMax !== undefined && d > props.daysMax) d = props.daysMax
  days.value = d
}

// Si hay días fijos, establecerlos y mantenerlos; si no, aplicar default opcional por página
if (props.fixedDays !== undefined) {
  days.value = props.fixedDays
} else if (props.defaultDays !== undefined) {
  days.value = props.defaultDays
}
clampDaysToBounds()

// Si hay monto inicial por defecto, aplicar al montar (y cuando cambie)
if (props.defaultAmount !== undefined) {
  amount.value = props.defaultAmount
}

// Observar cambios en fixedDays
watch(
  () => props.fixedDays,
  (newFixedDays) => {
    if (newFixedDays !== undefined) {
      days.value = newFixedDays
    } else {
      clampDaysToBounds()
    }
  },
)

watch(
  () => [props.daysMin, props.daysMax] as const,
  () => {
    clampDaysToBounds()
  },
)

watch(
  () => props.defaultAmount,
  (newDefaultAmount) => {
    if (newDefaultAmount !== undefined) {
      amount.value = newDefaultAmount
    }
  },
)

const resolvedDaysMin = computed(() => props.daysMin ?? 1)
const resolvedDaysMax = computed(() => props.daysMax)
const amountMin = 1
const amountStep = 1

const isDesktop = useClientMediaQuery('(min-width: 1024px)')

const openSimulator = () => {
  isOpen.value = true
  isSimulating.value = true
}

const minimizeSimulator = () => {
  isOpen.value = false
}

const closeSimulator = () => {
  isOpen.value = false
  isSimulating.value = false
}

// The page guide previews the desktop panel without starting a simulation.
let openedByGuide = false

function onGuideReveal() {
  if (!isDesktop.value || isOpen.value) return
  openedByGuide = true
  isOpen.value = true
}

function onGuidePanelInteract() {
  // Once the user engages with the previewed panel, behave like a normal opening.
  if (!openedByGuide) return
  openedByGuide = false
  isSimulating.value = true
}

watch([amount, days], onGuidePanelInteract)

function onGuidePanelClick(event: MouseEvent) {
  // Preset and stepper buttons count as input even when the value stays put.
  if ((event.target as Element).closest('button')) onGuidePanelInteract()
}

function onGuideConceal() {
  if (openedByGuide && !isSimulating.value) isOpen.value = false
  openedByGuide = false
}

const guideBindings = computed(() =>
  guideRevealBindings(props.guideTarget, { reveal: onGuideReveal, conceal: onGuideConceal }),
)
</script>

<template>
  <!-- Todo su contenido es fixed/drawer: `contents` evita que el wrapper vacío reciba el margen de un space-y del padre. -->
  <div class="contents" v-bind="guideBindings.scope" v-on="guideBindings.scopeEvents">
    <ClientOnly>
      <!-- Botón flotante para abrir/reabrir en desktop -->
      <div
        v-if="isDesktop && !isOpen"
        class="fixed bottom-4 left-4 z-50"
        :data-guide="guideTarget"
        v-bind="guideBindings.reveal"
      >
        <UButton
          v-if="!isSimulating"
          color="primary"
          size="lg"
          label="Abrir Simulador"
          icon="i-lucide-calculator"
          @click="openSimulator"
        />
        <div v-else class="flex gap-2">
          <UButton
            color="primary"
            size="lg"
            label="Ver Simulador"
            icon="i-lucide-calculator"
            @click="isOpen = true"
          />
          <UButton
            color="error"
            variant="soft"
            size="lg"
            label="Cerrar Simulación"
            icon="i-lucide-x"
            @click="closeSimulator"
          />
        </div>
      </div>

      <!-- Panel flotante en desktop -->
      <div
        v-if="isDesktop && isOpen"
        class="fixed bottom-4 left-4 w-80 z-50"
        :data-guide="guideTarget"
      >
        <UCard>
          <template #header>
            <div class="flex items-center justify-between">
              <div>
                <h3 class="font-semibold text-lg">Simulador de Inversión</h3>
              </div>
              <UButton
                icon="i-lucide-minus"
                color="neutral"
                variant="ghost"
                size="sm"
                @click="minimizeSimulator"
              />
            </div>
          </template>

          <div class="space-y-4" @input="onGuidePanelInteract" @click="onGuidePanelClick">
            <UFormField label="Monto inicial" name="amount">
              <UInputNumber v-model="amount" :min="amountMin" :step="amountStep" />
              <template #hint>
                <div class="flex gap-1 mt-1.5">
                  <UButton
                    v-for="preset in presetAmounts"
                    :key="preset.value"
                    size="xs"
                    color="neutral"
                    variant="outline"
                    :label="preset.label"
                    @click="amount = preset.value"
                  />
                </div>
              </template>
            </UFormField>

            <UFormField label="Días" name="days">
              <UInputNumber
                v-model="days"
                :min="resolvedDaysMin"
                :max="resolvedDaysMax"
                :disabled="fixedDays !== undefined"
              />
              <template v-if="!fixedDays" #hint>
                <p v-if="daysFieldDescription" class="text-xs text-gray-500 dark:text-gray-400">
                  {{ daysFieldDescription }}
                </p>
                <div class="flex flex-wrap gap-1 mt-1.5">
                  <UButton
                    v-for="preset in presetDays"
                    :key="preset.value"
                    size="xs"
                    color="neutral"
                    variant="outline"
                    :label="preset.label"
                    @click="days = preset.value"
                  />
                </div>
              </template>
            </UFormField>

            <div class="pt-2 border-t border-gray-200 dark:border-gray-800 space-y-2">
              <div class="flex items-start gap-2 text-xs text-gray-500 dark:text-gray-400">
                <UIcon name="i-lucide-refresh-cw" class="size-4 mt-0.5 flex-shrink-0" />
                <p>Los resultados se actualizan automáticamente en la lista</p>
              </div>
              <div class="flex items-start gap-2 text-xs text-amber-600 dark:text-amber-400">
                <UIcon name="i-lucide-info" class="size-4 mt-0.5 flex-shrink-0" />
                <div class="space-y-1">
                  <template v-if="interestInfoMode === 'uvaPagoPeriodico' && !fixedDays">
                    <p>
                      Interés compuesto sobre la TNA adicional (no incluye el ajuste por índice
                      UVA).
                    </p>
                  </template>
                  <template v-else>
                    <p v-if="!fixedDays">
                      Calcula con interés compuesto. Algunos proveedores tienen límites máximos.
                    </p>
                    <p v-if="fixedDays">Plazos fijos: {{ fixedDays }} días con interés simple.</p>
                  </template>
                </div>
              </div>
            </div>
          </div>
        </UCard>
      </div>

      <!-- Botón para abrir en mobile -->
      <div v-if="!isDesktop" class="fixed bottom-4 inset-x-0 w-full z-50 flex justify-center">
        <UButton
          v-if="!isOpen && !isSimulating"
          :data-guide="guideTarget"
          label="Abrir Simulador"
          icon="i-lucide-calculator"
          @click="openSimulator"
        />
        <div v-else-if="!isOpen && isSimulating" class="flex gap-2" :data-guide="guideTarget">
          <UButton label="Ver Simulador" icon="i-lucide-calculator" @click="isOpen = true" />
          <UButton
            color="error"
            variant="soft"
            label="Cerrar"
            icon="i-lucide-x"
            @click="closeSimulator"
          />
        </div>
      </div>

      <!-- Drawer en mobile -->
      <UDrawer v-if="!isDesktop" v-model:open="isOpen" title="Simulador de Inversión">
        <template #body>
          <div class="space-y-4" :data-guide="guideTarget">
            <UFormField label="Monto inicial" name="amount">
              <UInputNumber v-model="amount" :min="amountMin" :step="amountStep" />
              <template #hint>
                <div class="flex gap-1 mt-1.5">
                  <UButton
                    v-for="preset in presetAmounts"
                    :key="preset.value"
                    size="xs"
                    color="neutral"
                    variant="outline"
                    :label="preset.label"
                    @click="amount = preset.value"
                  />
                </div>
              </template>
            </UFormField>

            <UFormField label="Días" name="days">
              <UInputNumber
                v-model="days"
                :min="resolvedDaysMin"
                :max="resolvedDaysMax"
                :disabled="fixedDays !== undefined"
              />
              <template v-if="!fixedDays" #hint>
                <p v-if="daysFieldDescription" class="text-xs text-gray-500 dark:text-gray-400">
                  {{ daysFieldDescription }}
                </p>
                <div class="flex flex-wrap gap-1 mt-1.5">
                  <UButton
                    v-for="preset in presetDays"
                    :key="preset.value"
                    size="xs"
                    color="neutral"
                    variant="outline"
                    :label="preset.label"
                    @click="days = preset.value"
                  />
                </div>
              </template>
            </UFormField>

            <div class="pt-2 border-t border-gray-200 dark:border-gray-800 space-y-2">
              <div class="flex items-start gap-2 text-xs text-gray-500 dark:text-gray-400">
                <UIcon name="i-lucide-refresh-cw" class="size-4 mt-0.5 flex-shrink-0" />
                <p>Los resultados se actualizan automáticamente en la lista</p>
              </div>
              <div class="flex items-start gap-2 text-xs text-amber-600 dark:text-amber-400">
                <UIcon name="i-lucide-info" class="size-4 mt-0.5 flex-shrink-0" />
                <div class="space-y-1">
                  <template v-if="interestInfoMode === 'uvaPagoPeriodico' && !fixedDays">
                    <p>
                      Interés compuesto sobre la TNA adicional (no incluye el ajuste por índice
                      UVA).
                    </p>
                  </template>
                  <template v-else>
                    <p v-if="!fixedDays">
                      Calcula con interés compuesto. Algunos proveedores tienen límites máximos.
                    </p>
                    <p v-if="fixedDays">Plazos fijos: {{ fixedDays }} días con interés simple.</p>
                  </template>
                </div>
              </div>
            </div>
          </div>
        </template>

        <template #footer>
          <UButton block color="neutral" label="Ver Resultados" @click="minimizeSimulator" />
        </template>
      </UDrawer>
    </ClientOnly>
  </div>
</template>
