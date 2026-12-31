import { categoryIconUrl } from '~/lib/category-icon-url'
import { cuentasBilleterasNavTabs } from '~/lib/cuentas-billeteras-nav'
import { hipotecariosUVANavTabs } from '~/lib/hipotecarios-uva-nav'
import { plazosFijosNavTabs } from '~/lib/plazos-fijos-nav'
import { prestamosPersonalesNavTabs } from '~/lib/prestamos-personales-nav'
import { usdNavTabs } from '~/lib/usd-nav'

export interface NavigationSubPage {
  to: string
  label: string
  icon?: string
}

export interface NavigationPage {
  to: string
  label: string
  icon: string
  image: string
  /** Agrupa opciones en el panel de subnavegación (desktop/mobile). */
  group?: string
  /** Chip opcional junto al label (p. ej. Nuevo / Mejorado). */
  badge?: {
    label: string
    color?: 'primary' | 'secondary' | 'success' | 'info' | 'warning' | 'error' | 'neutral'
  }
  /**
   * Pestañas con ruta propia. Se incluyen en la navegación anterior/siguiente
   * para que el recorrido respete el orden de las tabs de la sección.
   */
  subPages?: NavigationSubPage[]
}

function navigationSubPages(
  parentTo: string,
  tabs: Array<{ to: string; label: string; icon?: string }>,
): NavigationSubPage[] {
  return tabs
    .filter((tab) => tab.to.replace(/\/$/, '') !== parentTo.replace(/\/$/, ''))
    .map((tab) => ({ to: tab.to, label: tab.label, icon: tab.icon }))
}

export interface NavigationPageGroup {
  id: string
  label: string
  pages: NavigationPage[]
}

export interface NavigationCategory {
  id: string
  label: string
  ariaLabel: string
  icon: string | 'flag-ars' | 'flag-usd' | 'bitcoin' | 'bank'
  pages: NavigationPage[]
}

