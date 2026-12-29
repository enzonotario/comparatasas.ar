import { computed, watch, type Ref, type WatchSource } from 'vue'
import { guideRevealBindings } from '../lib/guide/markers'

interface GuideSimulatorPreviewOptions {
  target: () => string | undefined
  isDesktop: Readonly<Ref<boolean>>
  isOpen: Ref<boolean>
  isSimulating: Ref<boolean>
  /** Simulator inputs: changing any of them engages the previewed panel. */
  inputs: WatchSource[]
}

/** The page guide previews the desktop panel without starting a simulation. */
export function useGuideSimulatorPreview(options: GuideSimulatorPreviewOptions) {
  const { target, isDesktop, isOpen, isSimulating, inputs } = options
  let openedByGuide = false

  function reveal() {
    if (!isDesktop.value || isOpen.value) return
    openedByGuide = true
    isOpen.value = true
  }

  function engage() {
    // Once the user engages with the previewed panel, behave like a normal opening.
    if (!openedByGuide) return
    openedByGuide = false
    isSimulating.value = true
  }

  watch(inputs, engage)

  function onClick(event: MouseEvent) {
    // Preset and stepper buttons count as input even when the value stays put.
    if ((event.target as Element).closest('button')) engage()
  }

  function conceal() {
    if (openedByGuide && !isSimulating.value) isOpen.value = false
    openedByGuide = false
  }

  const guideBindings = computed(() => guideRevealBindings(target(), { reveal, conceal }))

  // Only edits engage: keys that move focus or scroll leave the preview alone.
  const guidePanelEvents = { input: engage, click: onClick }

  return { guideBindings, guidePanelEvents }
}
