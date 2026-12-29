<script setup lang="ts">
import { useAnalytics } from '~/composables/useAnalytics'
import { clipRect, overlaps, type Rect } from '~/lib/guide/highlight'
import {
  findGuideTargets,
  getBottomObstacle,
  getHeaderBottom,
  getTargetRect,
  getVisibleTargetRect,
  isFixed,
  readGuideNote,
  scrollToTarget,
} from '~/lib/guide/highlight-dom'
import type { MascotScene } from '~/lib/guide/mascot-scene'
import { createGuidePlayback, type GuidePlayback } from '~/lib/guide/playback'
import {
  estimateTimeline,
  mouthOpenAt,
  stepIndexAt,
  timelineMismatches,
  type GuideTimeline,
} from '~/lib/guide/timeline'
import { GUIDE_MODEL_URL, type Guide } from '~/lib/guide/types'
import { getGuideAudioUrl, loadGuideTimeline } from '~/lib/guide/voice'

const props = defineProps<{ guide: Guide }>()

const DISMISSED_KEY = 'page-guide:invitation-dismissed'
const COMPACT_WIDTH = 768
const LOGO = '/assets/logo.png'

const { trackGuide } = useAnalytics()
const reducedMotion = usePreferredReducedMotion()
const isCalm = computed(() => reducedMotion.value === 'reduce')

const rootRef = ref<HTMLElement>()
const launcherRef = ref<HTMLButtonElement>()
const dockRef = ref<HTMLElement>()
const stageRef = ref<HTMLElement>()
const audioRef = ref<HTMLAudioElement>()
const pauseRef = ref<{ $el?: HTMLElement }>()

const isOpen = ref(false)
const invitationDismissed = ref(readDismissed())
const paused = ref(false)
const finished = ref(false)
const muted = ref(false)
const stepIndex = ref(0)
const spokenWords = ref(0)
const liveNote = ref<string>()
const ring = ref<Rect>()
const stageState = ref<'loading' | 'ready' | 'fallback'>('loading')
const placement = ref<{ bottom?: number; top?: number }>({ bottom: 16 })

const audioUrl = getGuideAudioUrl(props.guide.route)
const step = computed(() => props.guide.steps[stepIndex.value]!)
const subtitle = computed(() => step.value.text.split(/\s+/))
const isLast = computed(() => stepIndex.value === props.guide.steps.length - 1)

type Timeline = Pick<GuideTimeline, 'duration' | 'steps'> & { mouth?: GuideTimeline['mouth'] }
let timeline: Timeline = estimateTimeline(props.guide)
let voiceMatches = true
let playback: GuidePlayback | undefined
let scene: MascotScene | undefined
let sceneLoading: AbortController | undefined
let session = 0
let highlightTarget: string | undefined
let concealTarget: HTMLElement | undefined
let highlightFrame = 0
let obstacle = 0
let placementTimer = 0

function readDismissed() {
  try {
    return localStorage.getItem(DISMISSED_KEY) === '1'
  } catch {
    return false
  }
}

function hideInvitation() {
  invitationDismissed.value = true
  try {
    localStorage.setItem(DISMISSED_KEY, '1')
  } catch {
    /* storage unavailable */
  }
}

function dismissInvitation() {
  hideInvitation()
  trackGuide({ action: 'dismiss', route: props.guide.route })
  launcherRef.value?.focus()
}

async function prepareTimeline() {
  try {
    const recorded = await loadGuideTimeline(props.guide.route)
    if (!recorded) {
      voiceMatches = false
      return
    }
    if (timelineMismatches(props.guide, recorded).length) {
      voiceMatches = false
      return
    }
    timeline = recorded
  } catch {
    // Keep the estimated timeline.
    voiceMatches = false
  }
}

