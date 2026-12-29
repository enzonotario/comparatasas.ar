import { clipRect, scrollTopForTarget, unionTargetRects, type Rect } from './highlight'
import { GUIDE_ATTR } from './markers'

function toRect(rect: DOMRect): Rect {
  return { top: rect.top, left: rect.left, right: rect.right, bottom: rect.bottom }
}

function byAttribute(name: string, value: string): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>(`[${name}="${CSS.escape(value)}"]`))
}

/** Visible elements marked with this `data-guide`, widened to their table cell. */
export function findGuideTargets(target: string): HTMLElement[] {
  const found = new Set<HTMLElement>()
  for (const element of byAttribute(GUIDE_ATTR.target, target)) {
    const box = element.closest<HTMLElement>('th, td') ?? element
    const rect = box.getBoundingClientRect()
    if (rect.width > 0 && rect.height > 0) found.add(box)
  }
  return [...found]
}

export function readGuideNote(key: string): string | undefined {
  return byAttribute(GUIDE_ATTR.note, key)
    .map((element) => element.getAttribute(GUIDE_ATTR.value)?.trim())
    .find(Boolean)
}

export function getTargetRect(elements: HTMLElement[]): Rect | undefined {
  const connected = elements.filter((el) => el.isConnected)
  const rects = connected.map((el) => toRect(el.getBoundingClientRect()))
  const rect = unionTargetRects(rects)
  const first = connected[0]
  // A sticky table header stays put while its rows scroll underneath.
  if (rect && first?.tagName === 'TH' && rects.length > 1) {
    const scroller = first.closest<HTMLElement>(`[${GUIDE_ATTR.scroller}]`)
    if (scroller && scroller.scrollTop > 0) {
      const box = scroller.getBoundingClientRect()
      const bottom = Math.min(box.bottom, Math.max(...rects.map((r) => r.bottom)))
      return { ...rect, bottom: Math.max(rect.bottom, bottom) }
    }
  }
  return rect
}

export function isFixed(element: HTMLElement): boolean {
  for (let node: HTMLElement | null = element; node; node = node.parentElement) {
    if (getComputedStyle(node).position === 'fixed') return true
  }
  return false
}

/** Whether a fixed ancestor is a whole page shell, such as a dashboard layout. */
export function isInFixedShell(element: HTMLElement): boolean {
  for (let node: HTMLElement | null = element; node; node = node.parentElement) {
    if (getComputedStyle(node).position !== 'fixed') continue
    const box = node.getBoundingClientRect()
    return box.width >= window.innerWidth * 0.8 && box.height >= window.innerHeight * 0.8
  }
  return false
}

/** Bottom edge of the fixed header and any sticky bar right below it. */
export function getHeaderBottom(): number {
  const header = document.querySelector<HTMLElement>('header')
  let bottom = header ? Math.max(0, header.getBoundingClientRect().bottom) : 64
  const next = header?.nextElementSibling as HTMLElement | null | undefined
  if (next && getComputedStyle(next).position === 'sticky') {
    bottom = Math.max(bottom, bottom + next.offsetHeight)
  }
  return bottom
}

/** Marked panel that scrolls `target` vertically, when it is scrolling. */
export function getViewportScroller(target: HTMLElement): HTMLElement | undefined {
  const panel = target.parentElement?.closest<HTMLElement>(`[${GUIDE_ATTR.viewport}]`)
  if (!panel) return undefined
  let found: HTMLElement | undefined
  for (let node = target.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node)
    if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight) {
      found = node
    }
    if (node === panel) break
  }
  return found
}

/** Bottom edge of the header plus any marked sticky bar above the target. */
export function getTopInset(target?: HTMLElement): number {
  let bottom = getHeaderBottom()
  if (!target) return bottom
  const panel = getViewportScroller(target)
  if (panel) bottom = Math.max(bottom, panel.getBoundingClientRect().top)
  for (const bar of document.querySelectorAll<HTMLElement>(`[${GUIDE_ATTR.sticky}]`)) {
    if (bar.contains(target)) continue
    const style = getComputedStyle(bar)
    if (style.position !== 'sticky') continue
    bottom = Math.max(bottom, (parseFloat(style.top) || 0) + bar.offsetHeight)
  }
  return bottom
}

