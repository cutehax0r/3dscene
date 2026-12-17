import { uniform, float, screenUV, sqrt, max, convertToTexture } from "three/tsl";
import { settings } from "./settings.js";

const radians = (degrees) => degrees * Math.PI / 180

export function verticalFov(horizontal) {
  return 2 * Math.atan(Math.tan(radians(horizontal) / 2) / settings.aspect) * 180 / Math.PI
}

function paniniHalfWidth(horizontal, d) {
  const half = radians(horizontal) / 2
  return (d + 1) * Math.sin(half) / (d + Math.cos(half))
}

export function makeProjection(renderer, camera, passes) {
  const [width, height] = settings.resolution
  const textureLimit = renderer.backend.device?.limits?.maxTextureDimension2D ?? 8192
  const state = { fov: settings.fov, d: settings.projection.d }
  const distance = uniform(state.d)
  const halfWidth = uniform(1)
  const tanHalf = uniform(1)
  const sources = []
  let scale = 1

  function apply() {
    const half = radians(state.fov) / 2
    const edge = paniniHalfWidth(state.fov, state.d)
    scale = Math.max(1, Math.min(Math.tan(half) / edge, textureLimit / Math.max(width, height)))
    camera.fov = verticalFov(state.fov)
    camera.updateProjectionMatrix()
    distance.value = state.d
    halfWidth.value = edge
    tanHalf.value = Math.tan(half)
    passes.forEach((p) => p.setResolutionScale(scale))
    sources.forEach((s) => s.setResolutionScale(scale))
  }

  // the scene is rendered rectilinear with the same horizontal fov, at enough extra resolution that
  // the centre of the frame has the same pixel density as the output. each output pixel then
  // works out which rectilinear ray the panini mapping says it should see and looks that up.
  function warp(color) {
    const source = convertToTexture(color)
    sources.push(source)
    const p = screenUV.sub(0.5).mul(2)
    const x = p.x.mul(halfWidth)
    const k = x.mul(x).div(distance.add(1).mul(distance.add(1)))
    const cosLon = sqrt(max(float(1).add(k.mul(float(1).sub(distance.mul(distance)))), 0)).sub(k.mul(distance)).div(k.add(1))
    const stretch = distance.add(1).div(distance.add(cosLon))
    const sourceUV = p.mul(halfWidth.div(stretch.mul(cosLon).mul(tanHalf))).mul(0.5).add(0.5)
    return source.sample(sourceUV)
  }

  function set(fov, d) {
    state.fov = fov
    state.d = d
    apply()
  }

  apply()

  return {
    warp,
    set,
    active: () => state.d > 0,
    viewSize: () => [Math.floor(width * scale), Math.floor(height * scale)],
  }
}
