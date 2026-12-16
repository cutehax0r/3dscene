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

function parseValue(text) {
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

function setPath(target, path, value) {
  const keys = path.split(".")
  if (keys.some((key) => key === "__proto__" || key === "constructor" || key === "prototype")) return
  const last = keys.pop()
  const parent = keys.reduce((node, key) => (node[key] ??= {}), target)
  parent[last] = value
}

const overrides = {}
const resolution = params.has("resolution") ? parseResolution(params.get("resolution")) : undefined
if (resolution) overrides.resolution = resolution
params.forEach((value, key) => {
  if (key !== "quality" && key !== "resolution") setPath(overrides, key, parseValue(value))
})

const merged = deepMerge(deepMerge(file._default, file.presets[quality]), overrides)

export const settings = deepFreeze({
  ...merged,
  quality,
  aspect: merged.resolution[0] / merged.resolution[1],
})
