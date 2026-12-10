<script setup lang="ts">
import {
  getComisionesBrokersProductoHref,
  getComisionesBrokersProductoLabel,
} from '~/lib/comisiones-brokers-nav'

const props = defineProps<{
  producto: string
  moneda?: string | null
  operacion?: string | null
}>()

const productoLabel = computed(() => getComisionesBrokersProductoLabel(props.producto))

const productoPhrase = computed(() => {
  const label = productoLabel.value
  return /[A-Z]{2,}/.test(label) ? label : label.toLocaleLowerCase('es')
})

const to = computed(() =>
  getComisionesBrokersProductoHref(props.producto, {
    moneda: props.moneda,
    operacion: props.operacion,
  }),
)

const description = computed(() => {
  const moneda = props.moneda?.trim().toUpperCase()
  const monedaLabel = moneda === 'USD' || moneda === 'ARS' ? ` en ${moneda}` : ' en ARS y USD'
  return `Compará aranceles de ALyC para operar ${productoPhrase.value}${monedaLabel}.`
})
</script>

<template>
  <LinkCard
    class="mx-auto w-full max-w-[calc(48rem-4rem)]"
    title="Comisiones de brokers"
    :description="description"
    :to="to"
    icon="i-lucide-briefcase-business"
    :link-text="`Ver comisiones de ${productoPhrase}`"
  />
</template>