function slugifyGroupLabel(label: string): string {
  return label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export function groupNavigationPages(pages: NavigationPage[]): NavigationPageGroup[] {
  const groups: NavigationPageGroup[] = []
  const byLabel = new Map<string, NavigationPageGroup>()

  for (const page of pages) {
    const label = page.group?.trim() || 'Otros'
    let group = byLabel.get(label)
    if (!group) {
      group = { id: slugifyGroupLabel(label), label, pages: [] }
      byLabel.set(label, group)
      groups.push(group)
    }
    group.pages.push(page)
  }

  return groups
}

function getPagePath(to: string): string {
  const i = to.indexOf('?')
  return i === -1 ? to : to.slice(0, i)
}

function getPageQuery(to: string): URLSearchParams {
  const i = to.indexOf('?')
  return new URLSearchParams(i === -1 ? '' : to.slice(i + 1))
}

function normalizeNavigationAlias(path: string): string {
  const trimmed = path.replace(/\/$/, '') || '/'
  if (trimmed === '/cuentas-billeteras/graficos') return '/cuentas-billeteras'
  if (trimmed.startsWith('/plazos-fijos/')) return '/plazos-fijos'
  if (trimmed.startsWith('/usd/')) return '/usd'
  if (trimmed.startsWith('/creditos-hipotecarios-uva/')) return '/creditos-hipotecarios-uva'
  if (trimmed.startsWith('/prestamos-personales/')) return '/prestamos-personales'
  if (trimmed.startsWith('/comisiones-brokers/')) return '/comisiones-brokers'
  if (trimmed === '/fondos' || trimmed.startsWith('/fondos/')) return '/fondos'
  if (trimmed.startsWith('/entidades/')) return '/entidades'
  return trimmed
}

export const useNavigationPages = () => {
  const route = useRoute()
  const iconVersions =
    (useRuntimeConfig().public.categoryIconVersions as Record<string, string> | undefined) ?? {}
  const categoryIcon = (file: string) => categoryIconUrl(file, iconVersions[file])

  // Normaliza: sin barra final; '/' → '/cuentas-billeteras'
  const normalizeRoute = (routePath: string): string => {
    const aliased = normalizeNavigationAlias(routePath)
    return aliased === '/' ? '/cuentas-billeteras' : aliased
  }

  const isPageActive = (page: NavigationPage): boolean => {
    const normalizedPath = normalizeRoute(route.path)
    const pagePath = normalizeRoute(getPagePath(page.to))
    if (pagePath !== normalizedPath) return false

    // /cauciones vive en ARS y USD: el query `moneda` distingue la entrada activa.
    if (pagePath === '/cauciones') {
      const pageMoneda = getPageQuery(page.to).get('moneda') === 'usd' ? 'usd' : 'ars'
      const routeMoneda = route.query.moneda === 'usd' ? 'usd' : 'ars'
      return pageMoneda === routeMoneda
    }

    return true
  }

  const categories: NavigationCategory[] = [
    {
      id: 'ars',
      label: 'ARS',
      ariaLabel:
        'ARS — comparadores en pesos: cuentas y billeteras, plazos fijos, FCI, contado vs cuotas, LECAPs, cauciones, bonos CER, créditos hipotecarios UVA, préstamos personales y comisiones',
      icon: 'flag-ars',
      pages: [
        {
          to: '/cuentas-billeteras',
          label: 'Cuentas y Billeteras',
          icon: 'i-lucide-wallet',
          image: categoryIcon('wallet.png'),
          group: 'Inversión',
          subPages: navigationSubPages('/cuentas-billeteras', cuentasBilleterasNavTabs),
        },
        {
          to: '/plazos-fijos',
          label: 'Plazos Fijos',
          icon: 'i-lucide-clock',
          image: categoryIcon('safe.png'),
          group: 'Inversión',
          subPages: navigationSubPages('/plazos-fijos', plazosFijosNavTabs),
        },
        {
          to: '/criptopesos',
          label: 'Criptopesos',
          icon: 'i-lucide-coins',
          image: categoryIcon('criptopesos.png'),
          group: 'Inversión',
        },
        {
          to: '/fondos',
          label: 'Fondos (FCI)',
          icon: 'i-lucide-chart-pie',
          image: categoryIcon('fondos.png'),
          group: 'Inversión',
        },
        {
          to: '/fal',
          label: 'FAL',
          icon: 'i-lucide-shield-check',
          image: categoryIcon('fal.png'),
          group: 'Inversión',
          badge: { label: 'Nuevo', color: 'primary' },
        },
        {
          to: '/cauciones',
          label: 'Cauciones',
          icon: 'i-lucide-handshake',
          image: categoryIcon('cauciones.png'),
          group: 'Mercado',
          badge: { label: 'Nuevo', color: 'primary' },
        },
        {
          to: '/lecaps',
          label: 'LECAPs y BONCAPs',
          icon: 'i-lucide-banknote',
          image: categoryIcon('letras.png'),
          group: 'Mercado',
          badge: { label: 'Mejorado', color: 'info' },
        },
        {
          to: '/bonos-cer',
          label: 'Bonos CER',
          icon: 'i-lucide-trending-up',
          image: categoryIcon('bonos-cer.png'),
          group: 'Mercado',
        },
        {
          to: '/creditos-hipotecarios-uva',
          label: 'Créditos Hipotecarios UVA',
          icon: 'i-lucide-home',
          image: categoryIcon('credito-hipotecario.png'),
          group: 'Crédito',
          subPages: navigationSubPages('/creditos-hipotecarios-uva', hipotecariosUVANavTabs),
        },
        {
          to: '/prestamos-personales',
          label: 'Préstamos Personales',
          icon: 'i-lucide-banknote',
          image: categoryIcon('credito-personal.png'),
          group: 'Crédito',
          subPages: navigationSubPages('/prestamos-personales', prestamosPersonalesNavTabs),
        },
        {
          to: '/comisiones-bancarias',
          label: 'Comisiones bancarias',
          icon: 'i-lucide-landmark',
          image: categoryIcon('costos.png'),
          group: 'Costos y herramientas',
          badge: { label: 'Nuevo', color: 'primary' },
        },
        {
          to: '/comisiones-cobro',
          label: 'Comisiones de cobro',
          icon: 'i-lucide-receipt',
          image: categoryIcon('cobros.png'),
          group: 'Costos y herramientas',
        },
        {
          to: '/comisiones-brokers',
          label: 'Comisiones de brokers',
          icon: 'i-lucide-briefcase-business',
          image: categoryIcon('brokers.png'),
          group: 'Costos y herramientas',
        },
        {
          to: '/contado-cuotas',
          label: 'Contado vs Cuotas',
          icon: 'i-lucide-credit-card',
          image: categoryIcon('cuotas.png'),
          group: 'Costos y herramientas',
        },
      ],
    },
    {
      id: 'usd',
      label: 'USD',
      ariaLabel: 'USD — comparadores en dólares estadounidenses',
      icon: 'flag-usd',
      pages: [
        {
          to: '/usd',
          label: 'Inversiones en USD',
          icon: 'i-lucide-dollar-sign',
          image: categoryIcon('dolar.png'),
          group: 'USD',
          subPages: navigationSubPages('/usd', usdNavTabs),
        },
        {
          to: '/cauciones?moneda=usd',
          label: 'Cauciones',
          icon: 'i-lucide-handshake',
          image: categoryIcon('usa.png'),
          group: 'USD',
          badge: { label: 'Nuevo', color: 'primary' },
        },
        {
          to: '/remesas',
          label: 'Remesas',
          icon: 'i-lucide-send',
          image: categoryIcon('dolar-baja.png'),
          group: 'USD',
        },
      ],
    },
    {
      id: 'crypto',
      label: 'Criptos',
      ariaLabel: 'Criptos — comparador de criptomonedas',
      icon: 'bitcoin',
      pages: [
        {
          to: '/criptomonedas',
          label: 'Criptomonedas',
          icon: 'i-lucide-bitcoin',
          image: categoryIcon('bitcoin.png'),
        },
      ],
    },
    {
      id: 'entidades',
      label: 'Entidades',
      ariaLabel: 'Entidades — bancos, billeteras y brokers con todos sus productos',
      icon: 'bank',
      pages: [
        {
          to: '/entidades',
          label: 'Entidades',
          icon: 'i-lucide-landmark',
          image: categoryIcon('ahorro.png'),
        },
      ],
    },
  ]

  // Páginas planas para compatibilidad con código existente
  const pages: NavigationPage[] = categories.flatMap((category) => category.pages)

  // Recorrido completo: cada página seguida por sus tabs/sub-páginas propias.
  const navigationSequence: NavigationPage[] = categories.flatMap((category) =>
    category.pages.flatMap((page) => [
      page,
      ...(page.subPages ?? []).map((subPage) => ({
        to: subPage.to,
        label: subPage.label,
        icon: subPage.icon ?? page.icon,
        image: page.image,
        group: page.group,
      })),
    ]),
  )

  const isExactPageActive = (page: NavigationPage): boolean => {
    const pagePath = getPagePath(page.to).replace(/\/$/, '') || '/'
    const routePath = route.path.replace(/\/$/, '') || '/'
    if (pagePath !== routePath) return false

    // /cauciones vive en ARS y USD: el query `moneda` distingue la entrada activa.
    if (pagePath === '/cauciones') {
      const pageMoneda = getPageQuery(page.to).get('moneda') === 'usd' ? 'usd' : 'ars'
      const routeMoneda = route.query.moneda === 'usd' ? 'usd' : 'ars'
      return pageMoneda === routeMoneda
    }

    return true
  }

  const getSequenceIndex = (): number => {
    const exactIndex = navigationSequence.findIndex((page) => isExactPageActive(page))
    if (exactIndex !== -1) return exactIndex

    // Fallback para sub-páginas sin tabs propios (p. ej. /fondos/[nombre]):
    // navegar desde la página principal que las contiene.
    const parentPage = pages.find((page) => isPageActive(page))
    if (!parentPage) return -1

    return navigationSequence.findIndex((page) => page.to === parentPage.to)
  }

  const getCurrentCategory = (): NavigationCategory | null => {
    return categories.find((category) => category.pages.some((page) => isPageActive(page))) ?? null
  }

  const getCurrentPage = (): NavigationPage | null => {
    return pages.find((page) => isPageActive(page)) ?? null
  }

  const getCategoryByRoute = (routePath: string): NavigationCategory | null => {
    // Prefer active page (incluye query moneda en /cauciones); fallback por path.
    const active = getCurrentCategory()
    if (active && normalizeRoute(route.path) === normalizeRoute(routePath)) {
      return active
    }
    const normalizedPath = normalizeRoute(routePath)
    return (
      categories.find((category) =>
        category.pages.some((page) => normalizeRoute(getPagePath(page.to)) === normalizedPath),
      ) ?? null
    )
  }

  const getCurrentIndex = () => {
    return pages.findIndex((page) => isPageActive(page))
  }

  const getPreviousPage = (): NavigationPage | null => {
    const currentIndex = getSequenceIndex()
    if (currentIndex <= 0) return null

    return navigationSequence[currentIndex - 1] ?? null
  }

  const getNextPage = (): NavigationPage | null => {
    const currentIndex = getSequenceIndex()
    if (currentIndex === -1 || currentIndex >= navigationSequence.length - 1) return null

    return navigationSequence[currentIndex + 1] ?? null
  }

  const isActive = (page: NavigationPage): boolean => isPageActive(page)

  const isCategoryActive = (category: NavigationCategory, currentRoute: string): boolean => {
    if (normalizeRoute(currentRoute) === normalizeRoute(route.path)) {
      return category.pages.some((page) => isPageActive(page))
    }
    const normalizedRoute = normalizeRoute(currentRoute)
    return category.pages.some((page) => normalizeRoute(getPagePath(page.to)) === normalizedRoute)
  }

  return {
    categories,
    pages,
    getCurrentCategory,
    getCurrentPage,
    getCategoryByRoute,
    getCurrentIndex,
    getPreviousPage,
    getNextPage,
    isActive,
    isCategoryActive,
  }
}
