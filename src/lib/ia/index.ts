import {
  esquemaRespuestaIA,
  type ProveedorIAId,
  type ResultadoAnalisis,
} from '../analisis'
import { proveedorMock } from './mock'
import { type EntradaAnalisis, type ProveedorIA } from './tipos'

export type { EntradaAnalisis, ProveedorIA }

const MAX_INTENTOS_VALIDACION = 2

/**
 * En desarrollo (hito 3) el proveedor por defecto es `mock` (coste cero).
 * A partir del hito 4 los proveedores reales vivirán exclusivamente en la
 * Edge Function `analizar` de Supabase; la web nunca lleva claves ni habla con la IA.
 */
function obtenerProveedor(id: ProveedorIAId = 'mock'): ProveedorIA {
  if (id === 'mock') {
    return proveedorMock
  }
  throw new Error(
    `El proveedor «${id}» solo puede ejecutarse desde la Edge Function del servidor.`,
  )
}

/**
 * Analiza una foto con trazo mediante el proveedor activo y valida la respuesta con zod.
 * Si el JSON no cumple el esquema, reintenta una vez antes de devolver un error amable.
 */
export async function analizarFoto(
  entrada: EntradaAnalisis,
  proveedorPersonalizado?: ProveedorIA,
): Promise<ResultadoAnalisis> {
  const proveedor = proveedorPersonalizado ?? obtenerProveedor('mock')

  for (let intento = 1; intento <= MAX_INTENTOS_VALIDACION; intento++) {
    const respuestaCruda = await proveedor.analizar(entrada)
    const validacion = esquemaRespuestaIA.safeParse(respuestaCruda)

    if (validacion.success) {
      return {
        proveedor: proveedor.id,
        modelo: proveedor.modelo,
        creadoEn: new Date().toISOString(),
        respuesta: validacion.data,
      }
    }
  }

  throw new Error(
    'No pudimos interpretar la respuesta del análisis. Inténtalo de nuevo en unos segundos.',
  )
}
