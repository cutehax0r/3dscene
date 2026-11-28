import GUI from "lil-gui";
import { hdrCapable } from "./renderer.js";

// TODO: This is kinda terrible. I think what needs to happen is a total redesign.
// Like maybe we can build a GUI with debug tools for frame timing etc.
//
// We should also probably have ways to toggle features just here without needing the manual
// configuration. Like HDR, AO, GI probe display, etc.  Same with stuff like render size
//
// Camera config (angle, fps, motion blur, focus point, DOF settings, etc)
//
// Post processing effect intensity: bloom/etc.
//
// and all the future stuff that is coming (skyboxes, sound options, etc)
//
// For now you just have to pass in all the stuff that you to control with the UI
// maybe just pass in the whole renderer?

export function makeGUI({ lighta, lightb, startBake, setHdr }) {
  const gui = new GUI()
  const lightFolder = gui.addFolder("Lights")

  lightFolder.add(lighta, "intensity", 0, 10).name("light a").onFinishChange(startBake)
  lightFolder.add(lightb, "intensity", 0, 10).name("light b").onFinishChange(startBake)

  const renderOpts = { hdr: true }
  const renderFolder = gui.addFolder("Render").close()
  renderFolder.add(renderOpts, "hdr").name("hdr output").onChange(setHdr)
  return gui
}
