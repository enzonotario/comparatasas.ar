<script setup lang="ts">
import { maxRateNote } from '~/lib/guide/notes'
import {
  groupFundsByVariableRisk,
  VARIABLE_FUND_RISK_LABELS,
  VARIABLE_FUND_RISK_ORDER,
} from '~/lib/variable-fund-risk'
import { ogUpdatedAtDate, top3Accounts } from '~/utils/og-data'

definePageMeta({
  pageTitle: 'Cuentas Remuneradas y Billeteras Digitales',
  pageDescription:
    'Compará los rendimientos actualizados de las principales billeteras digitales y cuentas remuneradas de Argentina.',
})

const { data: ogItems } = await useAsyncData('og-accounts', () =>
  $fetch<Array<{ fondo: string; tna: number }>>(
    'https://api.argentinadatos.com/v1/finanzas/fci/otros/ultimo',
  ).then((r) => top3Accounts(r)),
)

defineOgImage('ComparaTasas.takumi', {
  title: 'Top Cuentas y Billeteras',
  items: ogItems.value ?? [],
  updatedAt: ogUpdatedAtDate(),
})

useSeoMeta({
  title: 'Cuentas Remuneradas y Billeteras Digitales',
  description:
    'Compará las mejores tasas de cuentas remuneradas y billeteras digitales de Argentina. Encontrá la mejor inversión para vos con rendimientos actualizados.',
  ogTitle: 'Cuentas Remuneradas y Billeteras Digitales - Compara Tasas',
  ogDescription:
    'Compará las mejores tasas de cuentas remuneradas y billeteras digitales de Argentina. Encontrá la mejor inversión para vos con rendimientos actualizados.',
  twitterTitle: 'Cuentas Remuneradas y Billeteras Digitales - Compara Tasas',
  twitterDescription:
    'Compará las mejores tasas de cuentas remuneradas y billeteras digitales de Argentina. Encontrá la mejor inversión para vos con rendimientos actualizados.',
})

useHead({
  link: [
    { rel: 'canonical', href: 'https://comparatasas.ar' },
    { rel: 'alternate', hreflang: 'es-AR', href: 'https://comparatasas.ar' },
    { rel: 'alternate', hreflang: 'x-default', href: 'https://comparatasas.ar' },
  ],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: 'Cuentas Remuneradas y Billeteras - Compara Tasas',
        description:
          'Comparativa de las mejores tasas de cuentas remuneradas y billeteras digitales en Argentina.',
        publisher: {
          '@type': 'Organization',
          name: 'Compara Tasas',
          url: 'https://comparatasas.ar',
        },
      }),
    },
  ],
})

const { allFundsCache, data, loading, error } = useFunds()
const { allAccounts, loading: loadingAccounts } = useAccounts()
const { criptopesos, loading: loadingCriptopesos, error: errorCriptopesos } = useCriptopesos()

const { calculateResults, isSimulating, days } = useInvestmentSimulator()

const resolvedFundsAccounts = computed(() => {
  const accountsFunds = allFundsCache.value.filter((i) => i?.meta?.showInAccounts)
  const mercadoDineroFunds = data.value.mercadoDinero.filter((i) => i?.meta?.showInFunds)
  const combined = [...accountsFunds, ...mercadoDineroFunds]

  const seen = new Set<string>()
  const unique = combined.filter((item) => {
    const key = `${item.fondo}-${item.institution}-${item.displayName}`
    if (seen.has(key)) {
      return false
    }
    seen.add(key)
    return true
  })

  return unique.sort((a, b) => b.tna - a.tna)
})

const accountsWithSimulation = calculateResults(allAccounts, allFundsCache)
const maxAccountTnaGuideNote = computed(() =>
  maxRateNote(
    allAccounts.value.map((account) => account.tna * 100),
    'La TNA más alta que hay hoy en esta lista es',
  ),
)
const criptopesosWithSimulation = calculateResults(criptopesos)
const criptopesosTop3 = computed(() => criptopesosWithSimulation.value.slice(0, 3))

const fundsByRisk = computed(() => {
  const byLevel = groupFundsByVariableRisk(resolvedFundsAccounts.value)
  const grouped: Record<string, typeof resolvedFundsAccounts.value> = {}

  for (const level of VARIABLE_FUND_RISK_ORDER) {
    const funds = [...byLevel[level]].sort((a, b) => b.tna - a.tna)
    if (funds.length > 0) {
      grouped[VARIABLE_FUND_RISK_LABELS[level]] = funds
    }
  }

  return grouped
})

