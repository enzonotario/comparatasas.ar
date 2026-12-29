/** DOM attributes and events shared by the guide and the pages it explains. */
export const GUIDE_ATTR = {
  target: 'data-guide',
  note: 'data-guide-note',
  value: 'data-guide-value',
  /** Stable ancestor that receives reveal and conceal events. */
  scope: 'data-guide-scope',
  /** Target that must be revealed before it can be highlighted. */
  reveal: 'data-guide-reveal',
  /** Sticky bar that targets below it must clear. */
  sticky: 'data-guide-sticky',
  /** Scrolling table with a sticky header; its horizontal scroll is restored afterwards. */
  scroller: 'data-guide-scroller',
  /** Panel, or its container, that scrolls vertically instead of the page on desktop dashboards. */
  viewport: 'data-guide-viewport',
} as const

export const GUIDE_EVENT = {
  reveal: 'guide-reveal',
  conceal: 'guide-conceal',
} as const

export function emitGuideEvent(
  element: HTMLElement,
  type: (typeof GUIDE_EVENT)[keyof typeof GUIDE_EVENT],
) {
  element.dispatchEvent(new CustomEvent(type, { bubbles: true }))
}

/** Reveal `target` if needed and return the element to conceal later. */
export function revealGuideTarget(target: HTMLElement): HTMLElement | undefined {
  if (!target.hasAttribute(GUIDE_ATTR.reveal)) return undefined
  // Listen on a stable ancestor: revealing may replace `target`.
  const scope = target.closest<HTMLElement>(`[${GUIDE_ATTR.scope}]`) ?? target
  emitGuideEvent(target, GUIDE_EVENT.reveal)
  return scope
}

/** Bindings for a component whose target the guide can reveal. */
export function guideRevealBindings(
  target: string | undefined,
  handlers: { reveal: () => void; conceal: () => void },
) {
  if (!target) return { scope: {}, scopeEvents: {}, reveal: {} }
  return {
    scope: { [GUIDE_ATTR.scope]: '' },
    scopeEvents: { [GUIDE_EVENT.reveal]: handlers.reveal, [GUIDE_EVENT.conceal]: handlers.conceal },
    reveal: { [GUIDE_ATTR.reveal]: '' },
  }
}
