#!/usr/bin/env node
/**
 * CLI oficial de Compara Tasas — https://comparatasas.ar
 * Datos: https://api.argentinadatos.com (misma fuente que el sitio)
 *
 *   comparatasas cuentas
 *   comparatasas plazos-fijos
 *   comparatasas plazos-fijos-usd
 *   comparatasas crypto
 *   comparatasas mejor | best
 *   comparatasas mcp
 *   comparatasas salud | health
 *   comparatasas ayuda | help
 */

import {
  API,
  PRODUCTS,
  SITE,
  formatTna,
  getJson,
  nameOfCuenta,
  nameOfPlazo,
  summarizeBestCuentas,
  summarizeBestPlazos,
  tnaOf,
} from '../src/api.mjs'

const HELP = `comparatasas — CLI de Compara Tasas (tasas en Argentina)

Listados:
  comparatasas cuentas
  comparatasas plazos-fijos
  comparatasas plazos-fijos-usd
  comparatasas crypto | rendimientos

Resumen:
  comparatasas mejor | best     top TNA cuentas + plazos fijos

MCP (Model Context Protocol, stdio):
  comparatasas mcp
  (Cursor, Claude Desktop, VS Code, etc.)

Otros:
  salud | health | estado
  ayuda | help

Flags:
  --json                 salida JSON
  --limit <n>            tope de filas en tablas (default 20)
  --entidad <texto>      filtrar por nombre (substring)

Env:
  COMPARATASAS_API_URL   base finanzas (default ${API})

Sitio: ${SITE}
Datos: ${API}
`

function parseArgs(argv) {
  const out = { cmd: null, flags: { json: false, limit: 20, entidad: null } }
  const rest = []
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--json') out.flags.json = true
    else if (a === '--limit' && argv[i + 1]) {
      out.flags.limit = Math.max(1, Number(argv[++i]) || 20)
    } else if (a === '--entidad' && argv[i + 1]) {
      out.flags.entidad = String(argv[++i]).toLowerCase()
    } else if (!a.startsWith('-')) rest.push(a)
  }
  out.cmd = (rest[0] || 'ayuda').toLowerCase()
  out.rest = rest.slice(1)
  return out
}

function printJson(data) {
  process.stdout.write(`${JSON.stringify(data, null, 2)}\n`)
}

function filterByName(rows, entidad, nameFn) {
  if (!entidad) return rows
  return rows.filter((r) => nameFn(r).toLowerCase().includes(entidad))
}

function printTable(headers, rows) {
  const widths = headers.map((h, i) =>
    Math.max(h.length, ...rows.map((r) => String(r[i] ?? '').length)),
  )
  const line = (cells) =>
    cells.map((c, i) => String(c ?? '').padEnd(widths[i])).join('  ')
  console.log(line(headers))
  console.log(widths.map((w) => '-'.repeat(w)).join('  '))
  for (const row of rows) console.log(line(row))
}

async function cmdCuentas(flags) {
  let rows = await getJson(PRODUCTS.cuentas.path)
  if (!Array.isArray(rows)) rows = []
  rows = filterByName(rows, flags.entidad, nameOfCuenta)
  rows = [...rows].sort((a, b) => (tnaOf(b) ?? -1) - (tnaOf(a) ?? -1))
  if (flags.json) {
    printJson({ product: 'cuentas', api: `${API}${PRODUCTS.cuentas.path}`, count: rows.length, rows })
    return
  }
  const slice = rows.slice(0, flags.limit)
  printTable(
    ['ENTIDAD', 'TNA', 'TEA', 'TOPE', 'CONDICIONES'],
    slice.map((r) => [
      nameOfCuenta(r),
      formatTna(tnaOf(r)),
      formatTna(r.tea),
      r.tope ? `$${Number(r.tope).toLocaleString('es-AR')}` : '—',
      (r.condicionesCorto || r.condiciones || '—').slice(0, 40),
    ]),
  )
  console.log(`\n${rows.length} cuentas · mostrando ${slice.length} · ${SITE}/`)
}

async function cmdPlazos(flags, productKey) {
  const meta = PRODUCTS[productKey]
  let rows = await getJson(meta.path)
  if (!Array.isArray(rows)) rows = []
  rows = filterByName(rows, flags.entidad, nameOfPlazo)
  rows = [...rows].sort((a, b) => (tnaOf(b) ?? -1) - (tnaOf(a) ?? -1))
  if (flags.json) {
    printJson({ product: productKey, api: `${API}${meta.path}`, count: rows.length, rows })
    return
  }
  const slice = rows.slice(0, flags.limit)
  printTable(
    ['ENTIDAD', 'TNA clientes', 'TNA no clientes', 'CONDICIONES'],
    slice.map((r) => [
      nameOfPlazo(r),
      formatTna(r.tnaClientes ?? r.tna),
      formatTna(r.tnaNoClientes),
      (r.condicionesCorto || '—').slice(0, 36),
    ]),
  )
  console.log(
    `\n${rows.length} entidades · mostrando ${slice.length} · ${SITE}${meta.site}`,
  )
}

