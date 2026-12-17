import * as THREE from "three";
import { uniform, texture, vec4 } from "three/tsl";
import { settings } from "./settings.js";

export const sampleIndex = uniform(0)

function halton(index, base) {
  let result = 0
  let fraction = 1 / base
  let remaining = index
  while (remaining > 0) {
    result += fraction * (remaining % base)
    remaining = Math.floor(remaining / base)
    fraction /= base
  }
  return result
}

export function jitterOffsets(count) {
  return Array.from({ length: count }, (_, i) => [halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5])
}

export function makeAccumulator(renderer, camera, samplePipeline, size, viewSize) {
  const [width, height] = size
  const offsets = jitterOffsets(settings.aa.samples)
  const targetOptions = { type: THREE.HalfFloatType, depthBuffer: false }
  const sampleTarget = new THREE.RenderTarget(width, height, targetOptions)
  const accumTarget = new THREE.RenderTarget(width, height, targetOptions)

  const accumMaterial = new THREE.NodeMaterial()
  accumMaterial.fragmentNode = vec4(texture(sampleTarget.texture).rgb.mul(uniform(1 / offsets.length)), 1)
  accumMaterial.blending = THREE.AdditiveBlending
  accumMaterial.depthTest = false
  accumMaterial.depthWrite = false
  const accumQuad = new THREE.QuadMesh(accumMaterial)
  const nodeFrame = renderer._nodes.nodeFrame

  samplePipeline.outputColorTransform = false
  const presentPipeline = new THREE.RenderPipeline(renderer, texture(accumTarget.texture))

  function render(beforeSample) {
    renderer.setRenderTarget(accumTarget)
    renderer.clear(true, false, false)
    offsets.forEach(([x, y], i) => {
      // we are poking into 3js internals here: this is not supposed to be public
      // bloom/DoF/AO nodes because those only update once per animation frame.
      // AA renders multiple frames from a slightly different camera angles for a single animation frame.
      // so we have to poke at the internals and update the nodes to prevent AA samples 2-8 from
      // having 'stale' bloom/dof/ao.
      if (i > 0) nodeFrame.update()
      sampleIndex.value = i
      const [viewWidth, viewHeight] = viewSize()
      camera.setViewOffset(viewWidth, viewHeight, x, y, viewWidth, viewHeight)
      beforeSample()
      renderer.setRenderTarget(sampleTarget)
      samplePipeline.render()
      renderer.setRenderTarget(accumTarget)
      const autoClear = renderer.autoClear
      renderer.autoClear = false
      accumQuad.render(renderer)
      renderer.autoClear = autoClear
    })
    camera.clearViewOffset()
    sampleIndex.value = 0
    renderer.setRenderTarget(null)
    presentPipeline.render()
  }

  return { render, presentPipeline }
}
