/**
 * Shared fetch helpers for ComparaTasas CLI/MCP.
 * Data comes from ArgentinaDatos (same source as comparatasas.ar).
 */

export const API =
  process.env.COMPARATASAS_API_URL?.replace(/\/$/, '') ||
  'https://api.argentinadatos.com/v1/finanzas'

export const SITE = 'https://comparatasas.ar'

/** @type {Record<string, { path: string, site: string, label: string }>} */
export const PRODUCTS = {
  cuentas: {
    path: '/fci/otros/ultimo',
    site: '/',
    label: 'Cuentas remuneradas / billeteras',
  },
  'plazos-fijos': {
    path: '/tasas/plazoFijo',
    site: '/plazos-fijos',
    label: 'Plazos fijos ARS',
  },
  'plazos-fijos-usd': {
    path: '/tasas/plazoFijoUsd',
    site: '/usd/plazos-fijos',
    label: 'Plazos fijos USD',
  },
  crypto: {
    path: '/rendimientos',
    site: '/crypto',
    label: 'Rendimientos crypto',
  },
}

export async function getJson(path) {
  const url = path.startsWith('http') ? path : `${API}${path}`
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) {
    throw new Error(`${res.status} ${res.statusText} for ${url}`)
  }
  return res.json()
}

export function pct(n) {
  if (typeof n !== 'number' || !Number.isFinite(n)) return null
  // ArgentinaDatos often publishes TNA as 0.22 (= 22%)
  const asPct = Math.abs(n) <= 1 ? n * 100 : n
  return asPct
}

export function formatTna(n) {
  const p = pct(n)
  if (p == null) return '—'
  return `${p.toFixed(2)}%`
}

export function nameOfCuenta(row) {
  return row.fondo || row.entidad || row.nombre || '?'
}

export function nameOfPlazo(row) {
  return row.nombreComercial || row.entidad || row.fondo || '?'
}

export function tnaOf(row) {
  const n = row.tnaClientes ?? row.tna ?? row.tnaNoClientes
  return typeof n === 'number' && Number.isFinite(n) ? n : null
}

export function summarizeBestCuentas(rows) {
  const list = (Array.isArray(rows) ? rows : [])
    .map((r) => ({ name: nameOfCuenta(r), tna: tnaOf(r), raw: r }))
    .filter((r) => r.tna != null && r.tna > 0)
  list.sort((a, b) => b.tna - a.tna)
  const top = list[0]
  return {
    best: top
      ? {
          name: top.name,
          tna: top.tna,
          tnaPct: pct(top.tna),
          condiciones: top.raw.condicionesCorto || top.raw.condiciones || null,
        }
      : null,
    top5: list.slice(0, 5).map((r) => ({
      name: r.name,
      tna: r.tna,
      tnaPct: pct(r.tna),
    })),
    count: list.length,
  }
}

export function summarizeBestPlazos(rows) {
  const list = (Array.isArray(rows) ? rows : [])
    .map((r) => ({ name: nameOfPlazo(r), tna: tnaOf(r), raw: r }))
    .filter((r) => r.tna != null && r.tna > 0)
  list.sort((a, b) => b.tna - a.tna)
  const top = list[0]
  return {
    best: top
      ? {
          name: top.name,
          tna: top.tna,
          tnaPct: pct(top.tna),
          condiciones: top.raw.condicionesCorto || top.raw.condiciones || null,
        }
      : null,
    top5: list.slice(0, 5).map((r) => ({
      name: r.name,
      tna: r.tna,
      tnaPct: pct(r.tna),
    })),
    count: list.length,
  }
}
