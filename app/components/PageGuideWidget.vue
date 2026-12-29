<script setup lang="ts">
import { useAnalytics } from '~/composables/useAnalytics'
import { useGuideLayout } from '~/composables/useGuideLayout'
import {
  createGuideTracker,
  whenInViewport,
  type GuideCloseReason,
  type GuideLauncher,
  type GuidePageView,
  type GuideSource,
  type GuideStepVia,
} from '~/lib/guide/analytics'
import { findGuideTargets, readGuideNote } from '~/lib/guide/highlight-dom'
import { hideInvitationFor, isInvitationHidden } from '~/lib/guide/invitation'
import type { MascotScene } from '~/lib/guide/mascot-scene'
import { createGuidePlayback, releaseGuideAudio, type GuidePlayback } from '~/lib/guide/playback'
import {
  createMascotFailureReporter,
  fetchMascotModel,
  forgetMascotModel,
  hasWebGL,
  scheduleMascotPreload,
  supportsMascotPreload,
} from '~/lib/guide/preload'
import {
  estimateTimeline,
  mouthOpenAt,
  stepIndexAt,
  timelineMismatches,
  type GuideTimeline,
} from '~/lib/guide/timeline'
import { GUIDE_MODEL_URL, type Guide } from '~/lib/guide/types'

const props = defineProps<{ guide: Guide; recorded?: GuideTimeline; pageView?: GuidePageView }>()

const storage = () => localStorage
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
const invitationDismissed = ref(isInvitationHidden(props.guide.route, storage))
const paused = ref(false)
const finished = ref(false)
const muted = ref(false)
const stepIndex = ref(0)
const spokenWords = ref(0)
const liveNote = ref<string>()
const stageState = ref<'loading' | 'ready' | 'fallback'>('loading')
const { dockStyle, ringStyle, setHighlight, clearHighlight, updatePlacement, resetPlacement } =
  useGuideLayout({ root: rootRef, dock: dockRef, reducedMotion: isCalm })

const audioUrl = props.recorded?.audio
const modelUrl = GUIDE_MODEL_URL
/** Whether the closed state shows the 3D mascot instead of the round image. */
const showsLauncherModel = ref(supportsMascotPreload())
const launcherHovered = ref(false)
let cancelPreload = () => {}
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
let audioFailed = false
let stepVia: GuideStepVia = 'playback'
let stopWatchingView = () => {}

const tracker = createGuideTracker({
  route: props.guide.route,
  steps: props.guide.steps,
  track: trackGuide,
  pageView: props.pageView,
  sound: () => (audioFailed ? 'unavailable' : muted.value ? 'off' : 'on'),
})

function launcherType(): GuideLauncher {
  return showsLauncherModel.value && stageState.value === 'ready' ? '3d' : 'image'
}

/** Count the view once the launcher has settled and is on screen. */
function watchView() {
  stopWatchingView()
  const launcher = launcherRef.value
  if (tracker.isViewed() || !launcher) return
  if (showsLauncherModel.value && stageState.value !== 'ready') return
  stopWatchingView = whenInViewport(launcher, () =>
    tracker.view(launcherType(), !invitationDismissed.value),
  )
}

watch([launcherRef, stageState, showsLauncherModel], watchView, { flush: 'post' })

function trackProgress() {
  if (playback) tracker.progress(playback.time())
}

function hideInvitation(reason: 'open' | 'dismiss') {
  invitationDismissed.value = true
  hideInvitationFor(props.guide.route, reason, storage)
}

function dismissInvitation() {
  hideInvitation('dismiss')
  tracker.dismiss()
  launcherRef.value?.focus()
}

if (props.recorded && !timelineMismatches(props.guide, props.recorded).length) {
  timeline = props.recorded
} else {
  voiceMatches = false
}

function open(source: GuideSource) {
  if (isOpen.value) return
  stopWatchingView()
  tracker.open(source, launcherType(), !invitationDismissed.value)
  isOpen.value = true
  finished.value = false
  paused.value = false
  stepIndex.value = 0
  spokenWords.value = 0
  hideInvitation('open')
  const current = ++session

  const audio = voiceMatches ? audioRef.value : undefined
  audioFailed = false
  if (!audio) trackFallback('audio')
  if (audio) audio.muted = muted.value
  playback = createGuidePlayback({
    audio,
    getDuration: () => timeline.duration,
    onTick,
    onEnd: () => {
      tracker.progress(timeline.duration)
      finish()
    },
    onExternalPause: (value) => {
      trackProgress()
      setPaused(value)
    },
    onFallback: () => trackFallback('audio'),
  })
  // Synchronous, inside the click handler: iOS rejects deferred playback.
  playback.start()
  scene?.setCompact(false)
  enterStep(0)
  if (!sceneLoading) void loadScene(false)

  nextTick(() => {
    if (current !== session) return
    updatePlacement()
    pauseRef.value?.$el?.focus({ preventScroll: true })
  })
}