function open() {
  if (isOpen.value) return
  isOpen.value = true
  finished.value = false
  paused.value = false
  stepIndex.value = 0
  spokenWords.value = 0
  hideInvitation()
  const current = ++session

  const audio = voiceMatches ? audioRef.value : undefined
  if (!audio) trackFallback('audio')
  if (audio) audio.muted = muted.value
  playback = createGuidePlayback({
    audio,
    getDuration: () => timeline.duration,
    onTick,
    onEnd: finish,
    onFallback: () => trackFallback('audio'),
    onExternalPause: setPaused,
  })
  // Synchronous, inside the click handler: iOS rejects deferred playback.
  playback.start()
  enterStep(0)
  trackGuide({ action: 'open', route: props.guide.route })

  nextTick(() => {
    if (current !== session) return
    updatePlacement()
    pauseRef.value?.$el?.focus({ preventScroll: true })
    void loadScene(current)
  })
}

function trackFallback(kind: 'audio' | '3d') {
  trackGuide({ action: 'fallback', route: props.guide.route, fallback: kind })
}

async function loadScene(current: number) {
  stageState.value = 'loading'
  const loading = new AbortController()
  sceneLoading = loading
  try {
    const { createMascotScene } = await import('~/lib/guide/mascot-scene')
    if (current !== session || !stageRef.value) return
    const created = await createMascotScene({
      container: stageRef.value,
      signal: loading.signal,
      modelUrl: GUIDE_MODEL_URL,
      getMouthOpen: () =>
        playback && !playback.isPaused() ? mouthOpenAt(timeline.mouth, playback.time()) : 0,
      reducedMotion: isCalm.value,
      onContextLost: () => {
        if (current !== session) return
        disposeScene()
        stageState.value = 'fallback'
        trackFallback('3d')
      },
    })
    if (current !== session) {
      created.dispose()
      return
    }
    scene = created
    stageState.value = 'ready'
    scene.play(currentAnimation())
  } catch {
    if (current !== session) return
    stageState.value = 'fallback'
    trackFallback('3d')
  }
}

function disposeScene() {
  sceneLoading?.abort()
  sceneLoading = undefined
  scene?.dispose()
  scene = undefined
}

function currentAnimation() {
  return finished.value || paused.value ? 'idle' : step.value.anim
}

function onTick(time: number) {
  const index = stepIndexAt(timeline.steps, time)
  if (index !== stepIndex.value) {
    stepIndex.value = index
    enterStep(index)
  }
  const words = timeline.steps[index]?.words ?? []
  let count = 0
  while (count < words.length && words[count]!.start <= time) count++
  spokenWords.value = count
}

function enterStep(index: number) {
  const next = props.guide.steps[index]
  if (!next) return
  scene?.play(paused.value ? 'idle' : next.anim)
  liveNote.value = next.liveNote ? readGuideNote(next.liveNote) : undefined
  void setHighlight(next.highlight)
}

