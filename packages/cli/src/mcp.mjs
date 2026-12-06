#!/usr/bin/env node
/**
 * MCP stdio server for Compara Tasas (ArgentinaDatos-backed).
 * Spawned by: comparatasas mcp
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import {
  API,
  PRODUCTS,
  SITE,
  getJson,
  summarizeBestCuentas,
  summarizeBestPlazos,
} from './api.mjs'

function textResult(data) {
  return {
    content: [
      {
        type: 'text',
        text: typeof data === 'string' ? data : JSON.stringify(data, null, 2),
      },
    ],
  }
}

function errorResult(err) {
  return {
    isError: true,
    content: [
      {
        type: 'text',
        text: err instanceof Error ? err.message : String(err),
      },
    ],
  }
}

const server = new McpServer({
  name: 'comparatasas',
  version: '1.0.0',
})

server.tool(
  'get_health',
  'Check that ArgentinaDatos finanzas endpoints used by Compara Tasas respond.',
  {},
  async () => {
    try {
      const started = Date.now()
      const cuentas = await getJson(PRODUCTS.cuentas.path)
      return textResult({
        ok: Array.isArray(cuentas) && cuentas.length > 0,
        latencyMs: Date.now() - started,
        api: API,
        site: SITE,
        cuentas: Array.isArray(cuentas) ? cuentas.length : 0,
      })
    } catch (err) {
      return errorResult(err)
    }
  },
)

server.tool(
  'get_cuentas',
  'Latest TNA/TEA for Argentine remunerated accounts / wallets (home ranking on comparatasas.ar).',
  {
    limit: z
      .number()
      .int()
      .positive()
      .max(200)
      .optional()
      .describe('Max rows to return after sorting by TNA (default: all)'),
  },
  async ({ limit }) => {
    try {
      let rows = await getJson(PRODUCTS.cuentas.path)
      if (!Array.isArray(rows)) rows = []
      rows = [...rows].sort(
        (a, b) => (b.tna ?? b.tnaClientes ?? 0) - (a.tna ?? a.tnaClientes ?? 0),
      )
      if (limit) rows = rows.slice(0, limit)
      return textResult({
        product: 'cuentas',
        site: `${SITE}/`,
        api: `${API}${PRODUCTS.cuentas.path}`,
        count: rows.length,
        rows,
      })
    } catch (err) {
      return errorResult(err)
    }
  },
)

server.tool(
  'get_plazos_fijos',
  'Latest plazo fijo rates (ARS or USD) across banks and wallets.',
  {
    currency: z
      .enum(['ars', 'usd'])
      .default('ars')
      .describe('ars = plazos fijos pesos; usd = plazos fijos en dólares'),
  },
  async ({ currency }) => {
    try {
      const key = currency === 'usd' ? 'plazos-fijos-usd' : 'plazos-fijos'
      const meta = PRODUCTS[key]
      let rows = await getJson(meta.path)
      if (!Array.isArray(rows)) rows = []
      return textResult({
        product: key,
        currency,
        site: `${SITE}${meta.site}`,
        api: `${API}${meta.path}`,
        count: rows.length,
        rows,
      })
    } catch (err) {
      return errorResult(err)
    }
  },
)

server.tool(
  'get_crypto_yields',
  'Crypto yield APYs by exchange/wallet (rendimientos).',
  {},
  async () => {
    try {
      let rows = await getJson(PRODUCTS.crypto.path)
      if (!Array.isArray(rows)) rows = []
      return textResult({
        product: 'crypto',
        site: `${SITE}/crypto`,
        api: `${API}${PRODUCTS.crypto.path}`,
        count: rows.length,
        rows,
      })
    } catch (err) {
      return errorResult(err)
    }
  },
)

server.tool(
  'get_best',
  'Summary like the website: best remunerated account TNA and best plazo fijo ARS TNA, plus top 5.',
  {},
  async () => {
    try {
      const [cuentas, plazos] = await Promise.all([
        getJson(PRODUCTS.cuentas.path),
        getJson(PRODUCTS['plazos-fijos'].path),
      ])
      return textResult({
        site: SITE,
        api: API,
        labels: {
          bestCuenta: 'Mejor cuenta remunerada',
          bestPlazoFijo: 'Mejor plazo fijo ARS',
        },
        cuentas: summarizeBestCuentas(cuentas),
        plazosFijos: summarizeBestPlazos(plazos),
      })
    } catch (err) {
      return errorResult(err)
    }
  },
)

const transport = new StdioServerTransport()
await server.connect(transport)
