export interface UsdNavTab {
  to: string
  label: string
  icon: `i-lucide-${string}`
}

/** Orden canónico (tabs y búsqueda): inversiones → plazos fijos. */
export const usdNavTabs: UsdNavTab[] = [
  { to: '/usd', label: 'Cuentas y fondos', icon: 'i-lucide-dollar-sign' },
  {
    to: '/usd/plazos-fijos',
    label: 'Plazos fijos',
    icon: 'i-lucide-clock',
  },
]
