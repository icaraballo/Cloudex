import { obtenerSupabase } from './supabase'

/**
 * Pide a la Edge Function `borrar-cuenta` que borre para siempre la cuenta de
 * la sesión actual: fotos, dibujos, análisis, votos y correo.
 */
export async function borrarMiCuenta(): Promise<void> {
  const supabase = obtenerSupabase()
  const {
    data: { session },
  } = await supabase.auth.getSession()
  if (!session?.access_token) {
    throw new Error('Debes iniciar sesión para borrar tu cuenta.')
  }

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string
  const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string

  let respuesta: Response
  try {
    respuesta = await fetch(`${supabaseUrl}/functions/v1/borrar-cuenta`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        apikey: supabaseAnonKey,
      },
    })
  } catch {
    throw new Error(
      'No se pudo conectar con el servidor. Comprueba tu conexión a internet e inténtalo de nuevo.',
    )
  }

  if (!respuesta.ok) {
    const cuerpo = (await respuesta.json().catch(() => null)) as {
      error?: string
    } | null
    throw new Error(
      cuerpo?.error || 'No se pudo borrar tu cuenta. Inténtalo de nuevo.',
    )
  }
}
