<script setup lang="ts">
import { trackedClickListeners } from '~/lib/tracked-click'
import { ANALYTICS_CATEGORY } from '~/lib/analytics-categories'
import {
  getInstitutionLogo,
  getInstitutionShortName,
  getInstitutionUrl,
} from '~/lib/mappings/institutions'
import { getCryptoLogo, getCryptoName, getCryptoMaxYieldProvider } from '~/lib/crypto-utils'
import { useAnalytics } from '~/composables/useAnalytics'
import { getEntityDetailPath, getProviderLinkProps } from '~/lib/entity-links'
import { formatApy, ogUpdatedAtDate } from '~/utils/og-data'

definePageMeta({
  pageTitle: 'Rendimientos Criptomonedas',
  pageDescription:
    'Compará las mejores tasas y rendimientos (APY) para Bitcoin, stablecoins y activos digitales en Argentina.',
})

const { trackProviderClick } = useAnalytics()
const cryptoStore = useCrypto()
const {
  dataProcessed: cryptoYields,
  loading,
  error,
  cryptosByMaxYield,
  fetchCriptos,
  data: cryptoData,
} = cryptoStore
const PRIORITY_PROVIDER = 'Lune.fi'
const {
  toggle: toggleComparableRow,
  rowClass: comparableRowClass,
  isSelected,
  setSelected,
  areAllSelected,
  areSomeSelected,
  toggleAll,
} = useComparableHtmlRows()

const cryptoRowIds = computed(() => cryptosByMaxYield.value.map(({ crypto }) => crypto))

const maxYieldByCrypto = computed(
  () => new Map(cryptosByMaxYield.value.map(({ crypto, maxYield }) => [crypto, maxYield])),
)

const providerTopYieldCounts = computed(() => {
  const counts = new Map<string, number>()

  for (const entity of cryptoYields.value) {
    const topCount = entity.rendimientos.reduce((count, rendimiento) => {
      const maxYield = maxYieldByCrypto.value.get(rendimiento.moneda)
      return maxYield && rendimiento.apy === maxYield ? count + 1 : count
    }, 0)

    counts.set(entity.entidad, topCount)
  }

  return counts
})

const orderedCryptoYields = computed(() => {
  return [...cryptoYields.value].sort((a, b) => {
    const aShortName = getInstitutionShortName(a.entidad)
    const bShortName = getInstitutionShortName(b.entidad)
    const aIsPriority = aShortName === PRIORITY_PROVIDER
    const bIsPriority = bShortName === PRIORITY_PROVIDER

    if (aIsPriority !== bIsPriority) {
      return aIsPriority ? -1 : 1
    }

    const aTopCount = providerTopYieldCounts.value.get(a.entidad) ?? 0
    const bTopCount = providerTopYieldCounts.value.get(b.entidad) ?? 0

    if (aTopCount !== bTopCount) {
      return bTopCount - aTopCount
    }

    return aShortName.localeCompare(bShortName)
  })
})

/** Entity page with the criptomonedas section open; undefined if the exchange has no entity. */
function getEntityPath(entidad: string): string | undefined {
  return getEntityDetailPath([entidad, getInstitutionShortName(entidad)], 'criptomonedas')
}

/** Link props for an exchange: its entity page, or its site when it has no entity. */
function getExchangeLinkProps(entidad: string) {
  return getProviderLinkProps(getEntityPath(entidad), getInstitutionUrl(entidad, 'criptomonedas'))
}

function handleExchangeClick(entidad: string, crypto?: string) {
  if (getEntityPath(entidad)) return
  const url = getInstitutionUrl(entidad, 'criptomonedas')
  if (url) {
    trackProviderClick({
      providerName: getInstitutionShortName(entidad),
      providerUrl: url,
      section: 'criptomonedas',
      contentType: ANALYTICS_CATEGORY.criptomonedas,
      contentDetail: crypto ?? 'exchange-card',
    })
  }
}

const { data: ogItems } = await useAsyncData('og-crypto', async () => {
  await fetchCriptos()
  return cryptosByMaxYield.value.slice(0, 3).map(({ crypto, maxYield }) => {
    const provider = getCryptoMaxYieldProvider(crypto, cryptoData.value)
    const providerName = provider ? getInstitutionShortName(provider) : ''
    const name = providerName ? `${getCryptoName(crypto)} (${providerName})` : getCryptoName(crypto)
    return { name, rate: formatApy(maxYield) }
  })
})

defineOgImage('ComparaTasas.takumi', {
  title: 'Top Rendimientos Crypto',
  items: ogItems.value ?? [],
  updatedAt: ogUpdatedAtDate(),
})

