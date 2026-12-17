import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { settings } from "./settings.js";
import { verticalFov } from "./projection.js";

// TODO: camera position/properties will be configurable, but not right now
export function makeCamera(canvas) {
  const camera = new THREE.PerspectiveCamera(verticalFov(settings.fov), settings.aspect, 0.1, 1000)
  camera.position.set(-4, 2, 5);
  camera.lookAt(0, 1, 0);

  const controls = new OrbitControls(camera, canvas)
  controls.target.set(0, 1, 0)
  controls.enableDamping = true

  return { camera, controls }
}
