import {
  CanvasTexture,
  Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  NeutralToneMapping,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
  type Material,
  type Object3D,
  type SkinnedMesh,
  type Texture,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { createMascotAnimator, type MascotAnimator } from './mascot-animation'
import { frameMascot, MASCOT_FOV } from './mascot-framing'
import { mouthResponse } from './mascot-mouth'
import type { GuideAnimation } from './types'

export interface MascotSceneOptions {
  container: HTMLElement
  modelUrl: string
  /** Aborting while loading releases the renderer right away. */
  signal?: AbortSignal
  /** Returns the mouth opening for the current frame, in [0, 1]. */
  getMouthOpen: () => number
  reducedMotion: boolean
  onContextLost: () => void
}

export interface MascotScene {
  play: (anim: GuideAnimation) => void
  dispose: () => void
}

const MAX_PIXEL_RATIO = 2
const pixelRatio = () => Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)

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
  renderer.setPixelRatio(pixelRatio())
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = NeutralToneMapping

  const scene = new Scene()
  const camera = new PerspectiveCamera(MASCOT_FOV, 1, 0.1, 20)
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
  shadow.scale.set(0.9, 0.8, 1)
  scene.add(shadow)

  const canvas = renderer.domElement
  let disposed = false
  let frame = 0
  let observer: ResizeObserver | undefined
  let animator: MascotAnimator | undefined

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
    options.signal?.removeEventListener('abort', dispose)
    animator?.dispose()
    disposeTree(scene)
    scene.environment = null
    environment.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    canvas.remove()
  }

  let loaded = false
  function onContextLost() {
    if (disposed) return
    if (!loaded) {
      dispose()
      return
    }
    stop()
    options.onContextLost()
  }
  canvas.addEventListener('webglcontextlost', onContextLost)
  options.signal?.addEventListener('abort', dispose)

  let lastTime = 0
  function render(now: number) {
    frame = requestAnimationFrame(render)
    const delta = Math.min((now - lastTime) / 1000, 0.1)
    lastTime = now
    animator?.update(delta)
    const mouth = mouthResponse(options.getMouthOpen()) * (reducedMotion ? 0.6 : 1)
    for (const { influences, index } of mouths) influences[index] = mouth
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

  const mouths: { influences: number[]; index: number }[] = []

  try {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const gltf = await loader.loadAsync(options.modelUrl)
    const model = gltf.scene
    if (disposed || options.signal?.aborted) {
      disposeTree(model)
      throw new Error('Mascot scene was released while loading')
    }
    scene.add(model)
    model.traverse((object) => {
      const mesh = object as Mesh
      if (!mesh.isMesh) return
      // Animated bounds move outside the bind pose.
      mesh.frustumCulled = false
      const index = mesh.morphTargetDictionary?.mouthOpen
      if (index !== undefined && mesh.morphTargetInfluences) {
        mouths.push({ influences: mesh.morphTargetInfluences, index })
      }
    })
    animator = createMascotAnimator(model, gltf.animations, reducedMotion)
    const clips = animator

    function play(anim: GuideAnimation) {
      if (!disposed) clips.play(anim)
    }

    function resize() {
      const w = container.clientWidth
      const h = container.clientHeight
      if (!w || !h || disposed) return
      renderer.setPixelRatio(pixelRatio())
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      const { position, target } = frameMascot(camera.aspect)
      camera.position.set(...position)
      camera.lookAt(...target)
      camera.updateProjectionMatrix()
      if (!frame) renderer.render(scene, camera)
    }

    canvas.setAttribute('aria-hidden', 'true')
    canvas.style.display = 'block'
    canvas.style.width = '100%'
    canvas.style.height = '100%'
    container.appendChild(canvas)
    document.addEventListener('visibilitychange', onVisibilityChange)
    observer = new ResizeObserver(resize)
    observer.observe(container)
    loaded = true
    resize()
    play('idle')
    start()

    return { play, dispose }
  } catch (error) {
    dispose()
    throw error
  }
}
