import file from "../settings.json" with { type: "json" }

const params = new URLSearchParams(location.search)
const quality = file.presets[params.get("quality")] ? params.get("quality") : file.quality

function parseResolution(text) {
  const [w, h] = text.split("x").map(Number)
  return w > 0 && h > 0 ? [w, h] : undefined
}

function parseHdr(text) {
  return text === "auto" ? "auto" : text === "true" ? true : text === "false" ? false : undefined
}

const overrides = {
  resolution: params.has("resolution") ? parseResolution(params.get("resolution")) : undefined,
  hdr: params.has("hdr") ? parseHdr(params.get("hdr")) : undefined,
  fov: params.has("fov") && Number(params.get("fov")) > 0 ? Number(params.get("fov")) : undefined,
}

const merged = { ...file.presets[quality] }
Object.entries(overrides).forEach(([key, value]) => value !== undefined && (merged[key] = value))

export const settings = Object.freeze({
  ...merged,
  quality,
  aspect: merged.resolution[0] / merged.resolution[1],
})
