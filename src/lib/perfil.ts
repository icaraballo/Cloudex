import { obtenerSupabase } from './supabase'

export type EstadoCuenta = 'activo' | 'restringido_comunidad' | 'expulsado'

export interface PerfilUsuario {
  id: string
  apodo: string | null
  esAdmin: boolean
  estadoCuenta: EstadoCuenta
  motivoSancion: string | null
}

const REGEX_APODO = /^[A-Za-z0-9ÁÉÍÓÚáéíóúÑñÜü_-]+$/

export function validarApodoLocal(valor: string): string | null {
  const limpio = valor.trim()
  if (limpio.length < 3 || limpio.length > 20) {
    return 'El apodo debe tener entre 3 y 20 caracteres.'
  }
  if (!REGEX_APODO.test(limpio)) {
    return 'Usa solo letras, números, guion (-) o guion bajo (_), sin espacios ni @.'
  }
  return null
}

interface FilaPerfilBD {
  id: string
  apodo: string | null
  es_admin: boolean | null
  estado_cuenta: EstadoCuenta | null
  motivo_sancion: string | null
}

export async function obtenerMiPerfil(
  usuarioId: string,
): Promise<PerfilUsuario> {
  const supabase = obtenerSupabase()
  const { data, error } = await supabase
    .schema('cloudex')
    .from('perfiles')
    .select('id, apodo, es_admin, estado_cuenta, motivo_sancion')
    .eq('id', usuarioId)
    .maybeSingle()

  if (error) {
    throw new Error('No pudimos cargar tu perfil.')
  }

  const fila = data as unknown as FilaPerfilBD | null
  if (!fila) {
    return {
      id: usuarioId,
      apodo: null,
      esAdmin: false,
      estadoCuenta: 'activo',
      motivoSancion: null,
    }
  }

  return {
    id: fila.id,
    apodo: fila.apodo ?? null,
    esAdmin: Boolean(fila.es_admin),
    estadoCuenta: fila.estado_cuenta ?? 'activo',
    motivoSancion: fila.motivo_sancion ?? null,
  }
}

export async function guardarApodo(apodo: string): Promise<string> {
  const errorLocal = validarApodoLocal(apodo)
  if (errorLocal) {
    throw new Error(errorLocal)
  }

  const limpio = apodo.trim()
  const supabase = obtenerSupabase()
  const { data, error } = await supabase
    .schema('cloudex')
    .rpc('definir_apodo', { p_apodo: limpio })

  if (error) {
    const msg = error.message || 'No se pudo guardar tu apodo.'
    if (
      msg.toLowerCase().includes('unique') ||
      msg.includes('ya está en uso')
    ) {
      throw new Error('Ese apodo ya está en uso. Prueba con otro.')
    }
    throw new Error(msg)
  }

  const res = data as { apodo?: string } | null
  return res?.apodo ?? limpio
}
