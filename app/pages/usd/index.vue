<script setup lang="ts">
import { isCrypto } from '~/lib/crypto-utils'
import { normalizeTope } from '~/lib/finance/tope'
import {
  getInstitutionLogo,
  getInstitutionShortName,
  getInstitutionUrl,
} from '~/lib/mappings/institutions'
import {
  mapRetiroUsdBancarioFlags,
  USD_SIN_RETIRO_BANCARIO_ALERT,
} from '~/lib/usd-retiro-bancario'
import { formatTna, ogUpdatedAtDate } from '~/utils/og-data'

definePageMeta({
  pageTitle: 'Inversiones en USD',
  pageDescription:
    'Comparativa de las mejores opciones para invertir tus dólares en Argentina. Cuentas remuneradas, billeteras y fondos en USD.',
})

const ACCOUNTS_BLACKLIST_OG = ['Banco Galicia']

const { data: ogItems } = await useAsyncData('og-usd', async () => {
  const [cuentasRes, allYields] = await Promise.all([
    $fetch<Array<{ entidad: string; tasa: number; tope: number }>>(
      'https://api.argentinadatos.com/v1/finanzas/cuentas-remuneradas-usd/',
    ),
    useCrypto().fetchAll(),
  ])
  const fromCuentas = (cuentasRes ?? []).map((c) => ({
    name: getInstitutionShortName(c.entidad),
    tna: c.tasa,
  }))
  const fromBilleteras = (allYields ?? [])
    .map((entity) => {
      const usdRendimientos = entity.rendimientos.filter(
        (r: { moneda: string; apy: number }) =>
          r.moneda.toUpperCase() === 'USD' && !isCrypto(r.moneda),
      )
      return usdRendimientos.map((r: { apy: number }) => ({
        name: getInstitutionShortName(entity.entidad),
        tna: r.apy / 100,
      }))
    })
    .flat()
  const combined = [...fromCuentas, ...fromBilleteras].filter(
    (item) => !ACCOUNTS_BLACKLIST_OG.includes(item.name),
  )
  return combined
    .sort((a, b) => b.tna - a.tna)
    .slice(0, 3)
    .map((item) => ({ name: item.name, rate: formatTna(item.tna * 100) }))
})

defineOgImage('ComparaTasas.takumi', {
  title: 'Top Cuentas y Billeteras USD',
  items: ogItems.value ?? [],
  updatedAt: ogUpdatedAtDate(),
})

useSeoMeta({
  title: 'Inversiones en USD',
  description:
    'Compará mejores rendimientos en dólares en Argentina. Encontrá fondos de renta fija, mercado de dinero y billeteras con rendimientos en USD.',
  ogTitle: 'Inversiones en USD - Mejores Tasas Argentina',
  ogDescription:
    'Compará mejores rendimientos en dólares en Argentina. Encontrá fondos de renta fija, mercado de dinero y billeteras con rendimientos en USD.',
})

useHead({
  link: [
    { rel: 'canonical', href: 'https://comparatasas.ar/usd' },
    { rel: 'alternate', hreflang: 'es-AR', href: 'https://comparatasas.ar/usd' },
    { rel: 'alternate', hreflang: 'x-default', href: 'https://comparatasas.ar/usd' },
  ],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: 'Inversiones en USD - Compara Tasas',
        description: 'Comparativa de inversiones en dólares en Argentina.',
        publisher: {
          '@type': 'Organization',
          name: 'Compara Tasas',
          url: 'https://comparatasas.ar',
        },
      }),
    },
  ],
})

const { data, loading: fundsLoading, error: fundsError } = useFunds()

const loading = computed(() => fundsLoading.value || cryptoLoading.value)
const error = computed(() => fundsError.value || cryptoError.value)

const { calculateResults, isSimulating } = useInvestmentSimulator()

// Cuentas remuneradas en USD desde la API
interface UsdAccount {
  entidad: string
  tasa: number
  tope: number
}

