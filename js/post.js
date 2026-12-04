import * as THREE from "three";
import { max, exp, pass, screenUV, uniform, mix, vec4, float, smoothstep, color, vec3 } from "three/tsl";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { dof } from "three/addons/tsl/display/DepthOfFieldNode.js";
import { hdrCapable, sdrToneMapping } from "./renderer.js";
import { makeAO } from "./ao.js";
import { makeFog } from "./fog.js";

// zones? not a great name but I can't think of anything better
export function makePost(renderer, scene, camera, zones, lights) {
  const { context: aoContext, setAO, prePass } = makeAO(scene, camera)

  const { fogColor, setGodRays, setGodRayDensity } = makeFog(zones, lights, camera, prePass)

  const scenePass = pass(scene, camera)
  scenePass.contextNode = aoContext

  const scenePassColor = scenePass.getTextureNode()
  const dofPass = dof(scenePassColor, scenePass.getViewZNode(), 4, 6, 1)
  const bloomPass = bloom(dofPass, 0.75, 0.5, 0.5)
  bloomPass.smoothWidth.value = 1.5

  // vignette: you're going to want to tweak these, maybe make them 'uniform()'
  const vRadius = 2
  const vStrength = 0.35
  const vColor = color(0x000000)
  const vDistance = screenUV.sub(0.5).length().mul(2)
  const vEdge = float(1).sub(smoothstep(vRadius - 0.8, vRadius, vDistance))
  const vignette = mix(1, vEdge, vStrength)

  // color grading (including fog)
  const tint = vec3(1, 0.95, 0.9) // just warm up/cool down the image, also does darken/brighten without touching exposure
  const graded = dofPass
    .add(bloomPass)
    .add(vec4(fogColor, 0))
    .mul(vec4(tint, 1))

  const shoulderStart = 0.8
  const shoulderHeadroom = 3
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
