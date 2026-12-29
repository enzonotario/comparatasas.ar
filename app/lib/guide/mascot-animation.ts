import {
  AnimationMixer,
  LoopOnce,
  LoopRepeat,
  type AnimationAction,
  type AnimationClip,
  type Object3D,
} from 'three'
import type { GuideAnimation } from './types'

const LOOPING: ReadonlySet<string> = new Set(['idle', 'talk', 'think'])
/** Clips that hold their last frame until another one is requested. */
const HOLDING: ReadonlySet<string> = new Set(['point'])
const FOLLOW_UP: Partial<Record<GuideAnimation, GuideAnimation>> = {
  wave: 'talk',
  celebrate: 'talk',
}
export const CROSSFADE_SECONDS = 0.35

interface Layer {
  name: string
  action: AnimationAction
  weight: number
  from: number
}

export interface MascotAnimator {
  play: (anim: GuideAnimation) => void
  update: (delta: number) => void
  current: () => string | undefined
  dispose: () => void
}

/**
 * Blends the mascot clips. Every transition starts from the weights currently
 * on screen, so interrupting a fade never pops.
 */
export function createMascotAnimator(
  root: Object3D,
  clips: AnimationClip[],
  reducedMotion = false,
): MascotAnimator {
  const mixer = new AnimationMixer(root)
  const layers = new Map<string, Layer[]>()

  const makeLayer = (name: string, clip: AnimationClip): Layer => {
    const action = mixer.clipAction(clip)
    const loop = LOOPING.has(name)
    action.setLoop(loop ? LoopRepeat : LoopOnce, loop ? Infinity : 1)
    action.clampWhenFinished = !loop
    return { name, action, weight: 0, from: 0 }
  }
  for (const clip of clips) {
    const list = [makeLayer(clip.name, clip)]
    // A second copy lets a one-shot gesture fade into its own restart.
    if (!LOOPING.has(clip.name) && !HOLDING.has(clip.name)) {
      list.push(makeLayer(clip.name, clip.clone()))
    }
    layers.set(clip.name, list)
  }
  const all = [...layers.values()].flat()

  let active: Layer | undefined
  let elapsed = CROSSFADE_SECONDS
  let followUp: GuideAnimation | undefined

  function applyWeights() {
    const t = Math.min(1, elapsed / CROSSFADE_SECONDS)
    const eased = t * t * (3 - 2 * t)
    for (const layer of all) {
      const target = layer === active ? 1 : 0
      layer.weight = layer.from + (target - layer.from) * eased
      if (layer.weight <= 0 && layer !== active) {
        if (layer.action.isScheduled()) layer.action.stop()
        continue
      }
      layer.action.setEffectiveWeight(layer.weight)
    }
  }

  function transition(name: string) {
    const list = layers.get(name)
    if (!list) return
    if (active?.name === name && (LOOPING.has(name) || HOLDING.has(name))) return
    // Reuse the copy that is least visible right now.
    const next = list.reduce((best, layer) => (layer.weight < best.weight ? layer : best))
    if (next === active) return
    for (const layer of all) layer.from = layer.weight
    const first = !active
    next.action
      .reset()
      .setEffectiveTimeScale(reducedMotion ? 0.35 : 1)
      .play()
    active = next
    elapsed = first ? CROSSFADE_SECONDS : 0
    applyWeights()
  }

  mixer.addEventListener('finished', (event) => {
    if (event.action !== active?.action || !followUp) return
    const next = followUp
    followUp = undefined
    transition(layers.has(next) ? next : 'idle')
  })

  return {
    play(anim) {
      const requested = reducedMotion ? 'idle' : anim
      const name = layers.has(requested) ? requested : 'idle'
      followUp = FOLLOW_UP[name as GuideAnimation]
      transition(name)
    },
    update(delta) {
      if (elapsed < CROSSFADE_SECONDS) {
        elapsed += delta
        applyWeights()
      }
      mixer.update(delta)
    },
    current: () => active?.name,
    dispose() {
      mixer.stopAllAction()
      mixer.uncacheRoot(root)
    },
  }
}
