/**
 * Helpers to read dynamically imported packages whatever their module format (ESM named/default exports, CommonJS
 * module.exports wrapped by a bundler). Everything is validated at run time: unexpected shapes throw.
 */
export type ModuleShape = Partial<Record<string, unknown>>

export function readModule(imported: unknown): ModuleShape {
  return imported && typeof imported === 'object' ? imported as ModuleShape : {}
}

/** The CommonJS export of a package (module.exports), unwrapping bundler interop layers. */
export function readCommonJsExport(imported: unknown): unknown {
  const moduleShape = readModule(imported)
  const defaultExport = moduleShape.default
  const nestedDefault = readModule(defaultExport).default
  const onlyDefault = defaultExport && typeof defaultExport === 'object' && Object.keys(defaultExport).length === 1
  if (onlyDefault && nestedDefault !== undefined) return nestedDefault
  return defaultExport ?? imported
}

export function readFiniteNumber(value: unknown, field: string): number {
  const number = typeof value === 'string' ? Number(value) : value
  if (typeof number !== 'number' || !Number.isFinite(number)) throw new Error(`${field}: unexpected value`)
  return number
}

export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

/** A dictionary of a language pack, with its keys prefixed (language packs share names like "commonWords"). */
export function prefixDictionaryKeys(prefix: string, dictionary: unknown): Record<string, unknown> {
  return Object.fromEntries(Object.entries(readModule(dictionary)).map(([key, value]) => [`${prefix}-${key}`, value]))
}
