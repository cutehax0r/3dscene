import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

// TODO: camera position/properties will be configurable, but not right now
export function makeCamera(canvas) {
  const camera = new THREE.PerspectiveCamera(75, (16/9), 0.1, 1000)
  camera.position.set(-4, 2, 5);
  camera.lookAt(0, 1, 0);

  const controls = new OrbitControls(camera, canvas)
  controls.target.set(0, 1, 0)
  controls.enableDamping = true

  window.addEventListener('resize', () => {
    camera.aspect = canvas.clientWidth / canvas.clientHeight
    camera.updateProjectionMatrix()
  })

  return { camera, controls }
}