function trackFallback(kind: 'audio' | '3d' | '3d-preload') {
  if (kind === 'audio') audioFailed = true
  tracker.fallback(kind)
}

const reportSceneFailure = createMascotFailureReporter(trackFallback)

async function loadScene(background: boolean) {
  cancelPreload()
  stageState.value = 'loading'
  const loading = new AbortController()
  sceneLoading = loading
  const model = fetchMascotModel(modelUrl, loading.signal, background)
  // Handled when awaited below; this only covers an earlier failure.
  model.catch(() => {})
  try {
    const { createMascotScene } = await import('~/lib/guide/mascot-scene')
    if (loading.signal.aborted || !stageRef.value) return
    const created = await createMascotScene({
      container: stageRef.value,
      signal: loading.signal,
      model,
      getMouthOpen: () =>
        playback && !playback.isPaused() ? mouthOpenAt(timeline.mouth, playback.time()) : 0,
      reducedMotion: isCalm.value,
      compact: !isOpen.value,
      onContextLost: () => {
        if (sceneLoading !== loading) return
        failScene()
      },
    })
    if (loading.signal.aborted) {
      created.dispose()
      return
    }
    scene = created
    scene.setCompact(!isOpen.value)
    scene.play(currentAnimation())
    stageState.value = 'ready'
  } catch {
    if (loading.signal.aborted) return
    forgetMascotModel(modelUrl)
    failScene()
  }
}

function failScene() {
  disposeScene()
  showsLauncherModel.value = false
  stageState.value = 'fallback'
  reportSceneFailure(isOpen.value)
  nextTick(updatePlacement)
}

function disposeScene() {
  sceneLoading?.abort()
  sceneLoading = undefined
  scene?.dispose()
  scene = undefined
}

function currentAnimation() {
  return !isOpen.value || finished.value || paused.value ? 'idle' : step.value.anim
}

function onTick(time: number) {
  tracker.progress(time)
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
  tracker.step(index, stepVia)
  scene?.play(paused.value ? 'idle' : next.anim)
  liveNote.value = next.liveNote ? readGuideNote(next.liveNote) : undefined
  void setHighlight(next.highlight)
}

function finish() {
  finished.value = true
  paused.value = true
  clearHighlight()
  stepIndex.value = props.guide.steps.length - 1
  spokenWords.value = subtitle.value.length
  liveNote.value = undefined
  scene?.play('idle')
  tracker.complete()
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
    tracker.control('resume')
    playback.resume()
    setPaused(false)
  } else {
    tracker.control('pause')
    trackProgress()
    playback.pause()
    setPaused(true)
  }
}

function goTo(index: number) {
  if (!playback) return
  const target = timeline.steps[index]
  if (!target) return
  finished.value = false
  const time = Math.max(0, target.start)
  trackProgress()
  tracker.seeked(time)
  stepVia = 'skip'
  playback.seek(time)
  stepVia = 'playback'
}

function previous() {
  if (stepIndex.value <= 0) return
  tracker.control('previous')
  goTo(stepIndex.value - 1)
}

function next() {
  tracker.control('next')
  if (isLast.value) {
    trackProgress()
    playback?.end()
    finish()
    return
  }
  goTo(stepIndex.value + 1)
}

function replay() {
  if (!playback) return
  tracker.replay()
  audioFailed = !voiceMatches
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
  tracker.control(muted.value ? 'mute' : 'unmute')
  if (audioRef.value) audioRef.value.muted = muted.value
}

function teardown() {
  session++
  playback?.stop()
  playback = undefined
  clearHighlight()
}

function close(reason: GuideCloseReason) {
  if (!isOpen.value) return
  trackProgress()
  tracker.close(reason)
  teardown()
  isOpen.value = false
  finished.value = false
  resetPlacement()
  launcherHovered.value = false
  if (showsLauncherModel.value) {
    scene?.play('idle')
    scene?.setCompact(true)
  } else {
    disposeScene()
    stageState.value = 'loading'
  }
  nextTick(() => {
    updatePlacement()
    launcherRef.value?.focus({ preventScroll: true })
  })
}

function followLink(to: string, index: number) {
  tracker.nextLink(to, index)
  close('navigation')
}

function onPagehide() {
  close('pagehide')
}

