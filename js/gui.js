import GUI from "lil-gui";
import { hdrCapable } from "./renderer.js";
import { settings } from "./settings.js";

// For now you just have to pass in all the stuff that you to control with the UI
// maybe just pass in the whole renderer?

export function makeGUI({ lights, startBake, setHdr, setProbesVisible, setGI, setAO, setGodRays, setGodRayDensity, setProjection }) {
  const gui = new GUI()
  const renderOpts = { hdr: hdrCapable }
  const renderFolder = gui.addFolder("Render").close()
  renderFolder.add(renderOpts, "hdr").name("hdr output").onChange(setHdr)
  const projectionOpts = { fov: settings.fov, d: settings.projection.d }
  const projectionFolder = gui.addFolder("Projection")
  const applyProjection = () => setProjection(projectionOpts.fov, projectionOpts.d)
  projectionFolder.add(projectionOpts, "fov", 15, 150, 1).name("horizontal fov").onChange(applyProjection)
  projectionFolder.add(projectionOpts, "d", 0, 1, 0.01).name("panini").onChange(applyProjection)
  return gui
}
