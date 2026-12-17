import { pass, mrt, uniform, normalView, builtinAOContext, screenUV, mix, convertToTexture } from "three/tsl";
import { ao } from "three/addons/tsl/display/GTAONode.js";
import { denoise } from "three/addons/tsl/display/DenoiseNode.js";
import { settings } from "./settings.js";
import { sampleIndex } from "./aa.js";

export function makeAO(scene, camera) {
  const prePass = pass(scene, camera)
  prePass.setMRT(mrt({ output: normalView }))

  if (!settings.ao.enabled) return { context: undefined, setAO: () => {}, prePass }

  const aoPass = ao(prePass.getTextureNode("depth"), prePass.getTextureNode(), camera)
  aoPass.resolutionScale = settings.ao.resolutionScale
  aoPass.radius.value = settings.ao.radius
  aoPass.samples.value = settings.ao.samples
  aoPass.useTemporalFiltering = settings.aa.samples > 1

  const denoisePass = denoise(aoPass.getTextureNode(), prePass.getTextureNode("depth"), prePass.getTextureNode(), camera)
  denoisePass.index = sampleIndex
  denoisePass.radius.value = settings.ao.denoise / 100 * settings.resolution[1] * settings.ao.resolutionScale
  const aoDenoised = convertToTexture(denoisePass)

  const aoStrength = settings.ao.strength
  const aoAmount = uniform(aoStrength)
  const context = builtinAOContext(mix(1, aoDenoised.sample(screenUV).r, aoAmount))

  function setAO(on) {
    aoAmount.value = on ? aoStrength : 0
  }

  return { context, setAO, prePass }
}
