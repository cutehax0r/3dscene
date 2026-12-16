import { LightProbeGrid } from "three/addons/lighting/LightProbeGrid.js";
import { LightProbeGridHelper } from "three/addons/helpers/LightProbeGridHelper.js";
import { settings } from "./settings.js";

const product = (count) => count.reduce((a, b) => a * b, 1)

function scaleCount(count, density, limit) {
  const scaled = count.map((c) => Math.max(1, Math.round(c * density)))
  if (product(scaled) <= limit) return scaled
  const shrink = Math.cbrt(limit / product(scaled))
  const capped = scaled.map((c) => Math.max(1, Math.floor(c * shrink)))
  console.warn(`light probe grid ${scaled.join("x")} exceeds the ${limit} probe limit, using ${capped.join("x")}`)
  return capped
}

export function makeGI(renderer, scene, rawProbeconf) {
  const limit = renderer.backend.device?.limits?.maxTextureDimension2D ?? 8192
  const probeconf = rawProbeconf.map((grid) => ({
    ...grid,
    count: scaleCount(grid.count, settings.gi.density, limit),
    bounces: settings.gi.bounces ?? grid.bounces,
    bakerate: settings.gi.bakeRate ?? grid.bakerate,
  }))
  const cubemapSize = settings.gi.cubemapSize

  const probes = probeconf.map((grid) => {
    const g = new LightProbeGrid(...grid.size, ...grid.count)
    g.position.set(...grid.loc)
    g.bake(renderer, scene, { cubemapSize, near: 0.05, far: 12, bounces: grid.bounces })
    return g
  })
  probes.forEach((g) => scene.add(g))

  const helpers = probes.map((g) => {
    const h = new LightProbeGridHelper(g)
    h.visible = false
    scene.add(h)
    return h
  })
  let showProbes = false
  let giOn = true

  function setGI(on) {
    giOn = on
    probes.forEach((g) => g.visible = on)
  }

  function setProbesVisible(on) {
    showProbes = on
    helpers.forEach((h) => h.visible = on)
  }

  const bakeJobs = probeconf.map(() => ({ running: false, pass: 0, next: 0 }))

  function startBake() {
    bakeJobs.forEach((job) => Object.assign(job, { running: true, pass: 0, next: 0 }))
  }

  function stepBake() {
    if (!bakeJobs.some((job) => job.running)) return
    probeconf.forEach((conf, i) => {
      const job = bakeJobs[i]
      if (!job.running) return
      const totalProbes = product(conf.count)
      let budget = Math.max(1, Math.floor(conf.bakerate * totalProbes))
      probes.forEach((g) => g.visible = false)
      helpers.forEach((h) => h.visible = false)
      while (budget > 0 && job.running) {
        const count = Math.min(budget, totalProbes - job.next)
        probes[i].bake(renderer, scene, { cubemapSize, near: 0.05, far: 10, start: job.next, count, pass: job.pass })
        budget -= count
        job.next += count
        if (job.next >= totalProbes) {
          job.next = 0
          job.pass++
        }
        if (job.pass > conf.bounces) {
          job.running = false
        }
      }
      probes.forEach((g) => g.visible = giOn)
      helpers.forEach((h) => h.visible = showProbes)
    })
  }

  return { startBake, stepBake, setProbesVisible, setGI }
}
