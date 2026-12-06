# comparatasas

CLI + MCP oficial para [Compara Tasas](https://comparatasas.ar).

Los datos salen de [ArgentinaDatos](https://api.argentinadatos.com) (la misma API que usa el sitio).

## Uso

```bash
npx -y comparatasas@1.0.0 ayuda
npx -y comparatasas@1.0.0 cuentas
npx -y comparatasas@1.0.0 plazos-fijos
npx -y comparatasas@1.0.0 plazos-fijos-usd
npx -y comparatasas@1.0.0 crypto
npx -y comparatasas@1.0.0 mejor
npx -y comparatasas@1.0.0 salud --json
```

Flags útiles: `--json`, `--limit 10`, `--entidad galicia`.

## MCP

```bash
npx -y comparatasas@1.0.0 mcp
```

Herramientas: `get_best`, `get_cuentas`, `get_plazos_fijos`, `get_crypto_yields`, `get_health`.

Config típica (Cursor / Claude Desktop):

```json
{
  "mcpServers": {
    "comparatasas": {
      "command": "npx",
      "args": ["-y", "comparatasas@1.0.0", "mcp"]
    }
  }
}
```

## Local (monorepo)

```bash
pnpm --filter comparatasas smoke
pnpm cli cuentas
```

## Publish

Tag: `comparatasas-cli-v1.0.0` → workflow Trusted Publisher OIDC.
