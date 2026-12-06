#!/usr/bin/env node
/**
 * Smoke local del CLI Compara Tasas.
 *
 *   node packages/cli/scripts/smoke.mjs
 *   pnpm cli:smoke
 */
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const bin = join(here, '../bin/comparatasas.mjs')
const api =
  process.env.COMPARATASAS_API_URL?.replace(/\/$/, '') ||
  'https://api.argentinadatos.com/v1/finanzas'

function run(label, argv, { json = false } = {}) {
  process.stdout.write(`\n→ ${label}\n`)
  const result = spawnSync(process.execPath, [bin, ...argv], {
    encoding: 'utf8',
    env: process.env,
  })
  if (result.error) throw result.error
  const out = (result.stdout || '') + (result.stderr || '')
  if (result.status !== 0) {
    console.error(out.trim() || `(exit ${result.status})`)
    throw new Error(`Falló: ${label}`)
  }
  if (json) {
    const data = JSON.parse(result.stdout)
    if (Array.isArray(data)) console.log(`  OK  ${data.length} items`)
    else if (data && typeof data === 'object') {
      console.log(`  OK  keys: ${Object.keys(data).slice(0, 8).join(', ')}`)
    } else console.log('  OK')
  } else {
    const preview = out.trim().split('\n').slice(0, 4).join('\n  ')
    console.log(
      `  ${preview}${out.trim().split('\n').length > 4 ? '\n  …' : ''}`,
    )
  }
}

console.log(`comparatasas smoke · API ${api}`)
console.log(`bin ${bin}`)

run('ayuda', ['ayuda'])
run('salud', ['salud'])
run('cuentas --json --limit 5', ['cuentas', '--json', '--limit', '5'], {
  json: true,
})
run('plazos-fijos --json --limit 5', ['plazos-fijos', '--json', '--limit', '5'], {
  json: true,
})
run('mejor --json', ['mejor', '--json'], { json: true })

console.log('\n✓ smoke CLI OK')
