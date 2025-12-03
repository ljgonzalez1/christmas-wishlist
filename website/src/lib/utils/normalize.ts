/**
 * Normaliza un nombre de usuario para comparación
 * - Case insensitive (convierte a minúsculas)
 * - Quita espacios al inicio y al final
 * - Quita tildes y diacríticos
 * - Espacios junto a caracteres con tilde quedan omitidos
 *
 * Ejemplos:
 * "nás 'd" === "nas ' d" === "nas'd" === "ñasd" === "  ÑasD  "
 * "nas d" !== "nás 'd" (espacio sin tilde se mantiene)
 */
export const normalizeUserName = (name: string): string => {
  // 1. Trim espacios al inicio y final
  let normalized = name.trim();

  // 2. Convertir a minúsculas
  normalized = normalized.toLowerCase();

  // 3. Quitar tildes y diacríticos usando normalización Unicode
  // NFD separa los caracteres de sus diacríticos
  normalized = normalized.normalize('NFD');

  // 4. Remover espacios que están junto a diacríticos
  // Primero, quitar espacios antes y después de diacríticos
  normalized = normalized.replace(/\s*([\u0300-\u036f])\s*/g, '$1');

  // 5. Quitar todos los diacríticos (marcas de combinación)
  normalized = normalized.replace(/[\u0300-\u036f]/g, '');

  // 6. Normalizar espacios múltiples a uno solo
  normalized = normalized.replace(/\s+/g, ' ');

  return normalized;
};

/**
 * Compara dos nombres de usuario de forma normalizada
 */
export const areNamesEqual = (name1: string, name2: string): boolean => {
  return normalizeUserName(name1) === normalizeUserName(name2);
};