useSeoMeta({
  title: 'Rendimientos Criptomonedas',
  description:
    'Compará mejores rendimientos de criptomonedas en Argentina. Encontrá tasas para Bitcoin, Ethereum, USDT y cryptos en exchanges.',
  ogTitle: 'Rendimientos Criptomonedas - Mejores Tasas Crypto',
  ogDescription:
    'Compará mejores rendimientos de criptomonedas en Argentina. Encontrá tasas para Bitcoin, Ethereum, USDT y cryptos en exchanges.',
})

useHead({
  link: [
    { rel: 'canonical', href: 'https://comparatasas.ar/criptomonedas' },
    { rel: 'alternate', hreflang: 'es-AR', href: 'https://comparatasas.ar/criptomonedas' },
    { rel: 'alternate', hreflang: 'x-default', href: 'https://comparatasas.ar/criptomonedas' },
  ],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: 'Rendimientos Criptomonedas - Compara Tasas',
        description: 'Comparativa de rendimientos de criptomonedas en Argentina.',
        publisher: {
          '@type': 'Organization',
          name: 'Compara Tasas',
          url: 'https://comparatasas.ar',
        },
      }),
    },
  ],
})
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between mb-2">
      <h2 id="rendimientos-crypto" class="text-lg font-medium scroll-mt-16">Rendimientos Crypto</h2>
    </div>

    <UAlert v-if="error" color="red" variant="soft" title="Error cargando rendimientos crypto" />

    <FundsLoading v-if="loading && !cryptoYields.length" />

    <div v-else data-guide="crypto-yields">
      <!-- Desktop table view -->
      <div class="hidden sm:block">
        <UCard>
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead>
                <tr class="border-b border-gray-200 dark:border-gray-700">
                  <th class="w-9 px-1.5 py-2 text-center">
                    <UCheckbox
                      :model-value="
                        areSomeSelected(cryptoRowIds)
                          ? 'indeterminate'
                          : areAllSelected(cryptoRowIds)
                      "
                      aria-label="Seleccionar todas"
                      @update:model-value="toggleAll(cryptoRowIds)"
                    />
                  </th>
                  <th class="text-left px-2 py-2 text-sm font-semibold">Criptomoneda</th>
                  <th
                    v-for="entity in orderedCryptoYields"
                    :key="entity.entidad"
                    class="text-center px-2 py-2 text-sm font-semibold"
                  >
                    <NuxtLink
                      v-bind="getExchangeLinkProps(entity.entidad)"
                      class="flex flex-col items-center gap-2 hover:underline"
                      v-on="trackedClickListeners(() => handleExchangeClick(entity.entidad))"
                    >
                      <UAvatar
                        :src="getInstitutionLogo(entity.entidad)"
                        :alt="entity.entidad"
                        size="sm"
                      />
                      <span class="text-sm">{{ getInstitutionShortName(entity.entidad) }}</span>
                    </NuxtLink>
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="{ crypto, maxYield } in cryptosByMaxYield"
                  :key="crypto"
                  :class="
                    comparableRowClass(crypto, 'border-b border-gray-100 dark:border-gray-800')
                  "
                  @click="toggleComparableRow(crypto)"
                >
                  <td class="w-9 px-1.5 py-1.5 text-center" @click.stop>
                    <UCheckbox
                      :model-value="isSelected(crypto)"
                      aria-label="Seleccionar fila"
                      @update:model-value="(v) => setSelected(crypto, !!v)"
                    />
                  </td>
                  <td class="px-2 py-1.5">
                    <div class="flex items-center gap-3">
                      <UAvatar :src="getCryptoLogo(crypto)" :alt="crypto" size="xs" />
                      <span class="font-medium">{{ getCryptoName(crypto) }}</span>
                    </div>
                  </td>
                  <td
                    v-for="entity in orderedCryptoYields"
                    :key="entity.entidad"
                    class="px-2 py-1.5 text-center"
                  >
                    <template v-if="entity.rendimientos.find((r) => r.moneda === crypto)">
                      <UButton
                        :color="
                          entity.rendimientos.find((r) => r.moneda === crypto)?.apy === maxYield &&
                          maxYield > 0
                            ? 'primary'
                            : 'neutral'
                        "
                        :variant="
                          entity.rendimientos.find((r) => r.moneda === crypto)?.apy === maxYield &&
                          maxYield > 0
                            ? 'soft'
                            : 'outline'
                        "
                        v-bind="getExchangeLinkProps(entity.entidad)"
                        v-on="
                          trackedClickListeners(() => handleExchangeClick(entity.entidad, crypto), {
                            stop: true,
                          })
                        "
                      >
                        {{ entity.rendimientos.find((r) => r.moneda === crypto)?.apy.toFixed(2) }}%
                      </UButton>
                    </template>
                    <template v-else>
                      <span class="text-muted">-</span>
                    </template>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </UCard>
      </div>

      <!-- Mobile and tablet card view -->
      <div class="sm:hidden flex flex-col space-y-3">
        <UCard
          v-for="entity in orderedCryptoYields"
          :key="entity.entidad"
          :ui="{
            body: '!p-0',
          }"
        >
          <template #header>
            <NuxtLink
              v-bind="getExchangeLinkProps(entity.entidad)"
              v-on="trackedClickListeners(() => handleExchangeClick(entity.entidad))"
            >
              <div class="flex items-center gap-3">
                <UAvatar
                  :src="getInstitutionLogo(entity.entidad)"
                  :alt="entity.entidad"
                  size="md"
                />
                <div>
                  <h3 class="font-semibold">{{ getInstitutionShortName(entity.entidad) }}</h3>
                  <p class="text-sm text-muted">Exchange</p>
                </div>
              </div>
            </NuxtLink>
          </template>

          <div class="space-y-3">
            <div class="space-y-2">
              <div
                v-for="cryptoYield in entity.rendimientos"
                :key="`${entity.entidad}-${cryptoYield.moneda}`"
                class="p-4 flex items-center justify-between py-1 hover:bg-gray-100 dark:hover:bg-gray-900 rounded"
              >
                <div class="flex items-center gap-2">
                  <UAvatar
                    :src="getCryptoLogo(cryptoYield.moneda)"
                    :alt="cryptoYield.moneda"
                    size="xs"
                  />
                  <span class="text-sm font-medium">{{ getCryptoName(cryptoYield.moneda) }}</span>
                </div>

                <UButton
                  color="primary"
                  variant="soft"
                  v-bind="getExchangeLinkProps(entity.entidad)"
                  v-on="
                    trackedClickListeners(() =>
                      handleExchangeClick(entity.entidad, cryptoYield.moneda),
                    )
                  "
                >
                  {{ cryptoYield.apy.toFixed(2) }}% APY
                </UButton>
              </div>
            </div>
          </div>
        </UCard>
      </div>
    </div>

    <section
      class="mt-16 pt-12 border-t border-neutral-200 dark:border-neutral-800 space-y-6 text-neutral-700 dark:text-neutral-300"
    >
      <div class="flex flex-col gap-6 max-w-4xl mx-auto">
        <div class="space-y-4 text-sm leading-relaxed">
          <h3 class="text-2xl font-bold text-neutral-900 dark:text-white">
            Invertir en Criptomonedas en Argentina
          </h3>
          <p>
            Las <strong>criptomonedas</strong> se han convertido en una de las formas preferidas de
            inversión y ahorro para los argentinos. Además de Bitcoin (BTC) y Ethereum (ETH), las
            <strong>stablecoins</strong> (como USDT, USDC o DAI) son fundamentales para protegerse
            de la devaluación, ya que su valor suele estar atado al dólar estadounidense.
          </p>
          <p>
            En comparatasas.ar te mostramos los rendimientos que ofrecen los principales exchanges
            locales y globales por mantener tus activos en sus plataformas, lo que se conoce como
            <strong>Staking</strong> o <strong>Cuentas de Inversión Crypto</strong>.
          </p>
        </div>
        <div class="space-y-4 text-sm leading-relaxed">
          <h3 class="text-2xl font-bold text-neutral-900 dark:text-white">¿Qué es el APY?</h3>
          <p>
            El <strong>APY (Annual Percentage Yield)</strong> es el rendimiento porcentual anual que
            incluye el efecto del interés compuesto. En el mundo crypto, muchas plataformas pagan
            intereses diarios o semanales, y el APY te permite ver cuánto ganarías en un año si
            reinvirtieras esos beneficios.
          </p>
          <ul class="list-disc list-inside space-y-1">
            <li>
              <strong>Liquidez:</strong> La mayoría de los rendimientos crypto tienen liquidez
              inmediata.
            </li>
            <li>
              <strong>Variabilidad:</strong> Las tasas pueden cambiar frecuentemente según el
              mercado.
            </li>
            <li>
              <strong>Riesgo:</strong> Siempre recordá que las inversiones crypto tienen riesgos
              asociados.
            </li>
          </ul>
        </div>
      </div>
    </section>
  </div>
</template>
