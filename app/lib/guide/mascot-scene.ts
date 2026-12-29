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
  Sphere,
  Vector3,
  WebGLRenderTarget,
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
import { createReleaseGate } from './mascot-release'
import type { GuideAnimation } from './types'

export interface MascotSceneOptions {
  container: HTMLElement
  /** GLB bytes, fetched by the caller so the download overlaps the 3D chunk. */
  model: Promise<ArrayBuffer>
  /** Aborting while loading releases the renderer right away. */
  signal?: AbortSignal
  /** Returns the mouth opening for the current frame, in [0, 1]. */
  getMouthOpen: () => number
  reducedMotion: boolean
  /** Start in the cheaper closed-state mode. */
  compact?: boolean
  onContextLost: () => void
}

export interface MascotScene {
  play: (anim: GuideAnimation) => void
  /** Closed-state mode: capped frame rate, or a still pose with reduced motion. */
  setCompact: (compact: boolean) => void
  dispose: () => void
}

const MAX_PIXEL_RATIO = 2
const COMPACT_FRAME_MS = 1000 / 30
/** Matches the CSS transition that shrinks the stage. */
const SHRINK_MS = 450
const pixelRatio = () => Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)

/** Let the browser handle input and paint between setup steps. */
function yieldToMain(): Promise<void> {
  const { scheduler } = globalThis as { scheduler?: { yield?: () => Promise<void> } }
  if (scheduler?.yield) return scheduler.yield()
  return new Promise((resolve) => setTimeout(resolve, 0))
}

