/**
 * Anchors of the "Datos Abiertos" dashboard, shared by the sidebar and the scroll-spy.
 */
export interface OpenDataNavItem {
  id: string
  label: string
  icon: string
  /** Shown only while its section is rendered. */
  optional?: boolean
}

export const OPEN_DATA_GUIDE_ID = 'carpincho'

export interface OpenDataNavGroup {
  label?: string
  items: OpenDataNavItem[]
}

export const OPEN_DATA_NAV: readonly OpenDataNavGroup[] = [
  { items: [{ id: 'resumen', label: 'Resumen', icon: 'i-lucide-layout-dashboard' }] },
  {
    label: 'Visitas',
    items: [
      { id: 'visitas-por-dia', label: 'Por día', icon: 'i-lucide-chart-line' },
      { id: 'visitas-por-mes', label: 'Usuarios por mes', icon: 'i-lucide-calendar-range' },
      { id: 'visitas-secciones', label: 'Secciones', icon: 'i-lucide-layout-grid' },
      { id: 'visitas-dispositivos', label: 'Dispositivos', icon: 'i-lucide-smartphone' },
      { id: 'visitas-canales', label: 'Canales', icon: 'i-lucide-signpost' },
      { id: 'visitas-nuevos', label: 'Nuevos y recurrentes', icon: 'i-lucide-user-check' },
      { id: 'visitas-geografia', label: 'Países y provincias', icon: 'i-lucide-map-pin' },
      { id: 'visitas-horas', label: 'Por hora', icon: 'i-lucide-clock' },
      { id: 'visitas-sistemas', label: 'Sistemas operativos', icon: 'i-lucide-monitor-smartphone' },
      { id: 'visitas-entrada', label: 'Páginas de entrada', icon: 'i-lucide-log-in' },
      { id: 'visitas-paginas', label: 'Páginas', icon: 'i-lucide-file-text' },
      { id: OPEN_DATA_GUIDE_ID, label: 'El carpincho', icon: 'i-lucide-paw-print', optional: true },
    ],
  },
  {
    label: 'Clics salientes',
    items: [
      { id: 'clics-por-dia', label: 'Por día', icon: 'i-lucide-chart-column' },
      { id: 'clics-por-seccion', label: 'Por sección', icon: 'i-lucide-layout-list' },
      { id: 'clics-proveedores', label: 'Proveedores', icon: 'i-lucide-building-2' },
      { id: 'clics-evolucion', label: 'Evolución por proveedor', icon: 'i-lucide-chart-spline' },
    ],
  },
  {
    label: 'Datos',
    items: [
      { id: 'datos', label: 'Descargar datos', icon: 'i-lucide-download' },
      { id: 'como-leer', label: 'Cómo leer estos datos', icon: 'i-lucide-info' },
    ],
  },
]

/** Nav groups without the optional entries that are not in `shown`. */
export function visibleOpenDataNav(shown: readonly string[]): OpenDataNavGroup[] {
  return OPEN_DATA_NAV.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.optional || shown.includes(item.id)),
  })).filter((group) => group.items.length > 0)
}

export const OPEN_DATA_NAV_IDS: readonly string[] = OPEN_DATA_NAV.flatMap((group) =>
  group.items.map((item) => item.id),
)

/**
 * Active anchor for the scroll-spy: the last section whose top has passed the reading line
 * (`offset` px from the top of the scroll area), in document order. At the end of the scroll
 * the last sections can never reach the reading line, so the last one wins.
 */
export function activeNavId(
  tops: ReadonlyArray<{ id: string; top: number }>,
  offset: number,
  atEnd = false,
): string | undefined {
  if (atEnd && tops.length) return tops.at(-1)!.id
  let active = tops[0]?.id
  for (const { id, top } of tops) {
    if (top - offset <= 0) active = id
    else break
  }
  return active
}
