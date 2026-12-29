import { computed, nextTick, onBeforeUnmount, onMounted, ref, type Ref } from 'vue'
import {
  clipRect,
  dockBottomFor,
  GUIDE_GEOMETRY,
  overlaps,
  ringStyleFor,
  type Rect,
} from '~/lib/guide/highlight'
import {
  findGuideTargets,
  getBottomObstacle,
  getHeaderBottom,
  getTargetRect,
  getTopInset,
  getViewportScroller,
  getVisibleTargetRect,
  isFixed,
  isInFixedShell,
  isInStickyBar,
  scrollToTarget,
} from '~/lib/guide/highlight-dom'
import { emitGuideEvent, GUIDE_EVENT, revealGuideTarget } from '~/lib/guide/markers'

const PLACEMENT_INTERVAL_MS = 800
const TARGET_LOOKUP_MS = 250

interface GuideLayoutOptions {
  root: Ref<HTMLElement | undefined>
  dock: Ref<HTMLElement | undefined>
  reducedMotion: Readonly<Ref<boolean>>
}

/** Positions the guide dock and the highlight ring around page targets. */
export function useGuideLayout({ root, dock, reducedMotion }: GuideLayoutOptions) {
  const ring = ref<Rect>()
  const placement = ref<{ bottom?: number; top?: number }>({ bottom: GUIDE_GEOMETRY.dockGap })

  let highlightTarget: string | undefined
  let concealTarget: HTMLElement | undefined
  let restoreScroll: (() => void) | undefined
  let highlightFrame = 0
  let highlightElements: HTMLElement[] = []
  let highlightLookup = 0
  let obstacle = 0
  let placementTimer = 0

  function resetPlacement() {
    placement.value = { bottom: dockBottomFor(obstacle) }
  }

  function updatePlacement() {
    const element = dock.value
    if (!element || !root.value || placement.value.top !== undefined) return
    const box = element.getBoundingClientRect()
    obstacle = getBottomObstacle(box.left, box.right, root.value)
    resetPlacement()
  }

  function clearHighlight() {
    cancelAnimationFrame(highlightFrame)
    highlightFrame = 0
    highlightTarget = undefined
    ring.value = undefined
    if (concealTarget) emitGuideEvent(concealTarget, GUIDE_EVENT.conceal)
    concealTarget = undefined
    restoreScroll?.()
    restoreScroll = undefined
    if (placement.value.top !== undefined) {
      resetPlacement()
      nextTick(updatePlacement)
    }
  }

  async function setHighlight(target: string | undefined) {
    clearHighlight()
    if (!target) return
    highlightTarget = target
    const [first] = findGuideTargets(target)
    if (!first) {
      highlightTarget = undefined
      return
    }
    concealTarget = revealGuideTarget(first)
    if (concealTarget) {
      await nextTick()
      if (highlightTarget !== target) return
    }
    const elements = findGuideTargets(target)
    if (!elements.length) {
      clearHighlight()
      return
    }
    restoreScroll = scrollToTarget(elements, !reducedMotion.value)
    await nextTick()
    if (highlightTarget !== target) return
    placeAroundHighlight(elements)
    highlightElements = elements
    highlightLookup = performance.now()
    followHighlight()
  }

  function placeAroundHighlight(elements: HTMLElement[]) {
    const element = dock.value
    const rect = getTargetRect(elements)
    if (!element || !rect || !elements[0]) return
    const box = element.getBoundingClientRect()
    const baseTop = window.innerHeight - dockBottomFor(obstacle) - box.height
    const dockRect = {
      top: baseTop,
      bottom: baseTop + box.height,
      left: box.left,
      right: box.right,
    }
    const header = getHeaderBottom()
    const inset = getTopInset(elements[0])
    const fixed = isFixed(elements[0])
    const panel = fixed ? getViewportScroller(elements[0]) : undefined
    const scrollable = (!fixed || !!panel) && !isInStickyBar(elements[0])
    const remaining = panel
      ? panel.scrollHeight - panel.clientHeight - panel.scrollTop
      : document.documentElement.scrollHeight - window.innerHeight - window.scrollY
    const reachableTop = scrollable
      ? Math.max(inset + GUIDE_GEOMETRY.scrollGap, rect.top - remaining)
      : rect.top
    const height = rect.bottom - rect.top
    const finalRect = { ...rect, top: reachableTop, bottom: reachableTop + height }
    const usable = dockRect.top - Math.max(finalRect.top, inset)
    const floating = isFixed(elements[0]) && !isInFixedShell(elements[0])
    const hidden =
      overlaps(dockRect, finalRect) &&
      (floating || usable < Math.min(GUIDE_GEOMETRY.minVisibleTarget, height))
    if (hidden) placement.value = { top: header + GUIDE_GEOMETRY.dockObstacleGap }
    else updatePlacement()
  }

  function followHighlight() {
    const target = highlightTarget
    const element = dock.value
    if (!target || !element) return
    const now = performance.now()
    if (
      now - highlightLookup > TARGET_LOOKUP_MS ||
      highlightElements.some((el) => !el.isConnected)
    ) {
      highlightElements = findGuideTargets(target)
      highlightLookup = now
    }
    const elements = highlightElements
    const rect = elements.length ? getVisibleTargetRect(elements) : undefined
    if (!rect) {
      ring.value = undefined
    } else {
      const box = element.getBoundingClientRect()
      const fixed = isFixed(elements[0]!)
      const { ringPadding, ringDockGap, compactWidth } = GUIDE_GEOMETRY
      const bounds: Rect = {
        top:
          (fixed && !getViewportScroller(elements[0]!) ? 0 : getTopInset(elements[0])) +
          ringPadding,
        left: ringPadding,
        right: window.innerWidth - ringPadding,
        bottom: window.innerHeight - ringPadding,
      }
      const compact = window.innerWidth < compactWidth
      if (overlaps(rect, box) && (compact || rect.right - rect.left < window.innerWidth / 2)) {
        if (placement.value.top !== undefined) {
          bounds.top = Math.max(bounds.top, box.bottom + ringDockGap)
        } else {
          bounds.bottom = box.top - ringDockGap
        }
      }
      ring.value = clipRect(rect, bounds)
    }
    highlightFrame = requestAnimationFrame(followHighlight)
  }

  // Offsets use a transform so placing the dock never counts as a layout shift.
  const dockStyle = computed(() =>
    placement.value.top !== undefined
      ? { top: `${placement.value.top}px` }
      : { bottom: '0px', transform: `translateY(-${placement.value.bottom}px)` },
  )

  const ringStyle = computed(() => (ring.value ? ringStyleFor(ring.value) : undefined))

  onMounted(() => {
    window.addEventListener('resize', updatePlacement)
    updatePlacement()
    // Fixed page elements (simulator, survey prompt) appear without notifying.
    placementTimer = window.setInterval(() => {
      if (!document.hidden) updatePlacement()
    }, PLACEMENT_INTERVAL_MS)
  })

  onBeforeUnmount(() => {
    clearHighlight()
    window.clearInterval(placementTimer)
    window.removeEventListener('resize', updatePlacement)
  })

  return { dockStyle, ringStyle, setHighlight, clearHighlight, updatePlacement, resetPlacement }
}
