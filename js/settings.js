import file from "../settings.json" with { type: "json" }

const params = new URLSearchParams(location.search)
const quality = file.presets[params.get("quality")] ? params.get("quality") : file.quality

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

function deepMerge(base, extra) {
  const out = { ...base }
  Object.entries(extra).forEach(([key, value]) => {
    out[key] = isObject(value) && isObject(out[key]) ? deepMerge(out[key], value) : value
  })
  return out
}

function deepFreeze(value) {
  if (isObject(value) || Array.isArray(value)) Object.values(value).forEach(deepFreeze)
  return Object.freeze(value)
}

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
const defined = Object.fromEntries(Object.entries(overrides).filter(([, value]) => value !== undefined))

const merged = deepMerge(deepMerge(file._default, file.presets[quality]), defined)

export const settings = deepFreeze({
  ...merged,
  quality,
  aspect: merged.resolution[0] / merged.resolution[1],
})