function clearHighlight() {
  cancelAnimationFrame(highlightFrame)
  highlightFrame = 0
  highlightTarget = undefined
  ring.value = undefined
  concealTarget?.dispatchEvent(new CustomEvent('guide-conceal', { bubbles: true }))
  concealTarget = undefined
  if (placement.value.top !== undefined) {
    placement.value = { bottom: baseBottom() }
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
  if (first.dataset.guideReveal !== undefined) {
    // Listen on a stable ancestor: revealing may replace `first`.
    concealTarget = first.closest<HTMLElement>('[data-guide-scope]') ?? first
    first.dispatchEvent(new CustomEvent('guide-reveal', { bubbles: true }))
    await nextTick()
    if (highlightTarget !== target) return
  }
  const elements = findGuideTargets(target)
  if (!elements.length) {
    clearHighlight()
    return
  }
  scrollToTarget(elements, !isCalm.value)
  await nextTick()
  if (highlightTarget !== target) return
  placeAroundHighlight(elements)
  highlightElements = elements
  highlightLookup = performance.now()
  followHighlight()
}

function placeAroundHighlight(elements: HTMLElement[]) {
  const dock = dockRef.value
  const rect = getTargetRect(elements)
  if (!dock || !rect || !elements[0]) return
  const box = dock.getBoundingClientRect()
  const baseTop = window.innerHeight - baseBottom() - box.height
  const dockRect = { top: baseTop, bottom: baseTop + box.height, left: box.left, right: box.right }
  const header = getHeaderBottom()
  const scrollable = !isFixed(elements[0])
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight
  const reachableTop = scrollable
    ? Math.max(header + 16, rect.top - (maxScroll - window.scrollY))
    : rect.top
  const finalRect = { ...rect, top: reachableTop, bottom: reachableTop + (rect.bottom - rect.top) }
  const usable = dockRect.top - Math.max(finalRect.top, header)
  const hidden =
    overlaps(dockRect, finalRect) &&
    (!scrollable || usable < Math.min(160, finalRect.bottom - finalRect.top))
  if (hidden) placement.value = { top: header + 12 }
  else updatePlacement()
}

let highlightElements: HTMLElement[] = []
let highlightLookup = 0

function followHighlight() {
  const target = highlightTarget
  const dock = dockRef.value
  if (!target || !dock) return
  const now = performance.now()
  if (now - highlightLookup > 250 || highlightElements.some((el) => !el.isConnected)) {
    highlightElements = findGuideTargets(target)
    highlightLookup = now
  }
  const elements = highlightElements
  const rect = elements.length ? getVisibleTargetRect(elements) : undefined
  if (!rect) {
    ring.value = undefined
  } else {
    const box = dock.getBoundingClientRect()
    const fixed = isFixed(elements[0]!)
    const bounds: Rect = {
      top: fixed ? 4 : getHeaderBottom() + 4,
      left: 4,
      right: window.innerWidth - 4,
      bottom: window.innerHeight - 4,
    }
    const compact = window.innerWidth < COMPACT_WIDTH
    if (overlaps(rect, box) && (compact || rect.right - rect.left < window.innerWidth / 2)) {
      if (placement.value.top !== undefined) bounds.top = Math.max(bounds.top, box.bottom + 8)
      else bounds.bottom = box.top - 8
    }
    ring.value = clipRect(rect, bounds)
  }
  highlightFrame = requestAnimationFrame(followHighlight)
}

function finish() {
  finished.value = true
  paused.value = true
  clearHighlight()
  stepIndex.value = props.guide.steps.length - 1
  spokenWords.value = subtitle.value.length
  liveNote.value = undefined
  scene?.play('idle')
  trackGuide({ action: 'complete', route: props.guide.route })
  const hadFocus = dockRef.value?.contains(document.activeElement)
  nextTick(() => {
    updatePlacement()
    // The pause control goes away at the end: move focus to the next actions.
    if (hadFocus) focusFirst('[data-guide-first-action]')
  })
}

function focusFirst(selector: string) {
  dockRef.value?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true })
}

function setPaused(value: boolean) {
  paused.value = value
  scene?.play(currentAnimation())
}

function togglePause() {
  if (!playback || finished.value) return
  if (paused.value) {
    playback.resume()
    setPaused(false)
  } else {
    playback.pause()
    setPaused(true)
  }
}

function goTo(index: number) {
  if (!playback) return
  const target = timeline.steps[index]
  if (!target) return
  finished.value = false
  playback.seek(Math.max(0, target.start))
}

function previous() {
  if (stepIndex.value > 0) goTo(stepIndex.value - 1)
}

function next() {
  if (isLast.value) {
    playback?.pause()
    finish()
    return
  }
  goTo(stepIndex.value + 1)
}

function replay() {
  if (!playback) return
  finished.value = false
  spokenWords.value = 0
  paused.value = false
  stepIndex.value = 0
  playback.start()
  enterStep(0)
  nextTick(() => {
    updatePlacement()
    pauseRef.value?.$el?.focus({ preventScroll: true })
  })
}

function toggleMute() {
  muted.value = !muted.value
  if (audioRef.value) audioRef.value.muted = muted.value
}

function teardown() {
  session++
  playback?.stop()
  playback = undefined
  clearHighlight()
  disposeScene()
}

