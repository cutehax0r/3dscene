import * as THREE from "three";
// import { ClusteredLighting } from "three/addons/lighting/ClusteredLighting.js";
import GUI from "lil-gui";
import { makeWorld } from "./world.js";
import { renderer, canvas, hdrCapable } from "./renderer.js";
import { makeCamera } from "./camera.js";
import { makeGI } from "./gi.js";
import { makePost } from "./post.js";

const scene = new THREE.Scene()
const { camera, controls } = makeCamera(canvas)
const { lighta, lightb } = makeWorld(scene)

await renderer.init()
// TODO: make these load from the scene. They have to be placed 'by hand' otherwise rooms will leak
// into each-other through walls.
const probeconf = [
  {loc: [-1.55, 1.3, 0], size: [2.9, 1.1, 3.2], count: [6, 3, 5], bakerate: 0.5, bounces: 1}, // room 1
  {loc: [1.55, 1.3, 0], size: [2.9, 1.1, 3.2], count: [6, 3, 5], bakerate: 0.5, bounces: 1} // room 2
]
const { startBake, stepBake } = makeGI(renderer, scene, probeconf)

const { pipeline, setHdr } = makePost(renderer, scene, camera)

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
    setHdr(on)
  })
}
