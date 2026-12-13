const softStatus = {
  success: {
    soft: 'bg-success-50 text-success-900 dark:bg-success-950/45 dark:text-success-200',
    subtle:
      'bg-success-50 text-success-900 ring ring-inset ring-success-300 dark:bg-success-950/45 dark:text-success-200 dark:ring-success-700',
    outline: 'text-success-900 ring ring-inset ring-success-400 dark:text-success-200 dark:ring-success-600',
  },
  info: {
    soft: 'bg-info-50 text-info-900 dark:bg-info-950/45 dark:text-info-200',
    subtle:
      'bg-info-50 text-info-900 ring ring-inset ring-info-300 dark:bg-info-950/45 dark:text-info-200 dark:ring-info-700',
    outline: 'text-info-900 ring ring-inset ring-info-400 dark:text-info-200 dark:ring-info-600',
  },
  warning: {
    soft: 'bg-warning-50 text-warning-950 dark:bg-warning-950/45 dark:text-warning-100',
    subtle:
      'bg-warning-50 text-warning-950 ring ring-inset ring-warning-400 dark:bg-warning-950/45 dark:text-warning-100 dark:ring-warning-600',
    outline: 'text-warning-950 ring ring-inset ring-warning-500 dark:text-warning-100 dark:ring-warning-500',
  },
  error: {
    soft: 'bg-error-50 text-error-900 dark:bg-error-950/45 dark:text-error-200',
    subtle:
      'bg-error-50 text-error-900 ring ring-inset ring-error-300 dark:bg-error-950/45 dark:text-error-200 dark:ring-error-700',
    outline: 'text-error-900 ring ring-inset ring-error-400 dark:text-error-200 dark:ring-error-600',
  },
} as const

function statusCompoundVariants(slot: 'root' | 'base') {
  return (['success', 'info', 'warning', 'error'] as const).flatMap((color) =>
    (['soft', 'subtle', 'outline'] as const).map((variant) => ({
      color,
      variant,
      class: { [slot]: softStatus[color][variant] },
    })),
  )
}

export default defineAppConfig({
  ui: {
    colors: {
      primary: 'indigo',
      secondary: 'violet',
      success: 'emerald',
      info: 'sky',
      // amber > yellow: soft/outline dejan de quedar lavados sobre fondo blanco
      warning: 'amber',
      error: 'rose',
      neutral: 'zinc',
    },
    alert: {
      compoundVariants: statusCompoundVariants('root'),
    },
    badge: {
      compoundVariants: statusCompoundVariants('base'),
    },
    table: {
      slots: {
        // Hover vive en tbody (default Nuxt UI); hay que overridearlo acá o gana elevated/50.
        tbody:
          'divide-y divide-default [&>tr]:data-[selectable=true]:hover:bg-elevated/50 [&>tr]:data-[selectable=true]:data-[selected=true]:hover:bg-primary-200 dark:[&>tr]:data-[selectable=true]:data-[selected=true]:hover:bg-primary-800/70 [&>tr]:data-[selectable=true]:focus-visible:outline-primary',
        th: 'px-2 py-2 text-sm text-highlighted text-start font-semibold whitespace-nowrap [&:has([role=checkbox])]:pe-0',
        td: 'px-2 py-1.5 text-sm text-muted whitespace-nowrap [&:has([role=checkbox])]:pe-0',
        tr: 'data-[selected=true]:bg-primary-100 dark:data-[selected=true]:bg-primary-900/55 data-[selectable=true]:cursor-pointer transition-colors',
      },
    },
  },
})
