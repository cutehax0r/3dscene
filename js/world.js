// This is a placeholder.
// Ultimately this is going to be replaced by loading a model created in blender.
import * as THREE from "three";
import { reflector } from "three/tsl";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";


// START REPLACING WITH GLB HERE

export async function makeWorld(scene) {
  return makeGLBWorld(scene, "worldtest.glb")
}

function setupShadow(lamp) {
  lamp.castShadow = true
  lamp.shadow.mapSize.set(4096, 4096)
  lamp.shadow.bias = -0.0004
  lamp.shadow.normalBias = 0.04
  lamp.shadow.radius = 4
  lamp.shadow.blurSamples = 16
  lamp.shadow.camera.near = 0.1
  lamp.shadow.camera.far = 12
}

async function makeGLBWorld(scene, url) {
  const gltf = await new GLTFLoader().loadAsync(url)
  const lights = []
  gltf.scene.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true
      obj.receiveShadow = true
    }
    if (obj.isLight) {
      setupShadow(obj)
      lights.push(obj)
    }
  })
  scene.add(gltf.scene)
  return { lights }
}
// END REPLACING WITH GLB HERE

// some funcs for making stuff
function light(x,y,z, color, intensity, distance, decay) {
  const lamp = new THREE.SpotLight(color, intensity, distance, 1.2, 0.5, decay)
  lamp.position.x = x
  lamp.position.y = y
  lamp.position.z = z
  lamp.target.position.set(0, 0.8, 0)
  lamp.target.updateMatrixWorld()
  lamp.castShadow = true
  lamp.shadow.mapSize.set(4096, 4096)
  lamp.shadow.bias = -0.0004
  lamp.shadow.normalBias = 0.04
  lamp.shadow.radius = 4
  lamp.shadow.blurSamples = 16
  lamp.shadow.camera.near = 0.1
  lamp.shadow.camera.far = 8
  return lamp
}

function wall(x,y,z,w,h,d) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color: 0xeeeeee, metalness: 0.01, roughness: 0.5 })
  )
  mesh.position.x = x
  mesh.position.y = y
  mesh.position.z = z
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

function col(x,z) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, .66, 20, 10),
    new THREE.MeshStandardMaterial({ color: 0xeeeeee, metalness: 0.01, roughness: 0.5 })
  )
  mesh.position.x = x
  mesh.position.y = 1.085
  mesh.position.z = z
  mesh.receiveShadow = true
  mesh.castShadow = true
  return mesh
}

function bucket(x,y,z, w, h, t) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, w, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, w-t, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 64 })
  geometry.rotateX(-Math.PI / 2)
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ color: 0xeeeeee, metalness: 0.01, roughness: 0.5 })
  )
  mesh.position.set(x, y, z)
  mesh.receiveShadow = true
  mesh.castShadow = true
  return mesh
}

function pool(x,y,z, r, c, i) {
  const geometry = new THREE.CircleGeometry(r, 64)
  geometry.rotateX(-Math.PI / 2)
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ color: 0x000000, emissive: c, emissiveIntensity: i, roughness: 0.2 })
  )
  mesh.position.set(x, y, z)
  return mesh
}

function knot(x,y,z) {
  const mesh = new THREE.Mesh(
    new THREE.TorusKnotGeometry(0.1, 0.033, 100, 50, 2, 3),
    new THREE.MeshStandardMaterial({ color: 0xeeeeee, metalness: 0.01, roughness: 0.15, envMapIntensity: 1.0 })
  )
  mesh.position.x = x
  mesh.position.y = y
  mesh.position.z = z
  return mesh
}


function mirrorFrame(x,y,z, r, w) {
  const mesh = new THREE.Mesh(
    new THREE.TorusGeometry(r + w / 2, w / 2, 24, 64),
    new THREE.MeshStandardMaterial({ color: 0x555555, metalness: 0.6, roughness: 0.35 })
  )
  mesh.position.set(x, y, z)
  mesh.receiveShadow = true
  mesh.castShadow = true
  return mesh
}

function mirror(x,y,z, d) {
  const reflection = reflector()
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(d, 64),
    new THREE.MeshBasicNodeMaterial({ colorNode: reflection })
  )
  mesh.add(reflection.target)
  mesh.position.set(x, y, z)
  return mesh
}

function makeJSWorld(scene) {
  // geometry
  scene.add(wall(0, .75, 0, 6.1, 0.1, 3))

  scene.add(wall(-3, 1.25, 0, .001, 1, 3))
  scene.add(wall(0, 1.25, -.875, .2, 1, 1.25))
  scene.add(wall(0, 1.65, 0, .2, .2, .5))
  scene.add(wall(0, 1.25, .875, .2, 1, 1.25))
  scene.add(wall(3, 1.25, 0, .001, 1, 3))
  scene.add(wall(0, 1.25, -1.5, 6, 1, .001))

  // room content
  scene.add(col(-2.5, -0.75 ))
  scene.add(col(-2.5, 0.75 ))
  scene.add(col(-0.5, -0.75 ))
  scene.add(col(-0.5, 0.75 ))

  scene.add(col(2.5, -0.75 ))
  scene.add(col(2.5, 0.75 ))
  scene.add(col(0.5, -0.75 ))
  scene.add(col(0.5, 0.75 ))

  scene.add(knot(-1.5, 1.25, 0))
  scene.add(knot(1.5, 1.25, 0))

  // some random boxes for AO
  scene.add(wall(-1.6, 0.9, 0.05, 0.2, 0.2, 0.2))
  scene.add(wall(-1.45, 0.85, 0.05, 0.1, 0.1, 0.1))
  scene.add(wall(-1.45, 0.84, 0.14, 0.08, 0.08, 0.08))
  scene.add(wall(-1.60, 1.02, -0.05, 0.1, 0.04, 0.15))
  scene.add(wall(-1.55, 1.058, 0.02, 0.15, 0.036, 0.1))

  scene.add(bucket(1.6, 0.79, 0, 0.30, 0.2, 0.05))
  scene.add(pool(1.6, 0.96, 0, 0.25, 0xff0000, 6.5))

  // mirrors for reflections
  scene.add(mirrorFrame(-1.55, 1.25, -1.499, 0.25, 0.08))
  scene.add(mirror(-1.55, 1.25, -1.499, 0.26))
  scene.add(mirrorFrame(1.55, 1.25, -1.499, 0.25, 0.08))
  scene.add(mirror(1.55, 1.25, -1.499, 0.26))

  return makeJSLights(scene)
}

function makeJSLights(scene) {
  const lighta = light(-2.6, 1.5, 0, 0xffaa99, 2.2, 5, .5)
  const lightb = light(2.6, 1.5, 0, 0x99aaff, 1.75, 5, .5)
  lighta.name = "light a"
  lightb.name = "light b"
  scene.add(lighta)
  scene.add(lightb)

  return { lights: [lighta, lightb] }
}
