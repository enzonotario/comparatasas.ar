import { readdirSync, readFileSync } from 'node:fs'
import {
  AnimationClip,
  AnimationMixer,
  LoopOnce,
  Object3D,
  PerspectiveCamera,
  Texture,
  Vector3,
  VectorKeyframeTrack,
  type SkinnedMesh,
} from 'three'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { beforeAll, describe, expect, it } from 'vitest'
import { createMascotAnimator, CROSSFADE_SECONDS } from './mascot-animation'
import { frameMascot, MASCOT_FOV } from './mascot-framing'
import { mouthResponse } from './mascot-mouth'
import { createReleaseGate } from './mascot-release'
import { mouthOpenAt } from './timeline'
import { GUIDE_ANIMATIONS, GUIDE_MODEL_URL } from './types'
import { loadGuideTimeline } from './registry'

describe('mascot chunk', () => {
  it('imports no shared runtime modules', () => {
    const dir = new URL('./', import.meta.url)
    const files = readdirSync(dir).filter((f) => /^mascot-.*(?<!\.test)\.ts$/.test(f))
    expect(files.length).toBeGreaterThan(1)
    for (const file of files) {
      const source = readFileSync(new URL(file, dir), 'utf8')
      for (const [, type, from] of source.matchAll(/^import (type )?[^']*'([^']+)'/gm)) {
        if (type) continue
        expect(from, file).toMatch(/^(three(\/|$)|\.\/mascot-)/)
      }
    }
  })
})

describe('mascot asset', () => {
  let gltf: GLTF

  beforeAll(async () => {
    const file = readFileSync(new URL(`../../../public${GUIDE_MODEL_URL}`, import.meta.url))
    const data = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    // Node cannot decode images; geometry and clips are all this test needs.
    loader.register((parser) => {
      parser.loadTextureImage = async () => new Texture()
      return { name: 'skip-textures' }
    })
    gltf = await loader.parseAsync(data as ArrayBuffer, '')
  })

  it('can be parsed again from the same cached bytes', async () => {
    const file = readFileSync(new URL(`../../../public${GUIDE_MODEL_URL}`, import.meta.url))
    const data = file.buffer.slice(
      file.byteOffset,
      file.byteOffset + file.byteLength,
    ) as ArrayBuffer
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    loader.register((parser) => {
      parser.loadTextureImage = async () => new Texture()
      return { name: 'skip-textures' }
    })
    const first = await loader.parseAsync(data, '')
    const second = await loader.parseAsync(data, '')
    expect(data.byteLength).toBe(file.byteLength)
    expect(second.scene).not.toBe(first.scene)
    expect(second.animations).toHaveLength(first.animations.length)
  })

  it('has every clip and the mouth morph', () => {
    expect(gltf.animations.map((clip) => clip.name).sort()).toEqual([...GUIDE_ANIMATIONS].sort())
    let mouths = 0
    gltf.scene.getObjectByName('Head')?.traverse((object) => {
      if ((object as SkinnedMesh).morphTargetDictionary?.mouthOpen !== undefined) mouths++
    })
    expect(mouths).toBeGreaterThan(0)
  })

  it('keeps every clip inside the desktop and mobile frames', () => {
    // Desktop stage, mobile stage and a wider box.
    const cameras = [240 / 256, 1, 1.5].map((aspect) => {
      const camera = new PerspectiveCamera(MASCOT_FOV, aspect, 0.1, 20)
      const { position, target } = frameMascot(aspect)
      camera.position.set(...position)
      camera.lookAt(...target)
      camera.updateMatrixWorld()
      return camera
    })
    const meshes: SkinnedMesh[] = []
    gltf.scene.traverse((object) => {
      if ((object as SkinnedMesh).isSkinnedMesh) meshes.push(object as SkinnedMesh)
    })
    const mixer = new AnimationMixer(gltf.scene)
    const point = new Vector3()
    const projected = new Vector3()
    let worst = 0
    for (const clip of gltf.animations) {
      const action = mixer.clipAction(clip)
      action.setLoop(LoopOnce, 1)
      action.clampWhenFinished = true
      action.play()
      for (let i = 0; i <= 20; i++) {
        action.paused = false
        action.time = (clip.duration * i) / 20
        mixer.update(0)
        gltf.scene.updateMatrixWorld(true)
        for (const mesh of meshes) {
          mesh.skeleton.update()
          const count = mesh.geometry.attributes.position!.count
          for (let v = 0; v < count; v += 5) {
            mesh.localToWorld(mesh.getVertexPosition(v, point))
            for (const camera of cameras) {
              projected.copy(point).project(camera)
              worst = Math.max(worst, Math.abs(projected.x), Math.abs(projected.y))
            }
          }
        }
      }
      action.stop()
    }
    mixer.uncacheRoot(gltf.scene)
    expect(worst).toBeLessThan(1)
    // The mascot should still fill most of the frame.
    expect(worst).toBeGreaterThan(0.85)
  })
})

describe('mascot animator', () => {
  function setup(reduced = false) {
    const root = new Object3D()
    const bone = new Object3D()
    bone.name = 'bone'
    root.add(bone)
    const clips = GUIDE_ANIMATIONS.map((name, i) => {
      const x = (i + 1) * 10
      return new AnimationClip(name, 1, [
        new VectorKeyframeTrack('bone.position', [0, 1], [x, 0, 0, x + 1, 0, 0]),
      ])
    })
    const animator = createMascotAnimator(root, clips, reduced)
    const run = (seconds: number) => {
      let jump = 0
      for (let t = 0; t < seconds; t += 1 / 60) {
        const before = bone.position.x
        animator.update(1 / 60)
        jump = Math.max(jump, Math.abs(bone.position.x - before))
      }
      return jump
    }
    return { animator, bone, run }
  }

  it('starts on the first clip without fading from the bind pose', () => {
    const { animator, bone } = setup()
    animator.play('idle')
    animator.update(0)
    expect(bone.position.x).toBeCloseTo(10)
  })

  it('crossfades smoothly, even when a fade is interrupted', () => {
    const { animator, bone, run } = setup()
    animator.play('idle')
    run(0.1)
    animator.play('point')
    expect(run(CROSSFADE_SECONDS / 2)).toBeLessThan(3)
    animator.play('think')
    expect(run(CROSSFADE_SECONDS * 2)).toBeLessThan(3)
    expect(bone.position.x).toBeGreaterThanOrEqual(50)
  })

  it('holds point across consecutive point steps', () => {
    const { animator, bone, run } = setup()
    animator.play('point')
    run(1.5)
    expect(bone.position.x).toBeCloseTo(41)
    animator.play('point')
    expect(run(0.5)).toBe(0)
    expect(animator.current()).toBe('point')
  })

  it('restarts a one-shot gesture with a fade and then talks', () => {
    const { animator, run } = setup()
    animator.play('wave')
    run(0.8)
    animator.play('wave')
    expect(run(0.5)).toBeLessThan(0.5)
    expect(animator.current()).toBe('wave')
    run(1)
    expect(animator.current()).toBe('talk')
  })

  it('stays on idle with reduced motion', () => {
    const { animator, run } = setup(true)
    animator.play('celebrate')
    run(1)
    expect(animator.current()).toBe('idle')
  })
})

describe('mouthResponse', () => {
  it('amplifies speech within the morph range', () => {
    expect(mouthResponse(0)).toBe(0)
    expect(mouthResponse(0.03)).toBe(0)
    expect(mouthResponse(0.45)).toBeGreaterThan(0.6)
    expect(mouthResponse(0.2)).toBeLessThan(mouthResponse(0.4))
    expect(mouthResponse(1)).toBe(1)
    expect(mouthResponse(5)).toBe(1)
    expect(mouthResponse(Number.NaN)).toBe(0)
  })

  it('reaches full opening only on the loudest syllables', async () => {
    const timeline = (await loadGuideTimeline('/plazos-fijos'))!
    const speaking = timeline.mouth.values.map((v) => mouthResponse(v / 100)).filter((v) => v > 0)
    const full = speaking.filter((v) => v === 1).length / speaking.length
    expect(full).toBeGreaterThan(0.08)
    expect(full).toBeLessThan(0.17)
  })

  it('keeps the mouth closed between recorded steps', async () => {
    const timeline = (await loadGuideTimeline('/plazos-fijos'))!
    for (let i = 1; i < timeline.steps.length; i++) {
      const gap = (timeline.steps[i - 1]!.end + timeline.steps[i]!.start) / 2
      expect(mouthResponse(mouthOpenAt(timeline.mouth, gap))).toBe(0)
    }
  })
})

describe('mascot release gate', () => {
  it('settles work that would never finish once released', async () => {
    const gate = createReleaseGate()
    expect(await gate.wait(Promise.resolve(1))).toBe(1)
    const stuck = gate.wait(new Promise(() => {}))
    gate.release()
    await expect(stuck).rejects.toThrow(/released/)
    await expect(gate.wait(new Promise(() => {}))).rejects.toThrow(/released/)
  })
})