const {
  data: usdAccounts,
  pending: loadingAccounts,
  error: errorAccounts,
} = await useAsyncData('usd-cuentas-remuneradas', () =>
  $fetch<UsdAccount[]>('https://api.argentinadatos.com/v1/finanzas/cuentas-remuneradas-usd/'),
)

const { dataAllProcessed, loading: cryptoLoading, error: cryptoError } = useCrypto()

const usdYields = computed(() =>
  (dataAllProcessed.value ?? [])
    .map((entity) => {
      const usdRendimientos = entity.rendimientos.filter(
        (rendimiento) =>
          rendimiento.moneda.toUpperCase() === 'USD' && !isCrypto(rendimiento.moneda),
      )

      return {
        entidad: entity.entidad,
        retiroUsdBancario: entity.retiroUsdBancario,
        rendimientos: usdRendimientos,
      }
    })
    .filter((entity) => entity.rendimientos.length > 0),
)

// Obtener todos los fondos USD (renta fija + mercado de dinero + retorno total)
const allUsdFunds = computed(() => {
  const rentaFija = data.value.rentaFija.filter(
    (i) => i?.meta?.showInUsdFunds || i?.meta?.showInUsdHighRisk,
  )
  const mercadoDinero = data.value.mercadoDinero.filter((i) => i?.meta?.showInUsdMoneyMarket)
  const allRentaFija = data.value.rentaFija.filter((i) => i?.meta?.showInUsdMoneyMarket)
  const retornoTotal = data.value.retornoTotal.filter(
    (i) => i?.meta?.showInUsdFunds || i?.meta?.showInUsdMoneyMarket || i?.meta?.showInUsdHighRisk,
  )

  return [...rentaFija, ...mercadoDinero, ...allRentaFija, ...retornoTotal]
})

// Transformar las cuentas USD de la API para usar con FundsList
const usdAccountsForFundsList = computed(() => {
  return (usdAccounts.value ?? [])
    .map((account) => {
      const logo = getInstitutionLogo(account.entidad)
      const url = getInstitutionUrl(account.entidad, 'usd')

      return {
        institution: getInstitutionShortName(account.entidad),
        entidad: account.entidad,
        logo: logo || 'https://api.argentinadatos.com/static/logos/default.png',
        url: url || '#',
        tna: account.tasa, // Ya viene en decimal
        tope: normalizeTope(account.tope),
        typeLabel: 'Cuenta Remunerada USD',
        type: 'cuentaRemuneradaUsd',
      }
    })
    .sort((a, b) => b.tna - a.tna)
})

// Transformar los rendimientos USD de billeteras para usar con FundsList
const usdYieldsForFundsList = computed(() => {
  return usdYields.value
    .flatMap((entity) =>
      entity.rendimientos.map((rendimiento) => {
        const logo = getInstitutionLogo(entity.entidad)
        const url = getInstitutionUrl(entity.entidad, 'usd')

        return {
          institution: getInstitutionShortName(entity.entidad),
          entidad: entity.entidad,
          logo: logo || 'https://api.argentinadatos.com/static/logos/default.png',
          url: url || '#',
          tna: rendimiento.apy / 100, // FundsList multiplica por 100 en mode='detailed'
          tope: null,
          typeLabel: 'Billetera USD',
          type: 'billeteraUsd',
          // Stablecoin yields are listed under criptomonedas on the entity page.
          entitySection: 'criptomonedas' as const,
          // Hasta que la API publique el campo, las billeteras se tratan como sin retiro bancario.
          ...mapRetiroUsdBancarioFlags(entity.retiroUsdBancario ?? false),
        }
      }),
    )
    .sort((a, b) => b.tna - a.tna) // Ordenar de mayor a menor
})

// Blacklist de instituciones para cuentas y billeteras USD
const accountsBlacklist = ['Banco Galicia']

