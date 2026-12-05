import * as THREE from "three";
import { uniform, float, screenUV, screenCoordinate, interleavedGradientNoise, pass } from "three/tsl";

export function makeFog(zones, lights, camera, prePass) {
  const density = uniform(1)
  const amount = uniform(1)
  const depth = prePass.getTextureNode("depth").sample(screenUV).r

  const fogScene = new THREE.Scene()
  zones.forEach((zone) => {
    const material = new THREE.VolumeNodeMaterial()
    material.steps = zone.steps
    material.offsetNode = interleavedGradientNoise(screenCoordinate)
    material.depthNode = depth
    material.scatteringNode = () => density.mul(float(zone.density)).mul(100)
    material.blending = THREE.AdditiveBlending

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material)
    mesh.position.set(...zone.loc)
    mesh.scale.set(...zone.size)
    mesh.frustumCulled = false
    fogScene.add(mesh)
  })

  // the lights stay parented to the world scene, the fog scene only borrows them to light the volume
  lights
    .filter((light) => light.userData.godrays !== false && light.userData.godrays !== 0)
    .forEach((light) => fogScene.children.push(light))

  const fogPass = pass(fogScene, camera)
  const fogColor = fogPass.getTextureNode().rgb.mul(amount)

  function setGodRays(on) {
    amount.value = on ? 1 : 0
  }

  function setGodRayDensity(value) {
    density.value = value
  }

  return { fogColor, setGodRays, setGodRayDensity }
}