const fundsByRiskWithSimulation = computed(() => {
  const result: Record<string, any> = {}

  Object.entries(fundsByRisk.value).forEach(([key, funds]) => {
    const fundsRef = computed(() => funds)
    const calculatedFunds = calculateResults(fundsRef, allFundsCache)
    result[key] = calculatedFunds.value
  })

  return result
})
</script>

<template>
  <div class="space-y-6">
    <InvestmentSimulator />

    <CuentasBilleterasNavTabs />

    <div class="space-y-6">
      <div class="space-y-6">
        <div>
          <div class="mb-2">
            <div class="group relative">
              <NuxtLink
                to="#rendimiento-garantizado"
                class="-ml-4.5 flex items-center gap-2 no-underline"
              >
                <span
                  class="opacity-0 group-hover:opacity-100 transition-opacity text-neutral-400 hover:text-primary-600 dark:hover:text-primary-400"
                >
                  #
                </span>
                <h2 id="rendimiento-garantizado" class="text-lg font-medium scroll-mt-22">
                  Rendimiento garantizado
                </h2>
              </NuxtLink>
            </div>
            <p class="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
              Cuentas remuneradas y billeteras con tasa fija; las que requieren requisitos llevan el
              indicador de condiciones especiales
            </p>
          </div>

          <UAlert v-if="error" color="red" variant="soft" title="Error cargando datos" />

          <FundsLoading v-if="loadingAccounts && !allAccounts.length" />

          <FundsList
            v-else
            :items="accountsWithSimulation"
            key-prop="fondo"
            mode="detailed"
            :show-simulation="isSimulating"
            :simulator-days="days"
            entity-section="cuentas"
            data-guide="accounts-list"
            :data-guide-note="maxAccountTnaGuideNote ? 'max-tna-accounts' : undefined"
            :data-guide-value="maxAccountTnaGuideNote"
          />
        </div>

        <div data-guide="criptopesos">
          <div class="mb-2">
            <div class="group relative">
              <NuxtLink to="#criptopesos" class="-ml-4.5 flex items-center gap-2 no-underline">
                <span
                  class="opacity-0 group-hover:opacity-100 transition-opacity text-neutral-400 hover:text-primary-600 dark:hover:text-primary-400"
                >
                  #
                </span>
                <h2 id="criptopesos" class="text-lg font-medium scroll-mt-22">Criptopesos</h2>
              </NuxtLink>
            </div>
            <p class="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
              Stablecoins con paridad 1:1 con el peso argentino
            </p>
          </div>

          <UAlert
            v-if="errorCriptopesos"
            color="red"
            variant="soft"
            title="Error cargando criptopesos"
          />

          <FundsLoading v-if="loadingCriptopesos && !criptopesos.length" />

          <div v-else class="space-y-3">
            <FundsList
              :items="criptopesosTop3"
              key-prop="fondo"
              mode="detailed"
              :show-simulation="isSimulating"
              entity-section="criptopesos"
            />

            <LinkCard
              v-if="criptopesosWithSimulation.length > 3"
              title="Ver todas las tasas de criptopesos"
              description="Compará rendimientos de stablecoins 1:1 con el peso argentino (ARGt, wARS y más)"
              to="/criptopesos"
              icon="i-lucide-coins"
              link-text="Ir a Criptopesos"
            />
          </div>
        </div>

        <div data-guide="variable-funds">
          <div class="mb-2">
            <div class="group relative">
              <NuxtLink
                to="#rendimiento-variable"
                class="-ml-4.5 flex items-center gap-2 no-underline"
              >
                <span
                  class="opacity-0 group-hover:opacity-100 transition-opacity text-neutral-400 hover:text-primary-600 dark:hover:text-primary-400"
                >
                  #
                </span>
                <h2 id="rendimiento-variable" class="text-lg font-medium scroll-mt-22">
                  Rendimiento variable
                </h2>
              </NuxtLink>
            </div>
            <p class="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
              Fondos comunes de inversión con rendimiento que puede variar según el mercado
            </p>
          </div>

          <UAlert v-if="error" color="red" variant="soft" title="Error cargando fondos" />

          <div class="space-y-6">
            <div v-for="(funds, riskKey) in fundsByRiskWithSimulation" :key="riskKey">
              <div v-if="funds.length > 0" class="space-y-3">
                <h3 class="text-base font-medium text-neutral-700 dark:text-neutral-300">
                  {{ riskKey }}
                </h3>
                <FundsList
                  :items="funds"
                  key-prop="fondo"
                  mode="detailed"
                  :show-simulation="isSimulating"
                  show-fund-detail-link
                  entity-section="fondos"
                />
              </div>
            </div>

            <LinkCard
              title="Análisis completo de FCI"
              description="Consultá y compará todos los fondos disponibles con datos detallados de rendimiento, patrimonio y características"
              to="/fondos"
              icon="i-lucide-bar-chart-3"
              link-text="Explorar todos los FCI"
            />

            <ComisionesBrokersCta producto="fci" moneda="ARS" />

            <LinkCard
              title="Análisis visual de cuentas y billeteras"
              description="Visualizaciones interactivas para comparar tasas, topes y características de las cuentas remuneradas y billeteras digitales"
              to="/cuentas-billeteras/graficos"
              icon="i-lucide-line-chart"
              link-text="Ver gráficos y análisis"
            />

            <FundsLoading v-if="loading || loadingAccounts" />
          </div>
        </div>
      </div>

      <section
        class="mt-16 pt-12 border-t border-neutral-200 dark:border-neutral-800 space-y-6 text-neutral-700 dark:text-neutral-300"
      >
        <div class="flex flex-col gap-6 max-w-4xl mx-auto">
          <div class="space-y-4 text-sm leading-relaxed">
            <h3 class="text-2xl font-bold text-neutral-900 dark:text-white">
              ¿Qué son las Cuentas Remuneradas y Billeteras Digitales?
            </h3>
            <p>
              Las <strong>cuentas remuneradas</strong> son cuentas bancarias o de billeteras
              virtuales que te ofrecen un rendimiento (interés) por el dinero que mantenés
              depositado. A diferencia de un plazo fijo, el dinero suele estar disponible en todo
              momento, lo que se conoce como <strong>liquidez inmediata</strong>.
            </p>
            <p>
              En Argentina, las billeteras digitales han ganado una enorme popularidad como una
              forma de proteger el poder adquisitivo de los ahorros diarios frente a la inflación.
              Muchas de ellas invierten tu dinero en
              <strong>Fondos Comunes de Inversión (FCI)</strong> de mercado de dinero, generando
              rendimientos diarios que se acreditan en tu cuenta.
            </p>
          </div>
        </div>
        <p data-guide="disclaimer" class="text-sm text-neutral-600 dark:text-neutral-400 italic">
          Nota: Los rendimientos pasados no garantizan rendimientos futuros. Siempre verificá las
          condiciones en la aplicación oficial antes de tomar una decisión de inversión.
        </p>

        <UCard class="bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800">
          <template #header>
            <div class="flex items-center gap-2">
              <UIcon name="i-lucide-info" class="size-5 text-blue-600 dark:text-blue-400" />
              <h3 class="text-base font-semibold text-blue-900 dark:text-blue-100">
                ¿Por qué pueden diferir los rendimientos a los mostrados en cada App?
              </h3>
            </div>
          </template>

          <div class="space-y-3 text-sm text-blue-800 dark:text-blue-200">
            <p>
              En esta página no usamos un solo criterio para todas las filas. Las
              <strong>cuentas remuneradas y billeteras con tasa garantizada</strong> muestran la TNA
              (y TEA cuando está disponible) que cada plataforma publica oficialmente. Los productos
              con <strong>rendimiento variable informado por la entidad</strong> también vienen con
              esos valores tal como los reporta la fuente. Los
              <strong>fondos comunes vinculados a billeteras</strong> se calculan a partir del
              rendimiento del último mes según los datos de la CAFCI.
            </p>
            <p>
              Por eso el número que ves en Mercado Pago, Personal Pay u otra app puede no coincidir
              con el nuestro:
            </p>
            <ul class="list-disc list-inside space-y-1 ml-2">
              <li>La app suele mostrar una TNA estimada, proyectada o redondeada de otra forma</li>
              <li>Períodos de referencia distintos (7 días, 30 días, último mes, etc.)</li>
              <li>Topes, condiciones o plazos (ej. Frascos según los días que elijas)</li>
              <li>Fecha de actualización distinta entre la app y nuestra fuente</li>
            </ul>
            <p class="text-xs text-blue-700 dark:text-blue-300 italic">
              Siempre verificá los rendimientos actuales directamente con cada plataforma antes de
              invertir.
              <NuxtLink to="/metodologia" class="underline font-medium not-italic">
                Ver cómo calculamos las tasas
              </NuxtLink>
              .
            </p>
          </div>
        </UCard>
      </section>
    </div>
  </div>
</template>
