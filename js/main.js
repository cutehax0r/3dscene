// in the world as exported by blender into a gltf
//   there's an empty cube -> it defines the area where 'god rays' can happen. we detect these by
//   having empty meshes that have start with 'gr_'.  maybe vol_ or something is a better name?
//
// setgodrays and setgodraydensity for debugging.
//   these are setup in the GUI.json
//   they probably need a toggle on specific light's custom property so you can exclude lights
//   from casting rays
//
//   fog.js is new, it's being done in it's own render pass to add volumetrics.
//   the color etc. is up in the air. I have no idea what's going on with it.
//
// maybe fog and gr_ should be renamed to 'volumetrics' or 'fog' or something?
// environmental fog, lwo billowing clouds, etc. are also fog. same with haze for skyboxes etc.
// I'm not sure if this should be configured per-light, per volume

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
const { lights, probes: probeconf, zones } = await makeWorld(scene)

await renderer.init()
const { startBake, stepBake, setProbesVisible, setGI } = makeGI(renderer, scene, probeconf)

const { pipeline, setHdr, setAO, setGodRays, setGodRayDensity } = makePost(renderer, scene, camera, zones, lights)

renderer.setAnimationLoop(() => {
  controls.update()
  stepBake()
  pipeline.render()
})

// We'll start building up settings here
makeGUI({ lights, startBake, setHdr, setProbesVisible, setGI, setAO, setGodRays, setGodRayDensity })
