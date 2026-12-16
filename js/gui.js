import GUI from "lil-gui";
import { hdrCapable } from "./renderer.js";
import { settings } from "./settings.js";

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

export function makeGUI({ lights, startBake, setHdr, setProbesVisible, setGI, setAO, setGodRays, setGodRayDensity }) {
  const gui = new GUI()
  const lightFolder = gui.addFolder("Lights")

  lights.forEach((light, i) => {
    lightFolder.add(light, "intensity", 0, 10)
      .name(light.name || `light ${i + 1}`)
      .onFinishChange(startBake)
  })

  const renderOpts = { hdr: hdrCapable, probes: false, gi: true, ao: settings.ao.enabled, rays: true, rayDensity: 1 }
  const renderFolder = gui.addFolder("Render").close()
  renderFolder.add(renderOpts, "hdr").name("hdr output").onChange(setHdr)
  renderFolder.add(renderOpts, "gi").name("global illumination").onChange(setGI)
  renderFolder.add(renderOpts, "ao").name("ambient occlusion").onChange(setAO)
  renderFolder.add(renderOpts, "probes").name("show light probes").onChange(setProbesVisible)
  renderFolder.add(renderOpts, "rays").name("god rays").onChange(setGodRays)
  renderFolder.add(renderOpts, "rayDensity", 0, 5).name("god ray density").onChange(setGodRayDensity)
  return gui
}
