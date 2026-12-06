export interface CuentasBilleterasNavTab {
  to: string
  label: string
  icon: `i-lucide-${string}`
}

/** Orden canónico (tabs y búsqueda): ranking → gráficos. */
export const cuentasBilleterasNavTabs: CuentasBilleterasNavTab[] = [
  { to: '/cuentas-billeteras', label: 'Cuentas y billeteras', icon: 'i-lucide-wallet' },
  {
    to: '/cuentas-billeteras/graficos',
    label: 'Gráficos',
    icon: 'i-lucide-chart-column',
  },
]
