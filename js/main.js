// in the world as exported by blender into a gltf

import * as THREE from "three";
// import { ClusteredLighting } from "three/addons/lighting/ClusteredLighting.js";
import { makeWorld } from "./world.js";
import { renderer, canvas } from "./renderer.js";
import { makeCamera } from "./camera.js";
import { makeGI } from "./gi.js";
import { makePost } from "./post.js";
import { makeGUI } from "./gui.js";

const scene = new THREE.Scene()
const { camera, controls } = makeCamera(canvas)
const { lights, probes: probeconf, zones } = await makeWorld(scene, "world.glb")

await renderer.init()
const mirrors = []
scene.traverse((o) => o.userData.mirror && mirrors.push(o))
const { startBake, stepBake, setProbesVisible, setGI } = makeGI(renderer, scene, probeconf)

const { render, setHdr, setAO, setGodRays, setGodRayDensity, setProjection } = makePost(renderer, scene, camera, zones, lights)

renderer.setAnimationLoop(() => {
  controls.update()
  stepBake()
  // mirrors need to render the scene from their perspective, once per jittered sample
  render(() => mirrors.forEach((m) => m.userData.mirror.updateBefore({ scene, camera, renderer, material: m.material })))
})

// Debug UI for lighting stuff
makeGUI({ lights, startBake, setHdr, setProbesVisible, setGI, setAO, setGodRays, setGodRayDensity, setProjection })
