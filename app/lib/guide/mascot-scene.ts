import {
  AnimationMixer,
  Box3,
  CanvasTexture,
  Color,
  DirectionalLight,
  HemisphereLight,
  LoopOnce,
  LoopRepeat,
  Mesh,
  MeshBasicMaterial,
  NeutralToneMapping,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
  type AnimationAction,
  type Material,
  type Object3D,
  type SkinnedMesh,
  type Texture,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { GuideAnimation } from './types'

export interface MascotSceneOptions {
  container: HTMLElement
  modelUrl: string
  /** Returns the mouth opening for the current frame, in [0, 1]. */
  getMouthOpen: () => number
  reducedMotion: boolean
  onContextLost: () => void
}

export interface MascotScene {
  play: (anim: GuideAnimation) => void
  dispose: () => void
}

const LOOPING: ReadonlySet<GuideAnimation> = new Set(['idle', 'talk', 'think'])
const CROSSFADE_SECONDS = 0.3
const MODEL_HEIGHT = 1

function createShadowTexture(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  gradient.addColorStop(0, 'rgba(0,0,0,0.55)')
  gradient.addColorStop(0.45, 'rgba(0,0,0,0.25)')
  gradient.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 128, 128)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

function disposeMaterial(material: Material) {
  for (const value of Object.values(material)) {
    if (value && (value as Texture).isTexture) {
      const texture = value as Texture
      texture.dispose()
      const image = texture.source?.data as ImageBitmap | undefined
      if (typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap) image.close()
    }
  }
  material.dispose()
}

function disposeTree(root: Object3D) {
  root.traverse((object) => {
    const mesh = object as Mesh
    if (!mesh.isMesh) return
    mesh.geometry.dispose()
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    materials.forEach(disposeMaterial)
    ;(mesh as SkinnedMesh).skeleton?.dispose()
  })
}

/** Load the mascot into `container`. Rejects when WebGL or the model is unavailable. */
export async function createMascotScene(options: MascotSceneOptions): Promise<MascotScene> {
  const { container, reducedMotion } = options
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' })
  renderer.setClearColor(new Color(0x000000), 0)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = NeutralToneMapping

  const scene = new Scene()
  const camera = new PerspectiveCamera(30, 1, 0.1, 20)
  const pmrem = new PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const environment = pmrem.fromScene(room, 0.04)
  room.dispose()
  pmrem.dispose()
  scene.environment = environment.texture
  scene.environmentIntensity = 0.7

  scene.add(new HemisphereLight(0xffffff, 0x8a7f75, 1.1))
  const key = new DirectionalLight(0xfff4e6, 2)
  key.position.set(1.5, 2.5, 2.5)
  const fill = new DirectionalLight(0xe6ecff, 0.8)
  fill.position.set(-2, 1, 1.5)
  // Rim light keeps the silhouette readable on dark backgrounds.
  const rim = new DirectionalLight(0xffffff, 1.6)
  rim.position.set(-1, 2, -2.5)
  scene.add(key, fill, rim)

  const shadow = new Mesh(
    new PlaneGeometry(1, 1),
    new MeshBasicMaterial({
      map: createShadowTexture(),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.002
  scene.add(shadow)

  const canvas = renderer.domElement
  let disposed = false
  let frame = 0
  let observer: ResizeObserver | undefined
  let mixer: AnimationMixer | undefined
  let model: Object3D | undefined

  function stop() {
    cancelAnimationFrame(frame)
    frame = 0
  }

  function dispose() {
    if (disposed) return
    disposed = true
    stop()
    observer?.disconnect()
    document.removeEventListener('visibilitychange', onVisibilityChange)
    canvas.removeEventListener('webglcontextlost', onContextLost)
    mixer?.stopAllAction()
    if (model) mixer?.uncacheRoot(model)
    disposeTree(scene)
    scene.environment = null
    environment.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    canvas.remove()
  }

  function onContextLost() {
    if (disposed) return
    stop()
    options.onContextLost()
  }

  let lastTime = 0
  function render(now: number) {
    frame = requestAnimationFrame(render)
    const delta = Math.min((now - lastTime) / 1000, 0.1)
    lastTime = now
    mixer?.update(delta)
    const mouth = options.getMouthOpen() * (reducedMotion ? 0.5 : 1)
    for (const mesh of mouthMeshes) {
      mesh.morphTargetInfluences![mesh.morphTargetDictionary!.mouthOpen!] = mouth
    }
    renderer.render(scene, camera)
  }

  function start() {
    if (disposed || frame || document.hidden) return
    lastTime = performance.now()
    frame = requestAnimationFrame(render)
  }

  function onVisibilityChange() {
    if (document.hidden) stop()
    else start()
  }

  const mouthMeshes: Mesh[] = []

  try {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const gltf = await loader.loadAsync(options.modelUrl)
    model = gltf.scene
    scene.add(model)

    const actions = new Map<string, AnimationAction>()
    mixer = new AnimationMixer(model)
    for (const clip of gltf.animations) actions.set(clip.name, mixer.clipAction(clip))

    model.traverse((object) => {
      const mesh = object as Mesh
      if (mesh.isMesh && mesh.morphTargetDictionary?.mouthOpen !== undefined) {
        mouthMeshes.push(mesh)
      }
    })

    // Frame from the rest pose, leaving headroom for raised arms and jumps.
    const bounds = new Box3().setFromObject(model)
    const height = bounds.max.y - bounds.min.y || MODEL_HEIGHT
    const visibleHeight = height * 1.45
    let distance = visibleHeight / 2 / Math.tan((camera.fov * Math.PI) / 360)
    const centerY = height * 0.6
    camera.position.set(0, centerY + height * 0.25, distance)
    camera.lookAt(0, centerY, 0)
    const width = Math.max(bounds.max.x - bounds.min.x, bounds.max.z - bounds.min.z, height * 0.5)
    shadow.scale.set(width * 1.5, width * 1.1, 1)

    let current: AnimationAction | undefined
    let followUp: GuideAnimation | undefined

    function resolveAction(anim: GuideAnimation) {
      return actions.get(anim) ?? actions.get('idle')
    }

    function crossfadeTo(action: AnimationAction, anim: GuideAnimation) {
      if (action === current) {
        // Same non-looping gesture twice in a row: restart it.
        if (!LOOPING.has(anim)) action.reset().play()
        return
      }
      if (LOOPING.has(anim)) {
        action.setLoop(LoopRepeat, Infinity)
        action.clampWhenFinished = false
      } else {
        action.setLoop(LoopOnce, 1)
        action.clampWhenFinished = true
      }
      action.reset().setEffectiveWeight(1).setEffectiveTimeScale(1).play()
      if (current) current.crossFadeTo(action, CROSSFADE_SECONDS, false)
      else action.fadeIn(CROSSFADE_SECONDS)
      current = action
    }

    mixer.addEventListener('finished', (event) => {
      if (event.action !== current || !followUp) return
      const next = followUp
      followUp = undefined
      const action = resolveAction(next)
      if (action) crossfadeTo(action, actions.has(next) ? next : 'idle')
    })

    function play(anim: GuideAnimation) {
      if (disposed) return
      if (reducedMotion) {
        const idle = resolveAction('idle')
        if (idle && idle !== current) {
          crossfadeTo(idle, 'idle')
          idle.setEffectiveTimeScale(0.35)
        }
        return
      }
      const action = resolveAction(anim)
      if (!action) return
      const resolved = actions.has(anim) ? anim : 'idle'
      followUp = resolved === 'wave' ? 'talk' : resolved === 'celebrate' ? 'idle' : undefined
      crossfadeTo(action, resolved)
    }

    function resize() {
      const w = container.clientWidth
      const h = container.clientHeight
      if (!w || !h || disposed) return
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      // Keep raised arms inside narrow canvases.
      const halfFov = Math.tan((camera.fov * Math.PI) / 360)
      const widthDistance = (height * 1.35) / 2 / (halfFov * camera.aspect)
      distance = Math.max(visibleHeight / 2 / halfFov, widthDistance)
      camera.position.set(0, centerY + height * 0.25, distance)
      camera.updateProjectionMatrix()
      if (!frame) renderer.render(scene, camera)
    }

    canvas.setAttribute('aria-hidden', 'true')
    canvas.style.display = 'block'
    canvas.style.width = '100%'
    canvas.style.height = '100%'
    container.appendChild(canvas)
    canvas.addEventListener('webglcontextlost', onContextLost)
    document.addEventListener('visibilitychange', onVisibilityChange)
    observer = new ResizeObserver(resize)
    observer.observe(container)
    resize()
    play('idle')
    start()

    return { play, dispose }
  } catch (error) {
    dispose()
    throw error
  }
}
