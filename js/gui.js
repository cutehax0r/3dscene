import GUI from "lil-gui";
import { hdrCapable } from "./renderer.js";
import { settings } from "./settings.js";

// For now you just have to pass in all the stuff that you to control with the UI
// maybe just pass in the whole renderer?

export function makeGUI({ lights, startBake, setHdr, setProbesVisible, setGI, setAO, setGodRays, setGodRayDensity }) {
  const gui = new GUI()
  const renderOpts = { hdr: hdrCapable }
  const renderFolder = gui.addFolder("Render").close()
  renderFolder.add(renderOpts, "hdr").name("hdr output").onChange(setHdr)
  return gui
}