function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !isOpen.value || event.defaultPrevented) return
  close('escape')
}

onMounted(() => {
  document.addEventListener('keydown', onKeydown)
  window.addEventListener('pagehide', onPagehide)
  watchView()
  if (showsLauncherModel.value) {
    const { readyTarget } = props.guide
    cancelPreload = scheduleMascotPreload(
      () => !readyTarget || findGuideTargets(readyTarget).length > 0,
      () => {
        if (sceneLoading) return
        if (hasWebGL()) void loadScene(true)
        else showsLauncherModel.value = false
      },
    )
  }
})

onBeforeUnmount(() => {
  cancelPreload()
  stopWatchingView()
  trackProgress()
  tracker.close('navigation')
  window.removeEventListener('pagehide', onPagehide)
  teardown()
  releaseGuideAudio(audioRef.value)
  disposeScene()
  document.removeEventListener('keydown', onKeydown)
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
      <div
        ref="stageRef"
        aria-hidden="true"
        class="guide-stage pointer-events-none absolute bottom-0 -right-2 h-36 w-36 md:right-0 md:h-64 md:w-60"
        :class="{
          'guide-stage--closed': !isOpen,
          'guide-stage--hover': !isOpen && launcherHovered,
          'opacity-0': stageState !== 'ready',
        }"
      />

      <div v-if="!isOpen" class="relative flex items-center gap-2">
        <div
          v-if="!invitationDismissed"
          class="pointer-events-auto flex items-center rounded-full bg-default shadow-lg ring ring-default transition-transform duration-300 ease-out motion-reduce:transition-none"
          :class="{ 'guide-invitation--pending': showsLauncherModel && stageState !== 'ready' }"
        >
          <button
            type="button"
            class="py-2 pl-3 pr-1 text-sm font-medium text-highlighted whitespace-nowrap rounded-full focus-visible:outline-2 focus-visible:outline-primary"
            @click="open('invitation')"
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
        <div
          class="relative flex shrink-0 items-end justify-end"
          :class="showsLauncherModel ? 'guide-launcher' : ''"
        >
          <button
            ref="launcherRef"
            type="button"
            class="group relative shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            :class="[
              showsLauncherModel ? 'size-full rounded-3xl' : 'size-14 rounded-full',
              stageState === 'ready' ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none',
            ]"
            aria-label="Explicame esta página"
            aria-haspopup="dialog"
            @click="open('mascot')"
            @pointerenter="launcherHovered = $event.pointerType === 'mouse'"
            @pointerleave="launcherHovered = false"
          >
            <Transition
              leave-active-class="transition-opacity! duration-300!"
              leave-to-class="opacity-0"
            >
              <span
                v-if="stageState !== 'ready'"
                class="pointer-events-auto absolute right-0 bottom-0 size-14 overflow-hidden rounded-full bg-amber-100 shadow-lg ring-2 ring-white transition-transform group-hover:scale-105 motion-reduce:transition-none dark:bg-neutral-800 dark:ring-neutral-600"
              >
                <img :src="LOGO" alt="" class="size-full object-cover" width="56" height="56" />
              </span>
            </Transition>
          </button>
        </div>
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
                @click="followLink(link.to, i)"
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
              @click="close('button')"
            />
          </div>
        </div>

        <div
          class="relative col-start-2 row-start-2 mt-1 -mr-2 h-36 w-36 shrink-0 md:row-start-1 md:m-0 md:h-64 md:w-60"
          aria-hidden="true"
        >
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

<style scoped>
/* Box of the idle mascot inside the stage, measured on the model. */
.guide-launcher {
  width: 74px;
  height: 96px;
}

/* Keep the invitation beside the round placeholder without shifting layout. */
.guide-invitation--pending {
  transform: translate(18px, 20px);
}

.guide-stage {
  transform-origin: 100% 100%;
  transition:
    transform 400ms cubic-bezier(0.22, 1, 0.36, 1),
    opacity 300ms ease-out;
}

.guide-stage--closed {
  transform: translate(12px, 14px) scale(0.8);
}

.guide-stage--hover {
  transform: translate(12px, 14px) scale(0.84);
}

@media (min-width: 48rem) {
  .guide-launcher {
    width: 100px;
    height: 132px;
  }

  .guide-invitation--pending {
    transform: translate(44px, 38px);
  }

  .guide-stage--closed {
    transform: translate(24px, 20px) scale(0.62);
  }

  .guide-stage--hover {
    transform: translate(24px, 20px) scale(0.65);
  }
}

@media (prefers-reduced-motion: reduce) {
  .guide-stage {
    transition: opacity 150ms linear;
  }
}
</style>
