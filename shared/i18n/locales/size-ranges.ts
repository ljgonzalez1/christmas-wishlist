/** "36", "38", … "48": numeric sizes between two values (half steps print as "8.5" or "8,5"). */
export function listNumericSizes(first: number, last: number, step: number, decimalSeparator = '.'): string[] {
  const sizes: string[] = []
  for (let size = first; size <= last + 1e-9; size += step) sizes.push(String(Math.round(size * 10) / 10).replace('.', decimalSeparator))
  return sizes
}

export const LETTER_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL']