function close() {
  if (!isOpen.value) return
  if (!finished.value)
    trackGuide({ action: 'close', route: props.guide.route, step: step.value.id })
  teardown()
  isOpen.value = false
  finished.value = false
  placement.value = { bottom: baseBottom() }
  nextTick(() => {
    updatePlacement()
    launcherRef.value?.focus({ preventScroll: true })
  })
}

function followLink(to: string) {
  trackGuide({ action: 'next_link', route: props.guide.route, linkUrl: to })
  close()
}

function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !isOpen.value || event.defaultPrevented) return
  close()
}

function baseBottom() {
  return Math.max(16, obstacle ? obstacle + 12 : 16)
}

function updatePlacement() {
  const dock = dockRef.value
  const root = rootRef.value
  if (!dock || !root || placement.value.top !== undefined) return
  const box = dock.getBoundingClientRect()
  obstacle = getBottomObstacle(box.left, box.right, root)
  placement.value = { bottom: baseBottom() }
}

const dockStyle = computed(() =>
  placement.value.top !== undefined
    ? { top: `${placement.value.top}px` }
    : { bottom: `${placement.value.bottom}px` },
)

const ringStyle = computed(() => {
  const r = ring.value
  if (!r) return undefined
  return {
    transform: `translate(${r.left - 4}px, ${r.top - 4}px)`,
    width: `${r.right - r.left + 8}px`,
    height: `${r.bottom - r.top + 8}px`,
  }
})

onMounted(() => {
  void prepareTimeline()
  document.addEventListener('keydown', onKeydown)
  window.addEventListener('resize', updatePlacement)
  updatePlacement()
  // Fixed page elements (simulator, survey prompt) appear without notifying.
  placementTimer = window.setInterval(() => {
    if (!document.hidden) updatePlacement()
  }, 800)
})

onBeforeUnmount(() => {
  teardown()
  window.clearInterval(placementTimer)
  document.removeEventListener('keydown', onKeydown)
  window.removeEventListener('resize', updatePlacement)
})
</script>

