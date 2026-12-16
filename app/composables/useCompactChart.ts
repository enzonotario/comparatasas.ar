import { useElementSize } from '@vueuse/core'
import type { Ref } from 'vue'
import { COMPACT_CHART_MAX_WIDTH } from '~/lib/charts/compact-layout'

/** Mide el contenedor de un gráfico e indica si hay que usar el diseño angosto. */
export function useCompactChart(container: Ref<HTMLElement | null>) {
  const { width } = useElementSize(container)
  const isCompact = computed(() => width.value > 0 && width.value < COMPACT_CHART_MAX_WIDTH)

  return { width, isCompact }
}
