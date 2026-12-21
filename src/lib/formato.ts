/**
 * Formatea una nota usando coma decimal en español (`8,2` en lugar de `8.2`).
 * Si `siempreDecimal` es `false` (por defecto), los enteros se muestran sin `,0`.
 */
export function formatearNota(nota: number, siempreDecimal = false): string {
  if (!siempreDecimal && Number.isInteger(nota)) {
    return String(nota)
  }
  return nota.toFixed(1).replace('.', ',')
}
