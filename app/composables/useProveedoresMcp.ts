import {
  getMcpBadge,
  parseProveedoresMcp,
  PROVEEDORES_MCP_API_URL,
  type ProveedorMcp,
} from '~/lib/proveedores-mcp'

/**
 * Proveedores con MCP/API para agentes de IA (ArgentinaDatos).
 * Fail-soft: si el endpoint falla o no existe, la lista queda vacía y no se muestra ningún badge.
 */
export function useProveedoresMcp() {
  const { data } = useAsyncData(
    'proveedores-mcp',
    async () => {
      try {
        return parseProveedoresMcp(await $fetch<unknown>(PROVEEDORES_MCP_API_URL))
      } catch {
        return [] as ProveedorMcp[]
      }
    },
    { default: () => [] as ProveedorMcp[] },
  )

  const proveedores = computed(() => data.value ?? [])

  return {
    proveedores,
    getBadge: (names: Parameters<typeof getMcpBadge>[0]) => getMcpBadge(names, proveedores.value),
  }
}