/** Whether the target sits inside a marked sticky bar. */
export function isInStickyBar(target: HTMLElement): boolean {
  const bar = target.closest<HTMLElement>(`[${GUIDE_ATTR.sticky}]`)
  return !!bar && getComputedStyle(bar).position === 'sticky'
}

function horizontalScrollers(element: HTMLElement): HTMLElement[] {
  const scrollers: HTMLElement[] = []
  for (
    let node = element.parentElement;
    node && node !== document.body;
    node = node.parentElement
  ) {
    const { overflowX } = getComputedStyle(node)
    if ((overflowX === 'auto' || overflowX === 'scroll') && node.scrollWidth > node.clientWidth) {
      scrollers.push(node)
    }
  }
  return scrollers
}

/** Target rect limited horizontally by its scrolling containers. */
export function getVisibleTargetRect(elements: HTMLElement[]): Rect | undefined {
  const rect = getTargetRect(elements)
  if (!rect || !elements[0]) return undefined
  const bounds = { ...rect, left: 0, right: window.innerWidth }
  for (const scroller of horizontalScrollers(elements[0])) {
    const box = scroller.getBoundingClientRect()
    bounds.left = Math.max(bounds.left, box.left)
    bounds.right = Math.min(bounds.right, box.right)
  }
  return clipRect(rect, bounds)
}

/**
 * Bring a target into view. Returns a function that undoes the horizontal
 * scroll of a marked scroller, when one was needed.
 */
export function scrollToTarget(elements: HTMLElement[], smooth: boolean): (() => void) | undefined {
  const first = elements[0]
  const rect = getTargetRect(elements)
  if (!first || !rect || isInStickyBar(first)) return
  const fixed = isFixed(first)
  if (fixed && !isInFixedShell(first)) return
  const behavior: ScrollBehavior = smooth ? 'smooth' : 'instant'
  const panel = fixed ? getViewportScroller(first) : undefined
  if (panel) {
    panel.scrollTo({
      top: scrollTopForTarget(rect.top, panel.scrollTop, getTopInset(first)),
      behavior,
    })
  } else if (!fixed) {
    window.scrollTo({
      top: scrollTopForTarget(rect.top, window.scrollY, getTopInset(first)),
      behavior,
    })
  }
  const scroller = horizontalScrollers(first)[0]
  if (scroller) {
    const box = scroller.getBoundingClientRect()
    if (rect.left < box.left || rect.right > box.right) {
      const offset = rect.left - box.left - (box.width - (rect.right - rect.left)) / 2
      const previous = scroller.scrollLeft
      scroller.scrollTo({ left: previous + offset, behavior })
      if (scroller.hasAttribute(GUIDE_ATTR.scroller)) {
        return () => scroller.scrollTo({ left: previous, behavior })
      }
    }
  }
}

/**
 * Height taken at the bottom of a horizontal band by fixed page elements
 * (floating buttons, the Opina prompt), so the guide can sit above them.
 */
export function getBottomObstacle(left: number, right: number, ignore: HTMLElement): number {
  const width = window.innerWidth
  const height = window.innerHeight
  const limit = height * 0.55
  let top = height
  const xs = [left + 8, (left + right) / 2, right - 8].map((x) =>
    Math.min(width - 1, Math.max(0, x)),
  )
  const probe = Math.min(180, height * 0.3)
  for (const x of xs) {
    for (const y of [height - 8, height - 30, height - 60]) {
      for (const element of document.elementsFromPoint(x, y)) {
        if (ignore.contains(element)) continue
        if (element.id === 'opina-root') {
          // Closed shadow root: measure it by probing upwards.
          let y2 = y
          while (y2 > height - limit && document.elementFromPoint(x, y2 - 12) === element) y2 -= 12
          top = Math.min(top, y2 - 12)
          break
        }
        const fixed = findFixedAncestor(element as HTMLElement)
        if (!fixed) continue
        const box = fixed.getBoundingClientRect()
        if (box.height < probe && box.top > height - probe) top = Math.min(top, box.top)
        break
      }
    }
  }
  return height - top
}

function findFixedAncestor(element: HTMLElement): HTMLElement | undefined {
  for (
    let node: HTMLElement | null = element;
    node && node !== document.body;
    node = node.parentElement
  ) {
    if (!(node instanceof HTMLElement)) continue
    if (getComputedStyle(node).position === 'fixed') return node
  }
  return undefined
}
