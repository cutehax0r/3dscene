import * as THREE from "three";
import { max, exp, pass, screenUV, uniform, mix, vec4, float, smoothstep, color, vec3 } from "three/tsl";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { dof } from "three/addons/tsl/display/DepthOfFieldNode.js";
import { hdrCapable, sdrToneMapping } from "./renderer.js";
import { makeAO } from "./ao.js";
import { makeFog } from "./fog.js";
import { settings } from "./settings.js";

// zones? not a great name but I can't think of anything better
export function makePost(renderer, scene, camera, zones, lights) {
  const { context: aoContext, setAO, prePass } = makeAO(scene, camera)

  const { fogColor, setGodRays, setGodRayDensity } = makeFog(zones, lights, camera, prePass)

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

  // color grading (including fog)
  const tint = vec3(...settings.tint) // just warm up/cool down the image, also does darken/brighten without touching exposure
  const withBloom = settings.bloom.enabled ? dofPass.add(bloomPass) : dofPass
  const graded = withBloom
    .add(vec4(fogColor, 0))
    .mul(vec4(tint, 1))

  const shoulderStart = settings.shoulder.start
  const shoulderHeadroom = settings.shoulder.headroom
  const peak = max(max(graded.r, graded.g), graded.b)
  const over = max(peak.sub(shoulderStart), 0)
  const shoulderRange = shoulderHeadroom - shoulderStart
  const rolled = float(shoulderStart).add(float(shoulderRange).mul(float(1).sub(exp(over.negate().div(shoulderRange)))))
  const hdrAmount = uniform(hdrCapable ? 1 : 0)
  const shoulder = peak.lessThanEqual(shoulderStart).select(float(1), rolled.div(max(peak, 0.0001)))
  const limited = graded.rgb.mul(mix(float(1), shoulder, hdrAmount))

  const pipeline = new THREE.RenderPipeline(renderer, vec4(mix(vColor, limited, vignette), 1))

  function setHdr(on) {
    hdrAmount.value = on ? 1 : 0
    renderer.toneMapping = on ? THREE.NoToneMapping : sdrToneMapping
    pipeline.needsUpdate = true
  }

  return { pipeline, setHdr, setAO, setGodRays, setGodRayDensity }
}
