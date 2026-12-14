import { normalizeEntityName, resolveEntitySlug } from './entities'

/** Estado publicado por `GET /v1/finanzas/mcp` de ArgentinaDatos. */
export type EstadoMcp = 'produccion' | 'beta'

/** Acceso de una beta: abierta al público o cerrada (lista de espera). */
export type AccesoMcp = 'abierto' | 'cerrado'

export interface ProveedorMcp {
  entidad: string
  nombre: string
  mcp: boolean
  estado: EstadoMcp
  /** Solo cuando `estado` es `beta`. */
  acceso?: AccesoMcp
  fuente?: string
  fechaFuente?: string
  /** Aclaración opcional sobre el alcance del MCP (p. ej. solo desarrolladores). */
  nota?: string
}

export interface McpBadge {
  estado: EstadoMcp
  label: string
  title: string
}

export const PROVEEDORES_MCP_API_URL = 'https://api.argentinadatos.com/v1/finanzas/mcp'

const MCP_BADGE_TITLE = 'Tiene MCP/API para agentes de IA'

function isAccesoMcp(value: unknown): value is AccesoMcp {
  return value === 'abierto' || value === 'cerrado'
}

function isProveedorMcp(row: unknown): row is ProveedorMcp {
  if (!row || typeof row !== 'object') return false
  const item = row as Record<string, unknown>
  if (
    typeof item.entidad !== 'string' ||
    item.entidad.length === 0 ||
    item.mcp !== true ||
    (item.estado !== 'produccion' && item.estado !== 'beta')
  ) {
    return false
  }
  if (item.acceso !== undefined && !isAccesoMcp(item.acceso)) return false
  if (item.nota !== undefined && typeof item.nota !== 'string') return false
  return true
}

/** Filtra la respuesta de la API: ignora filas mal formadas o sin MCP. */
export function parseProveedoresMcp(raw: unknown): ProveedorMcp[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(isProveedorMcp)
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

/** Etiqueta corta de beta según acceso (`beta` si no viene el campo). */
export function getMcpBetaHint(acceso?: AccesoMcp): string {
  if (acceso === 'abierto') return 'Beta abierta'
  if (acceso === 'cerrado') return 'Beta cerrada'
  return 'beta'
}

/** Badge «MCP» / «MCP beta abierta|cerrada» para la fila, o undefined si no tiene MCP conocido. */
export function getMcpBadge(
  names: NameCandidates,
  proveedores: readonly ProveedorMcp[],
): McpBadge | undefined {
  const proveedor = findProveedorMcp(names, proveedores)
  if (!proveedor) return undefined
  const beta = proveedor.estado === 'beta'
  const hint = beta ? getMcpBetaHint(proveedor.acceso) : undefined
  const label = beta ? (hint === 'beta' ? 'MCP beta' : `MCP ${hint.toLowerCase()}`) : 'MCP'
  const base = beta
    ? hint === 'beta'
      ? `${MCP_BADGE_TITLE} (en beta)`
      : `${MCP_BADGE_TITLE} (en ${hint.toLowerCase()})`
    : MCP_BADGE_TITLE
  const title = proveedor.nota ? `${base}. ${proveedor.nota}` : base
  return {
    estado: proveedor.estado,
    label,
    title,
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