// Combinar cuentas y billeteras USD
const accountsAndWallets = computed(() => {
  return [...usdAccountsForFundsList.value, ...usdYieldsForFundsList.value]
    .filter((item) => !accountsBlacklist.includes(item.institution))
    .sort((a, b) => b.tna - a.tna)
})

const accountsAndWalletsWithSimulation = calculateResults(accountsAndWallets)

// Subdividir por nivel de riesgo
const fundsByRisk = computed(() => {
  const grouped: Record<string, any[]> = {
    'Riesgo bajo': [],
    'Riesgo moderado': [],
    'Riesgo alto': [],
  }

  // Agregar fondos USD
  allUsdFunds.value.forEach((fund) => {
    // Money Market USD → Riesgo bajo
    if (fund.meta?.showInUsdMoneyMarket) {
      grouped['Riesgo bajo']!.push(fund)
    }
    // Renta Fija USD → Riesgo moderado
    else if (fund.meta?.showInUsdFunds) {
      grouped['Riesgo moderado']!.push(fund)
    }
    // Renta Fija USD → Riesgo alto
    else if (fund.meta?.showInUsdHighRisk) {
      grouped['Riesgo alto']!.push(fund)
    }
  })

  // Ordenar cada grupo por TNA descendente
  Object.keys(grouped).forEach((key) => {
    grouped[key]!.sort((a, b) => b.tna - a.tna)
  })

  return grouped
})

const fundsByRiskWithSimulation = computed(() => {
  const result: Record<string, any> = {}

  Object.entries(fundsByRisk.value).forEach(([key, funds]) => {
    const fundsRef = computed(() => funds)
    const calculatedFunds = calculateResults(fundsRef)
    result[key] = calculatedFunds.value
  })

  return result
})
</script>

