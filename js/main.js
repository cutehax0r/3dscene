import * as THREE from "three";
import { max, exp, pass, mrt, normalView, builtinAOContext, screenUV, uniform, mix, convertToTexture, vec4, float, smoothstep, color, vec3 } from "three/tsl";
import { ao } from "three/addons/tsl/display/GTAONode.js";
import { denoise } from "three/addons/tsl/display/DenoiseNode.js";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { dof } from "three/addons/tsl/display/DepthOfFieldNode.js";
// import { ClusteredLighting } from "three/addons/lighting/ClusteredLighting.js";
import GUI from "lil-gui";
import { makeWorld } from "./world.js";
import { renderer, canvas, hdrCapable, sdrToneMapping } from "./renderer.js";
import { makeCamera } from "./camera.js";
import { makeGI } from "./gi.js";

const scene = new THREE.Scene()
const { camera, controls } = makeCamera(canvas)
const { lighta, lightb } = makeWorld(scene)

// global illumion
await renderer.init()
// TODO: make these load from the scene. They have to be placed 'by hand' otherwise rooms will leak
// into each-other through walls.
const probeconf = [
  {loc: [-1.55, 1.3, 0], size: [2.9, 1.1, 3.2], count: [6, 3, 5], bakerate: 0.5, bounces: 1}, // room 1
  {loc: [1.55, 1.3, 0], size: [2.9, 1.1, 3.2], count: [6, 3, 5], bakerate: 0.5, bounces: 1} // room 2
]
const { startBake, stepBake } = makeGI(renderer, scene, probeconf)

// swapping to use a render pipeline, droping renderer.render(scene, camera), so AO etc. can happen.
const prePass = pass(scene, camera)
prePass.setMRT(mrt({ output: normalView }))

const aoPass = ao(prePass.getTextureNode("depth"), prePass.getTextureNode(), camera)
aoPass.resolutionScale = 0.5 // lower resolution to have better speed

const aoDenoised = convertToTexture(denoise(aoPass.getTextureNode(), prePass.getTextureNode("depth"), prePass.getTextureNode(), camera))

const scenePass = pass(scene, camera)
scenePass.contextNode = builtinAOContext(mix(1, aoDenoised.sample(screenUV).r, 0.75)) // tone down AO a bit, 0.75 just looks nicer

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

const tint = vec3(1, 0.95, 0.9) // just warm up/cool down the image, also does darken/brighten without touching exposure
const graded = dofPass.add(bloomPass).mul(vec4(tint, 1))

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


renderer.setAnimationLoop(() => {
  controls.update()
  stepBake()
  pipeline.render()
})

// a small debug gui
const gui = new GUI()
gui.add(lighta, "intensity", 0, 10).name("light a").onFinishChange(startBake)
gui.add(lightb, "intensity", 0, 10).name("light b").onFinishChange(startBake)
if (hdrCapable) {
  const display = { hdr: true }
  gui.add(display, "hdr").name("hdr output").onChange((on) => {
    hdrAmount.value = on ? 1 : 0
    renderer.toneMapping = on ? THREE.NoToneMapping : sdrToneMapping
    pipeline.needsUpdate = true
  })
}