function texturesOf(root: Object3D): Texture[] {
  const textures = new Set<Texture>()
  root.traverse((object) => {
    const mesh = object as Mesh
    if (!mesh.isMesh) return
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value && (value as Texture).isTexture) textures.add(value as Texture)
      }
    }
  })
  return [...textures]
}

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
  // Reading shader logs blocks the main thread until compilation finishes.
  renderer.debug.checkShaderErrors = import.meta.env.DEV

  const scene = new Scene()
  const camera = new PerspectiveCamera(MASCOT_FOV, 1, 0.1, 20)
  let environment: ReturnType<PMREMGenerator['fromScene']> | undefined

  // three's compileAsync polls forever if the context is lost mid-compile,
  // so every wait during loading also ends when the scene is released.
  const { release, wait: untilReleased } = createReleaseGate()

  async function compile(root: Object3D, target?: Scene) {
    if (typeof renderer.compileAsync === 'function') {
      await untilReleased(renderer.compileAsync(root, camera, target))
    } else {
      renderer.compile(root, camera, target)
    }
  }

  async function setupEnvironment() {
    const pmrem = new PMREMGenerator(renderer)
    const room = new RoomEnvironment()
    const probe = new WebGLRenderTarget(1, 1)
    try {
      // Compile the room shaders for an offscreen target before rendering it.
      renderer.setRenderTarget(probe)
      const compiled = compile(room)
      renderer.setRenderTarget(null)
      await compiled
      await step()
      environment = pmrem.fromScene(room, 0.04)
      scene.environment = environment.texture
      scene.environmentIntensity = 0.7
    } finally {
      probe.dispose()
      room.dispose()
      pmrem.dispose()
    }
  }

  function setupLights() {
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
  }

  const canvas = renderer.domElement
  let disposed = false
  let frame = 0
  let observer: ResizeObserver | undefined
  let animator: MascotAnimator | undefined

  let timer = 0
  let shrinkTimer = 0
  function stop() {
    cancelAnimationFrame(frame)
    window.clearTimeout(timer)
    frame = 0
    timer = 0
  }

  function dispose() {
    if (disposed) return
    disposed = true
    release()
    stop()
    window.clearTimeout(shrinkTimer)
    observer?.disconnect()
    document.removeEventListener('visibilitychange', onVisibilityChange)
    canvas.removeEventListener('webglcontextlost', onContextLost)
    options.signal?.removeEventListener('abort', dispose)
    animator?.dispose()
    disposeTree(scene)
    scene.environment = null
    environment?.dispose()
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
  if (options.signal?.aborted) dispose()

  let compact = options.compact ?? false
  const isStill = () => compact && reducedMotion

  let lastTime = 0
  function draw(delta: number) {
    animator?.update(delta)
    const mouth = mouthResponse(options.getMouthOpen()) * (reducedMotion ? 0.6 : 1)
    for (const { influences, index } of mouths) influences[index] = mouth
    renderer.render(scene, camera)
  }

  function schedule() {
    if (compact) {
      // Sleep between frames instead of waking up on every display refresh.
      timer = window.setTimeout(() => {
        timer = 0
        frame = requestAnimationFrame(render)
      }, COMPACT_FRAME_MS - 8)
    } else {
      frame = requestAnimationFrame(render)
    }
  }

  function render(now: number) {
    frame = 0
    schedule()
    const elapsed = now - lastTime
    lastTime = now
    draw(Math.min(elapsed / 1000, 0.1))
  }

  function start() {
    if (disposed || !loaded || frame || timer || document.hidden) return
    if (isStill()) {
      draw(0)
      return
    }
    lastTime = performance.now()
    schedule()
  }

  let resize = () => {}
  let lowResolution = compact

  function setCompact(value: boolean) {
    if (disposed || value === compact) return
    compact = value
    window.clearTimeout(shrinkTimer)
    if (compact) {
      shrinkTimer = window.setTimeout(() => {
        lowResolution = true
        resize()
      }, SHRINK_MS)
    } else {
      lowResolution = false
      resize()
    }
    stop()
    start()
  }

  function onVisibilityChange() {
    if (document.hidden) stop()
    else start()
  }

  const mouths: { influences: number[]; index: number }[] = []

  function assertAlive() {
    if (disposed || options.signal?.aborted) {
      throw new Error('Mascot scene was released while loading')
    }
  }

  async function step() {
    await untilReleased(yieldToMain())
    assertAlive()
  }

  try {
    await step()
    await setupEnvironment()
    await step()
    setupLights()
    const data = await untilReleased(options.model)
    await step()
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const parsing = loader.parseAsync(data, '')
    parsing.then(
      (gltf) => {
        if (disposed) disposeTree(gltf.scene)
      },
      () => {},
    )
    const gltf = await untilReleased(parsing)
    const model = gltf.scene
    if (options.signal?.aborted) {
      disposeTree(model)
      assertAlive()
    }
    scene.add(model)
    model.traverse((object) => {
      const mesh = object as Mesh
      if (!mesh.isMesh) return
      // Animated bounds move outside the bind pose.
      mesh.frustumCulled = false
      // Only used for sorting here; computing it walks every vertex.
      if ((mesh as SkinnedMesh).isSkinnedMesh) {
        ;(mesh as SkinnedMesh).boundingSphere = new Sphere(new Vector3(0, 0.5, 0), 1)
      }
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

    resize = () => {
      const w = container.clientWidth
      const h = container.clientHeight
      if (!w || !h || disposed) return
      // The closed stage is scaled down with CSS: render only the pixels shown.
      const shown = lowResolution ? Math.min(1, container.getBoundingClientRect().width / w) : 1
      renderer.setPixelRatio(pixelRatio() * shown)
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      const { position, target } = frameMascot(camera.aspect)
      camera.position.set(...position)
      camera.lookAt(...target)
      camera.updateProjectionMatrix()
      // Resizing clears the canvas: repaint now so it never flashes empty.
      if (loaded) renderer.render(scene, camera)
    }

    play('idle')
    clips.update(0)
    for (const texture of texturesOf(scene)) {
      await step()
      renderer.initTexture(texture)
    }
    await step()
    resize()
    const meshes: Mesh[] = []
    scene.traverse((object) => {
      if ((object as Mesh).isMesh) meshes.push(object as Mesh)
    })
    const compiling: Promise<void>[] = []
    for (const mesh of meshes) {
      const compiled = compile(mesh, scene)
      compiled.catch(() => {})
      compiling.push(compiled)
      await step()
    }
    await Promise.all(compiling)
    await step()

    canvas.setAttribute('aria-hidden', 'true')
    canvas.style.display = 'block'
    canvas.style.width = '100%'
    canvas.style.height = '100%'
    container.appendChild(canvas)
    document.addEventListener('visibilitychange', onVisibilityChange)
    observer = new ResizeObserver(resize)
    observer.observe(container)
    loaded = true
    draw(0)
    start()

    return { play, setCompact, dispose }
  } catch (error) {
    dispose()
    throw error
  }
}
