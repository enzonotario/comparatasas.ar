import { normalizeEntityName, resolveEntitySlug } from './entities'

/** Estado publicado por `GET /v1/finanzas/mcp` de ArgentinaDatos. */
export type EstadoMcp = 'produccion' | 'beta'

export interface ProveedorMcp {
  entidad: string
  nombre: string
  mcp: boolean
  estado: EstadoMcp
  fuente?: string
  fechaFuente?: string
}

export interface McpBadge {
  estado: EstadoMcp
  label: string
  title: string
}

export const PROVEEDORES_MCP_API_URL = 'https://api.argentinadatos.com/v1/finanzas/mcp'

const MCP_BADGE_TITLE = 'Tiene MCP/API para agentes de IA'

/** Filtra la respuesta de la API: ignora filas mal formadas o sin MCP. */
export function parseProveedoresMcp(raw: unknown): ProveedorMcp[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(
    (row): row is ProveedorMcp =>
      !!row &&
      typeof row === 'object' &&
      typeof row.entidad === 'string' &&
      row.entidad.length > 0 &&
      row.mcp === true &&
      (row.estado === 'produccion' || row.estado === 'beta'),
  )
}

type NameCandidates = string | null | undefined | Array<string | null | undefined>

/**
 * Proveedor con MCP para cualquiera de los nombres de la fila (slug de la API,
 * nombre comercial, alias). Resuelve alias del registro de entidades
 * («InvertirOnline» → iol) y si no, compara nombres normalizados
 * (sin tildes ni mayúsculas: «Ualá» = «uala», «wallBit» = «wallbit»).
 */
export function findProveedorMcp(
  names: NameCandidates,
  proveedores: readonly ProveedorMcp[],
): ProveedorMcp | undefined {
  if (!proveedores.length) return undefined
  const candidates = (Array.isArray(names) ? names : [names]).filter(
    (name): name is string => typeof name === 'string' && name.trim().length > 0,
  )

  for (const name of candidates) {
    const key = normalizeEntityName(name)
    if (!key) continue
    const slug = resolveEntitySlug(name)
    const match = proveedores.find(
      (p) =>
        (slug && p.entidad === slug) ||
        normalizeEntityName(p.entidad) === key ||
        normalizeEntityName(p.nombre ?? '') === key,
    )
    if (match) return match
  }
  return undefined
}

/** Badge «MCP» / «MCP beta» para la fila, o undefined si no tiene MCP conocido. */
export function getMcpBadge(
  names: NameCandidates,
  proveedores: readonly ProveedorMcp[],
): McpBadge | undefined {
  const proveedor = findProveedorMcp(names, proveedores)
  if (!proveedor) return undefined
  const beta = proveedor.estado === 'beta'
  return {
    estado: proveedor.estado,
    label: beta ? 'MCP beta' : 'MCP',
    title: beta ? `${MCP_BADGE_TITLE} (en beta cerrada)` : MCP_BADGE_TITLE,
  }
}

/**
 * Valor para ordenar una columna de MCP: producción primero, después beta;
 * sin MCP queda `undefined` para que la tabla lo mande al final.
 */
export function getMcpSortValue(estado: EstadoMcp | undefined): number | undefined {
  if (estado === 'produccion') return 2
  if (estado === 'beta') return 1
  return undefined
}
