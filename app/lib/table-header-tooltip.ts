import { h, type VNode } from 'vue'
import UTooltip from '@nuxt/ui/components/Tooltip.vue'

/**
 * Envuelve el contenido de un encabezado corto de tabla en un tooltip que
 * muestra el nombre completo de la columna al pasar el mouse y, opcionalmente,
 * una breve explicación de qué significa.
 *
 * Si no hay nombre largo ni descripción, devuelve el contenido tal cual.
 */
export function withHeaderTooltip(
  content: VNode,
  fullLabel?: string | null,
  description?: string | null,
): VNode {
  if (!fullLabel && !description) return content
  if (!description) {
    return h(UTooltip, { text: fullLabel ?? undefined }, { default: () => content })
  }
  return h(
    UTooltip,
    { ui: { content: 'h-auto max-w-64 py-1.5' } },
    {
      default: () => content,
      content: () =>
        h('div', { class: 'space-y-0.5 text-left whitespace-normal' }, [
          fullLabel ? h('p', { class: 'font-semibold' }, fullLabel) : null,
          h('p', { class: 'text-muted' }, description),
        ]),
    },
  )
}

/**
 * Encabezado corto (sin orden) con tooltip del nombre completo de la columna.
 */
export function headerLabelWithTooltip(
  label: string,
  fullLabel?: string | null,
  description?: string | null,
): VNode {
  return withHeaderTooltip(h('span', label), fullLabel, description)
}
