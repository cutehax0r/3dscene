import * as THREE from "three";
import { reflector } from "three/tsl";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// Some notes about materials going to blenderland
// wall: new THREE.MeshStandardMaterial({ color: 0xeeeeee, metalness: 0.01, roughness: 0.5 })
// pool: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: c, emissiveIntensity: i, roughness: 0.2 })
// knot: new THREE.MeshStandardMaterial({ color: 0xeeeeee, metalness: 0.01, roughness: 0.15, envMapIntensity: 1.0 })
// frame: new THREE.MeshStandardMaterial({ color: 0x555555, metalness: 0.6, roughness: 0.35 })
// mirror: const reflection = reflector(); new THREE.MeshBasicNodeMaterial({ colorNode: reflection }); mesh.add(reflection.target)

// START REPLACING WITH GLB HERE
export async function makeWorld(scene) {
  return makeGLBWorld(scene, "world.glb")
}

function setupShadow(lamp) {
  lamp.castShadow = true
  lamp.shadow.mapSize.set(4096, 4096)
  lamp.shadow.bias = -0.0004
  lamp.shadow.normalBias = 0.04
  lamp.shadow.radius = 4
  lamp.shadow.blurSamples = 16
  lamp.shadow.camera.near = 0.1
  lamp.shadow.camera.far = 32
}

async function makeGLBWorld(scene, url) {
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
    // lights need to be setup as shadow casters but  we're also adding them to lights so the debug
    // array can handle it.  we probably need a 'should shadow' property' to have better control as
    // not every light should be a shadow caster - it gets expensive.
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
// END REPLACING WITH GLB HERE