<template>
  <div ref="rootRef" data-page-guide>
    <audio v-if="audioUrl" ref="audioRef" :src="audioUrl" preload="none" class="hidden" />

    <div
      v-if="isOpen && ringStyle"
      data-page-guide-ring
      aria-hidden="true"
      class="pointer-events-none fixed top-0 left-0 z-[51] rounded-xl ring-3 ring-primary shadow-[0_0_0_6px_color-mix(in_oklab,var(--ui-primary)_20%,transparent)]"
      :style="ringStyle"
    />

    <div
      ref="dockRef"
      class="pointer-events-none fixed right-4 z-[52] flex flex-col items-end max-w-[calc(100vw-2rem)] max-sm:right-3 max-sm:max-w-[calc(100vw-1.5rem)]"
      :style="dockStyle"
    >
      <div v-if="!isOpen" class="flex items-center gap-2">
        <div
          v-if="!invitationDismissed"
          class="pointer-events-auto flex items-center rounded-full bg-default shadow-lg ring ring-default"
        >
          <button
            type="button"
            class="py-2 pl-3 pr-1 text-sm font-medium text-highlighted whitespace-nowrap rounded-full focus-visible:outline-2 focus-visible:outline-primary"
            @click="open"
          >
            {{ guide.invitation ?? '¿Te explico esta página?' }}
          </button>
          <UButton
            icon="i-lucide-x"
            color="neutral"
            variant="ghost"
            size="xs"
            class="mr-1 rounded-full"
            aria-label="Ocultar la invitación"
            @click="dismissInvitation"
          />
        </div>
        <button
          ref="launcherRef"
          type="button"
          class="pointer-events-auto size-14 shrink-0 overflow-hidden rounded-full bg-amber-100 shadow-lg ring-2 ring-white transition-transform hover:scale-105 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary dark:bg-neutral-800 dark:ring-neutral-600"
          aria-label="Explicame esta página"
          aria-haspopup="dialog"
          @click="open"
        >
          <img :src="LOGO" alt="" class="size-full object-cover" width="56" height="56" />
        </button>
      </div>

      <section
        v-else
        role="dialog"
        aria-label="Explicación de la página"
        class="grid grid-cols-[1fr_auto] items-end max-md:w-[calc(100vw-1.5rem)]"
      >
        <div
          class="contents md:col-start-1 md:row-start-1 md:mb-4 md:flex md:w-80 md:flex-col md:gap-2"
        >
          <div
            class="pointer-events-auto max-md:col-span-2 max-md:row-start-1 rounded-2xl bg-default/95 p-3 text-sm leading-snug shadow-xl ring ring-default backdrop-blur md:p-4 md:text-[0.95rem]"
          >
            <p aria-hidden="true" class="text-default">
              <template v-for="(word, i) in subtitle" :key="`${step.id}-${i}`">
                <span
                  :class="
                    i < spokenWords || paused || finished
                      ? 'text-highlighted'
                      : 'text-muted motion-reduce:text-highlighted'
                  "
                  >{{ word }}</span
                >{{ ' ' }}
              </template>
            </p>
            <p class="sr-only" aria-live="polite">{{ step.text }} {{ liveNote }}</p>
            <p v-if="liveNote" class="mt-2 text-xs font-medium text-primary" aria-hidden="true">
              {{ liveNote }}
            </p>

            <div v-if="finished" class="mt-3 flex flex-col gap-2">
              <UButton
                v-for="(link, i) in guide.next"
                :key="link.to"
                :to="link.to"
                :label="link.label"
                :data-guide-first-action="i === 0 ? '' : undefined"
                trailing-icon="i-lucide-arrow-right"
                block
                @click="followLink(link.to)"
              />
              <UButton
                label="Ver de nuevo"
                icon="i-lucide-rotate-ccw"
                color="neutral"
                variant="soft"
                :data-guide-first-action="guide.next.length ? undefined : ''"
                block
                @click="replay"
              />
            </div>
          </div>

          <div
            role="group"
            aria-label="Controles de la explicación"
            class="pointer-events-auto flex items-center justify-center gap-0.5 self-center rounded-full bg-default/95 p-1 shadow-lg ring ring-default max-md:col-start-1 max-md:row-start-2 max-md:justify-self-start"
          >
            <template v-if="!finished">
              <UButton
                icon="i-lucide-skip-back"
                color="neutral"
                variant="ghost"
                class="rounded-full"
                aria-label="Paso anterior"
                :aria-disabled="stepIndex === 0"
                :class="stepIndex === 0 ? 'opacity-50' : ''"
                @click="previous"
              />
              <UButton
                ref="pauseRef"
                :icon="paused ? 'i-lucide-play' : 'i-lucide-pause'"
                color="primary"
                variant="soft"
                class="rounded-full"
                :aria-label="paused ? 'Seguir' : 'Pausar'"
                @click="togglePause"
              />
              <UButton
                icon="i-lucide-skip-forward"
                color="neutral"
                variant="ghost"
                class="rounded-full"
                aria-label="Paso siguiente"
                @click="next"
              />
            </template>
            <UButton
              :icon="muted ? 'i-lucide-volume-x' : 'i-lucide-volume-2'"
              color="neutral"
              variant="ghost"
              class="rounded-full"
              :aria-label="muted ? 'Activar el sonido' : 'Silenciar'"
              :aria-pressed="muted"
              @click="toggleMute"
            />
            <UButton
              icon="i-lucide-x"
              color="neutral"
              variant="ghost"
              class="rounded-full"
              aria-label="Cerrar la explicación"
              @click="close"
            />
          </div>
        </div>

        <div
          class="relative col-start-2 row-start-2 mt-1 -mr-2 h-36 w-36 shrink-0 md:row-start-1 md:m-0 md:h-64 md:w-60"
          aria-hidden="true"
        >
          <div v-show="stageState === 'ready'" ref="stageRef" class="absolute inset-0" />
          <img
            v-if="stageState !== 'ready'"
            :src="LOGO"
            alt=""
            class="absolute inset-x-0 bottom-0 mx-auto size-24 rounded-3xl object-contain drop-shadow-xl md:size-44"
          />
        </div>
      </section>
    </div>
  </div>
</template>
