import { pass, mrt, uniform, normalView, builtinAOContext, screenUV, mix, convertToTexture } from "three/tsl";
import { ao } from "three/addons/tsl/display/GTAONode.js";
import { denoise } from "three/addons/tsl/display/DenoiseNode.js";

export function makeAO(scene, camera) {
  const prePass = pass(scene, camera)
  prePass.setMRT(mrt({ output: normalView }))

  const aoPass = ao(prePass.getTextureNode("depth"), prePass.getTextureNode(), camera)
  aoPass.resolutionScale = 0.5 // lower resolution to have better speed

  const aoDenoised = convertToTexture(denoise(aoPass.getTextureNode(), prePass.getTextureNode("depth"), prePass.getTextureNode(), camera))

  const aoStrength = 0.75 // tone down AO a bit, 0.75 just looks nicer
  const aoAmount = uniform(aoStrength)
  const context = builtinAOContext(mix(1, aoDenoised.sample(screenUV).r, aoAmount))

  function setAO(on) {
    aoAmount.value = on ? aoStrength : 0
  }

  return { context, setAO, prePass }
}
