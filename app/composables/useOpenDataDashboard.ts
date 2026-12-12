import { activeNavId, OPEN_DATA_NAV_IDS } from '~/lib/open-data-dashboard'

/** Active anchor of the dashboard, shared between the page (scroll-spy) and the sidebar. */
export function useOpenDataActiveSection() {
  return useState<string>('open-data-active-section', () => OPEN_DATA_NAV_IDS[0]!)
}

/**
 * Anchor picked from the sidebar. It stays active while the smooth scroll runs, and when the
 * target cannot reach the reading line (end of the page), until the user scrolls by hand.
 */
let pinned: string | undefined

/** Scrolls the dashboard panel (or the window on mobile) to an anchor. */
export function scrollToOpenDataSection(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  pinned = id
  useOpenDataActiveSection().value = id
}

const READING_LINE = 140

/** Whether the dashboard scroll (the panel on desktop, the window on mobile) is at its end. */
function scrolledToEnd(): boolean {
  const panel = document.getElementById(OPEN_DATA_NAV_IDS[0]!)?.parentElement
  if (panel && panel.scrollHeight > panel.clientHeight + 1) {
    return panel.scrollTop + panel.clientHeight >= panel.scrollHeight - 2
  }
  const root = document.documentElement
  return window.scrollY + window.innerHeight >= root.scrollHeight - 2
}

const MANUAL_SCROLL_EVENTS = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const

/**
 * Scroll-spy over `OPEN_DATA_NAV_IDS`. Listens on the capture phase so it works both when
 * the panel scrolls (desktop) and when the window scrolls (mobile).
 */
export function useOpenDataScrollSpy() {
  const active = useOpenDataActiveSection()
  let frame = 0

  function update() {
    frame = 0
    if (pinned) return
    const tops = OPEN_DATA_NAV_IDS.flatMap((id) => {
      const element = document.getElementById(id)
      return element ? [{ id, top: element.getBoundingClientRect().top }] : []
    })
    const next = activeNavId(tops, READING_LINE, scrolledToEnd())
    if (next) active.value = next
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(update)
  }

  function unpin() {
    pinned = undefined
  }

  onMounted(() => {
    for (const type of MANUAL_SCROLL_EVENTS) {
      window.addEventListener(type, unpin, { capture: true, passive: true })
    }
    document.addEventListener('scroll', schedule, { capture: true, passive: true })
    window.addEventListener('resize', schedule, { passive: true })
    schedule()
  })
  onBeforeUnmount(() => {
    pinned = undefined
    for (const type of MANUAL_SCROLL_EVENTS) {
      window.removeEventListener(type, unpin, { capture: true })
    }
    document.removeEventListener('scroll', schedule, { capture: true })
    window.removeEventListener('resize', schedule)
    if (frame) cancelAnimationFrame(frame)
  })

  return { refresh: schedule }
}
