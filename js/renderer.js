import * as THREE from "three";
import { settings } from "./settings.js";

export const canvas = document.querySelector("#scene")
export const hdrCapable = settings.hdr === "auto" ? window.matchMedia("(dynamic-range: high)").matches : settings.hdr
export const sdrToneMapping = THREE.AgXToneMapping
export const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, outputType: hdrCapable ? THREE.HalfFloatType : undefined })

renderer.setPixelRatio(1) // disable retina rendering: renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
renderer.setSize(...settings.resolution, false)
canvas.style.aspectRatio = `${settings.resolution[0]} / ${settings.resolution[1]}`
renderer.setClearColor(0x000000) // this contributes to GI lighting
// renderer.lighting = new ClusteredLighting()
renderer.shadowMap.enabled = settings.shadows.mode !== "off"
renderer.shadowMap.type = THREE.VSMShadowMap
renderer.toneMapping = hdrCapable ? THREE.NoToneMapping : sdrToneMapping
renderer.toneMappingExposure = settings.exposure
