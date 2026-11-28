import * as THREE from "three";

export const canvas = document.querySelector("#scene")
export const hdrCapable = window.matchMedia("(dynamic-range: high)").matches
export const sdrToneMapping = THREE.AgXToneMapping
export const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, outputType: hdrCapable ? THREE.HalfFloatType : undefined })

// TODO: configurable resolution for 'offline' rendering
renderer.setPixelRatio(1) // disable retina rendering: renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
renderer.setSize(1920, 1080, false)
renderer.setClearColor(0x000000) // this contributes to GI lighting
// renderer.lighting = new ClusteredLighting()
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.VSMShadowMap
renderer.toneMapping = hdrCapable ? THREE.NoToneMapping : sdrToneMapping
renderer.toneMappingExposure = 0.97
