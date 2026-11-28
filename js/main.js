import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { LightProbeGrid } from "three/addons/lighting/LightProbeGrid.js";
import { max, exp, pass, mrt, normalView, builtinAOContext, screenUV, uniform, mix, convertToTexture, vec4, float, smoothstep, color, vec3 } from "three/tsl";
import { ao } from "three/addons/tsl/display/GTAONode.js";
import { denoise } from "three/addons/tsl/display/DenoiseNode.js";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { dof } from "three/addons/tsl/display/DepthOfFieldNode.js";
// import { ClusteredLighting } from "three/addons/lighting/ClusteredLighting.js";
import GUI from "lil-gui";
import { makeWorld } from "./world.js";

// basic setup

const canvas = document.querySelector("#scene")
const hdrCapable = window.matchMedia("(dynamic-range: high)").matches
const sdrToneMapping = THREE.AgXToneMapping
const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, outputType: hdrCapable ? THREE.HalfFloatType : undefined })

renderer.setPixelRatio(1) // disable retina rendering: renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
renderer.setSize(1920, 1080, false)
renderer.setClearColor(0x000000) // this contributes to GI lighting
// renderer.lighting = new ClusteredLighting()
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.VSMShadowMap
renderer.toneMapping = hdrCapable ? THREE.NoToneMapping : sdrToneMapping
renderer.toneMappingExposure = 0.97

const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(75, (16/9), 0.1, 1000)
camera.position.set(0, 3, 3);
camera.lookAt(0, 1, 0);

const controls = new OrbitControls(camera, canvas)
controls.target.set(0, 0, 0)
controls.enableDamping = true

window.addEventListener('resize', () => {
  camera.aspect = canvas.clientWidth / canvas.clientHeight
  camera.updateProjectionMatrix()
})

const { lighta, lightb } = makeWorld(scene)

// global illumination
await renderer.init()
const probeconf = [
  {loc: [-1.55, 1.3, 0], size: [2.9, 1.1, 3.2], count: [6, 3, 5], bakerate: 0.5, bounces: 1}, // room 1
  {loc: [1.55, 1.3, 0], size: [2.9, 1.1, 3.2], count: [6, 3, 5], bakerate: 0.5, bounces: 1} // room 2
]
const probes = probeconf.map((grid) => {
  const g = new LightProbeGrid(...grid.size, ...grid.count)
  g.position.set(...grid.loc)
  g.bake(renderer, scene, { cubemapSize: 8, near: 0.05, far: 10, bounces: grid.bounces })
  return g
})
probes.forEach((g) => scene.add(g))

const bakeJobs = probeconf.map(() => ({ running: false, pass: 0, next: 0 }))

function startBake() {
  bakeJobs.forEach((job) => Object.assign(job, { running: true, pass: 0, next: 0 }))
}

function stepBake() {
  if (!bakeJobs.some((job) => job.running)) return
  probeconf.forEach((conf, i) => {
    const job = bakeJobs[i]
    if (!job.running) return
    const totalProbes = conf.count[0] * conf.count[1] * conf.count[2]
    const count = Math.min(Math.max(1, Math.floor(conf.bakerate * totalProbes)), totalProbes - job.next)
    probes.forEach((g) => g.visible = false)
    probes[i].bake(renderer, scene, { cubemapSize: 8, near: 0.05, far: 10, start: job.next, count, pass: job.pass })
    probes.forEach((g) => g.visible = true)

    job.next += count
    if (job.next >= totalProbes) {
      job.next = 0
      job.pass++
    }
    if (job.pass > conf.bounces) {
      job.running = false
    }
  })
}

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

