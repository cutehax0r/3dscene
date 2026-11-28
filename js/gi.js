import { LightProbeGrid } from "three/addons/lighting/LightProbeGrid.js";

export function makeGI(renderer, scene, probeconf) {
  const probes = probeconf.map((grid) => {
    const g = new LightProbeGrid(...grid.size, ...grid.count)
    g.position.set(...grid.loc)
    g.bake(renderer, scene, { cubemapSize: 8, near: 0.05, far: 10, bounces: grid.bounces })
    return g
  })
  probes.forEach((g) => scene.add(g))

  const bakeJobs = probeconf.map(() => ({ running: false, pass: 0, next: 0 }))

  function startBake() {
    bakeJobs.forEach((job) => Object.assign(job, { running: true, pass: 0, next: 0 }))
  }

  function stepBake() {
    if (!bakeJobs.some((job) => job.running)) return
    probeconf.forEach((conf, i) => {
      const job = bakeJobs[i]
      if (!job.running) return
      const totalProbes = conf.count[0] * conf.count[1] * conf.count[2]
      const count = Math.min(Math.max(1, Math.floor(conf.bakerate * totalProbes)), totalProbes - job.next)
      probes.forEach((g) => g.visible = false)
      probes[i].bake(renderer, scene, { cubemapSize: 8, near: 0.05, far: 10, start: job.next, count, pass: job.pass })
      probes.forEach((g) => g.visible = true)

      job.next += count
      if (job.next >= totalProbes) {
        job.next = 0
        job.pass++
      }
      if (job.pass > conf.bounces) {
        job.running = false
      }
    })
  }

  return { startBake, stepBake }
}