<template>
  <div class="space-y-6">
    <InvestmentSimulator
      :preset-amounts="[
        { value: 1000, label: '$1k' },
        { value: 5000, label: '$5k' },
        { value: 10000, label: '$10k' },
        { value: 50000, label: '$50k' },
      ]"
    />

    <UsdNavTabs />

    <div class="space-y-6">
      <!-- Cuentas y Billeteras USD -->
      <div>
        <div class="mb-2">
          <div class="group relative">
            <NuxtLink
              to="#cuentas-billeteras-usd"
              class="-ml-4.5 flex items-center gap-2 no-underline"
            >
              <span
                class="opacity-0 group-hover:opacity-100 transition-opacity text-neutral-400 hover:text-primary-600 dark:hover:text-primary-400"
              >
                #
              </span>
              <h2 id="cuentas-billeteras-usd" class="text-lg font-medium scroll-mt-22">
                Cuentas y Billeteras USD
              </h2>
            </NuxtLink>
          </div>
          <p class="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
            Cuentas remuneradas y billeteras con rendimientos en dólares
          </p>
        </div>

        <UAlert
          v-if="errorAccounts"
          color="error"
          variant="soft"
          title="Error cargando cuentas USD"
        />

        <FundsLoading v-if="loadingAccounts && accountsAndWallets.length === 0" />

        <FundsList
          v-else-if="accountsAndWalletsWithSimulation.length > 0"
          data-guide="usd-accounts"
          :items="accountsAndWalletsWithSimulation"
          key-prop="institution"
          mode="detailed"
          :show-simulation="isSimulating"
          entity-section="usd"
        />

        <div
          v-else-if="!loadingAccounts && accountsAndWallets.length === 0"
          class="text-center py-8"
        >
          <UIcon
            name="i-heroicons-exclamation-triangle"
            class="w-12 h-12 text-muted mx-auto mb-4"
          />
          <h3 class="text-lg font-medium text-gray-900 dark:text-white mb-2">
            No se encontraron cuentas o billeteras
          </h3>
          <p class="text-muted">No hay cuentas o billeteras en USD disponibles en este momento.</p>
        </div>

        <UAlert
          color="warning"
          variant="soft"
          icon="i-lucide-badge-info"
          class="mt-3"
          data-guide="usd-withdraw"
          :description="USD_SIN_RETIRO_BANCARIO_ALERT"
        />
      </div>

      <!-- Fondos de Inversión USD -->
      <div data-guide="usd-funds">
        <div class="mb-2">
          <div class="group relative">
            <NuxtLink to="#fondos-usd" class="-ml-4.5 flex items-center gap-2 no-underline">
              <span
                class="opacity-0 group-hover:opacity-100 transition-opacity text-neutral-400 hover:text-primary-600 dark:hover:text-primary-400"
              >
                #
              </span>
              <h2 id="fondos-usd" class="text-lg font-medium scroll-mt-22">
                Fondos de Inversión USD
              </h2>
            </NuxtLink>
          </div>
          <p class="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
            Fondos comunes de inversión con rendimientos en dólares
          </p>
        </div>

        <UAlert v-if="error" color="error" variant="soft" title="Error cargando fondos" />

        <FundsLoading
          v-if="loading && Object.values(fundsByRisk).every((group) => group.length === 0)"
        />

        <div v-else class="space-y-6">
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
                entity-section="usd"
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

          <ComisionesBrokersCta producto="fci" moneda="USD" />
        </div>

        <div
          v-if="!loading && Object.values(fundsByRisk).every((group) => group.length === 0)"
          class="text-center py-8"
        >
          <UIcon
            name="i-heroicons-exclamation-triangle"
            class="w-12 h-12 text-muted mx-auto mb-4"
          />
          <h3 class="text-lg font-medium text-gray-900 dark:text-white mb-2">
            No se encontraron fondos
          </h3>
          <p class="text-muted">No hay fondos en USD disponibles en este momento.</p>
        </div>
      </div>
    </div>

    <section
      class="mt-16 pt-12 border-t border-neutral-200 dark:border-neutral-800 space-y-6 text-neutral-700 dark:text-neutral-300"
    >
      <div class="flex flex-col gap-6 max-w-4xl mx-auto">
        <div class="space-y-4 text-sm leading-relaxed">
          <h3 class="text-2xl font-bold text-neutral-900 dark:text-white">
            Invertir en Dólares en Argentina
          </h3>
          <p>
            Invertir en <strong>dólares (USD)</strong> es una de las estrategias más tradicionales
            en Argentina para preservar el valor del capital. Más allá de la simple tenencia de
            billetes ("bajo el colchón"), existen instrumentos financieros que permiten generar un
            rendimiento sobre esos dólares.
          </p>
          <p>
            En comparatasas.ar analizamos dos grandes grupos de inversión en moneda extranjera: las
            <strong>cuentas remuneradas en USD</strong> (billeteras que pagan por tu saldo) y los
            <strong>Fondos Comunes de Inversión en USD</strong> (que invierten en bonos corporativos
            o soberanos del exterior y locales).
          </p>
        </div>
        <div class="space-y-4 text-sm leading-relaxed">
          <h3 class="text-2xl font-bold text-neutral-900 dark:text-white">Opciones Disponibles</h3>
          <ul class="list-disc list-inside space-y-2">
            <li>
              <strong>Cuentas Remuneradas:</strong> Ofrecen liquidez inmediata y una tasa baja pero
              segura sobre el saldo depositado.
            </li>
            <li>
              <strong>Billeteras y apps:</strong> Pueden remunerar el saldo en dólares dentro de la
              plataforma. Si figura «Sin retiro bancario USD», ese saldo no se puede transferir a
              una cuenta bancaria en dólares.
            </li>
            <li>
              <strong>Fondos Money Market USD:</strong> Buscan preservar el capital con un riesgo
              muy bajo y disponibilidad rápida del dinero.
            </li>
            <li>
              <strong>Fondos de Renta Fija USD:</strong> Invierten en Obligaciones Negociables (ONs)
              y otros títulos, buscando un rendimiento mayor a mediano plazo.
            </li>
          </ul>
        </div>
      </div>
    </section>
  </div>
</template>
