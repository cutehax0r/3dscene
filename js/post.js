import * as THREE from "three";
import { max, exp, pass, screenUV, uniform, mix, vec4, float, smoothstep, color, vec3 } from "three/tsl";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { dof } from "three/addons/tsl/display/DepthOfFieldNode.js";
import { hdrCapable, sdrToneMapping } from "./renderer.js";
import { makeAO } from "./ao.js";
import { makeFog } from "./fog.js";
import { settings } from "./settings.js";
import { makeAccumulator } from "./aa.js";
import { makeProjection } from "./projection.js";

// zones? not a great name but I can't think of anything better
export function makePost(renderer, scene, camera, zones, lights) {
  const { context: aoContext, setAO, prePass } = makeAO(scene, camera)

  const { fogColor, fogPass, setGodRays, setGodRayDensity } = makeFog(zones, lights, camera, prePass)

  const scenePass = pass(scene, camera)
  if (aoContext) scenePass.contextNode = aoContext

  const height = settings.resolution[1]
  const scenePassColor = scenePass.getTextureNode()
  const dofPass = settings.dof.enabled
    ? dof(scenePassColor, scenePass.getViewZNode(), settings.dof.focusDistance, settings.dof.focalLength, settings.dof.bokeh / 100 * height)
    : scenePassColor

  const bloomKernelPixels = 6
  const bloomPass = bloom(dofPass, settings.bloom.strength, settings.bloom.radius, settings.bloom.threshold)
  bloomPass.smoothWidth.value = settings.bloom.smoothWidth
  bloomPass.setResolutionScale(Math.min(1, bloomKernelPixels / (settings.bloom.spread / 100) / height))

  // vignette: you're going to want to tweak these, maybe make them 'uniform()'
  const vRadius = settings.vignette.radius
  const vStrength = settings.vignette.strength
  const vColor = color(0x000000)
  const vDistance = screenUV.sub(0.5).length().mul(2)
  const vEdge = float(1).sub(smoothstep(vRadius - 0.8, vRadius, vDistance))
  const vignette = mix(1, vEdge, vStrength)

  const tint = vec3(...settings.tint) // just warm up/cool down the image, also does darken/brighten without touching exposure
  const withBloom = settings.bloom.enabled ? dofPass.add(bloomPass) : dofPass
  const summed = withBloom.add(vec4(fogColor, 0))

  const projection = makeProjection(renderer, camera, [scenePass, prePass, fogPass])
  const warped = projection.warp(summed)
  const hdrAmount = uniform(hdrCapable ? 1 : 0)

  function finish(source) {
    // color grading (including fog)
    const graded = source.mul(vec4(tint, 1))

    // this is a highlight rolloff. In HDR there's not tone mapping so a pixel can be 10x or 500x bright.
    // this squishes them down to something sane.
    // peak is the brightest pixel - so rgb(500000,500,100) uses the super-bright red
    // shoulderstart (aka knee) is where we start doing our roll off (80% in default settings)
    // shoulderheadroom is how much over max brightness we allow a pixel to get (if 1 is normal max, 3 is headroom in default settings)
    // shoulderrange is the gap between start and headroom 2.2
    // over is the distance between 'start' and 'headroom' of the brightest pixel
    // the roll is done with an exponential curve: `headroom * (1-e^(-over/range))`
    // so at 0..0.8, everything tracks linearly. 1.0 -> .99, 3 -> 2.2, 10 -> 2.99. 500 -> 3.0
    // so only things over 100% white should end up 'hdr', but they shouldn't be stupidly bright
    const shoulderStart = settings.shoulder.start
    const shoulderHeadroom = settings.shoulder.headroom
    const peak = max(max(graded.r, graded.g), graded.b)
    const over = max(peak.sub(shoulderStart), 0)
    const shoulderRange = shoulderHeadroom - shoulderStart
    const rolled = float(shoulderStart).add(float(shoulderRange).mul(float(1).sub(exp(over.negate().div(shoulderRange)))))
    const shoulder = peak.lessThanEqual(shoulderStart).select(float(1), rolled.div(max(peak, 0.0001)))
    const limited = graded.rgb.mul(mix(float(1), shoulder, hdrAmount))

    return vec4(mix(vColor, limited, vignette), 1)
  }

  const pipeline = new THREE.RenderPipeline(renderer, finish(projection.active() ? warped : summed))

  const accumulator = settings.aa.samples > 1 ? makeAccumulator(renderer, camera, pipeline, settings.resolution, projection.viewSize) : undefined

  function render(beforeSample) {
    if (!accumulator) {
      beforeSample()
      pipeline.render()
      return
    }
    accumulator.render(beforeSample)
  }

  function setHdr(on) {
    hdrAmount.value = on ? 1 : 0
    renderer.toneMapping = on ? THREE.NoToneMapping : sdrToneMapping
    pipeline.needsUpdate = true
    if (accumulator) accumulator.presentPipeline.needsUpdate = true
  }

  function setProjection(fov, d) {
    const wasActive = projection.active()
    projection.set(fov, d)
    if (wasActive === projection.active()) return
    pipeline.outputNode = finish(projection.active() ? warped : summed)
    pipeline.needsUpdate = true
  }

  return { render, setHdr, setAO, setGodRays, setGodRayDensity, setProjection }
}