async function cmdCrypto(flags) {
  let rows = await getJson(PRODUCTS.crypto.path)
  if (!Array.isArray(rows)) rows = []
  if (flags.entidad) {
    rows = rows.filter((r) =>
      String(r.entidad || '')
        .toLowerCase()
        .includes(flags.entidad),
    )
  }
  if (flags.json) {
    printJson({ product: 'crypto', api: `${API}${PRODUCTS.crypto.path}`, count: rows.length, rows })
    return
  }
  const flat = []
  for (const ent of rows) {
    for (const r of ent.rendimientos || []) {
      flat.push([
        ent.entidad,
        r.moneda,
        typeof r.apy === 'number' ? `${r.apy}%` : '—',
        r.fecha || '—',
      ])
    }
  }
  const slice = flat.slice(0, flags.limit)
  printTable(['ENTIDAD', 'MONEDA', 'APY', 'FECHA'], slice)
  console.log(`\n${flat.length} filas · mostrando ${slice.length} · ${SITE}/crypto`)
}

async function cmdBest(flags) {
  const [cuentas, plazos] = await Promise.all([
    getJson(PRODUCTS.cuentas.path),
    getJson(PRODUCTS['plazos-fijos'].path),
  ])
  const summary = {
    cuentas: summarizeBestCuentas(cuentas),
    plazosFijos: summarizeBestPlazos(plazos),
    site: SITE,
    api: API,
  }
  if (flags.json) {
    printJson(summary)
    return
  }
  console.log('Mejor cuenta remunerada (TNA):')
  if (summary.cuentas.best) {
    console.log(
      `  ${summary.cuentas.best.name}  ${formatTna(summary.cuentas.best.tna)}`,
    )
  } else console.log('  —')
  console.log('\nMejor plazo fijo ARS (TNA clientes):')
  if (summary.plazosFijos.best) {
    console.log(
      `  ${summary.plazosFijos.best.name}  ${formatTna(summary.plazosFijos.best.tna)}`,
    )
  } else console.log('  —')
  console.log(`\nTop 5 cuentas:`)
  for (const r of summary.cuentas.top5) {
    console.log(`  ${formatTna(r.tna).padStart(7)}  ${r.name}`)
  }
  console.log(`\nTop 5 plazos fijos:`)
  for (const r of summary.plazosFijos.top5) {
    console.log(`  ${formatTna(r.tna).padStart(7)}  ${r.name}`)
  }
}

async function cmdHealth(flags) {
  const started = Date.now()
  const cuentas = await getJson(PRODUCTS.cuentas.path)
  const payload = {
    ok: Array.isArray(cuentas) && cuentas.length > 0,
    latencyMs: Date.now() - started,
    api: API,
    site: SITE,
    cuentas: Array.isArray(cuentas) ? cuentas.length : 0,
  }
  if (flags.json) printJson(payload)
  else {
    console.log(payload.ok ? 'OK' : 'FAIL')
    console.log(`  API ${API}`)
    console.log(`  ${payload.cuentas} cuentas · ${payload.latencyMs} ms`)
  }
  if (!payload.ok) process.exitCode = 1
}

async function main() {
  const { cmd, flags } = parseArgs(process.argv.slice(2))

  if (['ayuda', 'help', '-h', '--help'].includes(cmd)) {
    console.log(HELP)
    return
  }

  if (['mcp', 'server'].includes(cmd)) {
    await import('../src/mcp.mjs')
    return
  }

  if (['salud', 'health', 'estado'].includes(cmd)) {
    await cmdHealth(flags)
    return
  }

  if (['cuentas', 'cuenta', 'billeteras'].includes(cmd)) {
    await cmdCuentas(flags)
    return
  }

  if (['plazos-fijos', 'plazofijo', 'pf', 'plazo-fijo'].includes(cmd)) {
    await cmdPlazos(flags, 'plazos-fijos')
    return
  }

  if (
    ['plazos-fijos-usd', 'plazofijo-usd', 'pf-usd', 'plazo-fijo-usd'].includes(
      cmd,
    )
  ) {
    await cmdPlazos(flags, 'plazos-fijos-usd')
    return
  }

  if (['crypto', 'cripto', 'rendimientos'].includes(cmd)) {
    await cmdCrypto(flags)
    return
  }

  if (['mejor', 'best', 'top'].includes(cmd)) {
    await cmdBest(flags)
    return
  }

  console.error(`Comando desconocido: ${cmd}\n`)
  console.log(HELP)
  process.exitCode = 1
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err)
  process.exitCode = 1
})
