import * as THREE from "three";
import { reflector } from "three/tsl";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { settings } from "./settings.js";

function wantsShadow(lamp) {
  const flag = lamp.userData.shadow
  if (settings.shadows.mode === "off" || flag === false || flag === 0) return false
  return settings.shadows.mode === "force" || flag === true || flag === 1
}

function setupShadow(lamp) {
  if (!lamp.shadow) return
  lamp.castShadow = wantsShadow(lamp)
  if (!lamp.castShadow) return
  const { mapSize, radius, blurSamples } = settings.shadows
  lamp.shadow.mapSize.set(mapSize, mapSize)
  lamp.shadow.bias = -0.0004
  lamp.shadow.normalBias = 0.04
  lamp.shadow.radius = radius / 100 * mapSize
  lamp.shadow.blurSamples = blurSamples
  lamp.shadow.camera.near = 0.1
  lamp.shadow.camera.far = 32
}

export async function makeWorld(scene, url) {
  const gltf = await new GLTFLoader().loadAsync(url)
  const lights = []
  const probes = []
  const zones = []
  gltf.scene.updateMatrixWorld(true)
  gltf.scene.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true
      obj.receiveShadow = true
    }
    // 'reflective' materials need to be mapped to the 'reflector',
    // we also have to fix the normal direction because blender can't be trusted
    if (obj.isMesh && obj.material.name.startsWith("mirror_")) {
      const reflection = reflector()
      reflection.target.rotation.x = -Math.PI / 2
      obj.material = new THREE.MeshBasicNodeMaterial({ colorNode: reflection })
      obj.add(reflection.target)
      reflection.reflector.updateBeforeType = "none"
      obj.userData.mirror = reflection.reflector
    }
    // lights are setup as shadow casters according to the shadow settings and their own `shadow`
    // property, we're also adding them to lights so the debug array can handle it.
    if (obj.isLight) {
      setupShadow(obj)
      lights.push(obj)
    }
    // these are our 'volumetric lighting zones'. they'll gain some config properties eventually but
    // for now they're just going into the debug menu so they can be tweaked
    if (obj.name.startsWith("vol_")) {
      const loc = obj.getWorldPosition(new THREE.Vector3())
      const half = obj.getWorldScale(new THREE.Vector3())
      zones.push({
        loc: loc.toArray(),
        size: half.multiplyScalar(2).toArray(),
        density: obj.userData.density ?? 1,
        steps: obj.userData.steps ?? 24,
      })
    }
    // these are our "GI light probe zones" - define them as empty cubes in blender and then we'll
    // convert these into probe grids.
    if (obj.name.startsWith("gi_")) {
      const loc = obj.getWorldPosition(new THREE.Vector3())
      const half = obj.getWorldScale(new THREE.Vector3())
      probes.push({
        loc: loc.toArray(),
        size: half.multiplyScalar(2).toArray(),
        count: obj.userData.count,
        bakerate: obj.userData.bakerate,
        bounces: obj.userData.bounces,
      })
    }
  })
  scene.add(gltf.scene)
  return { lights, probes, zones }
}
