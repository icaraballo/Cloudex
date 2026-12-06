import { useEffect, useState, type ReactNode } from 'react'
import { type Session } from '@supabase/supabase-js'
import { AuthContext } from './authContext'
import { supabase, supabaseConfigurado } from './supabase'

function traducirErrorAuth(
  mensaje: string | undefined,
  respaldo: string,
): string {
  if (!mensaje) return respaldo
  const texto = mensaje.toLowerCase()
  if (texto.includes('failed to fetch') || texto.includes('network')) {
    return 'No se pudo conectar con el servidor. Comprueba tu conexión a internet.'
  }
  if (texto.includes('rate limit') || texto.includes('too many requests')) {
    return 'Has hecho demasiados intentos seguidos. Espera un minuto y vuelve a probar.'
  }
  if (
    texto.includes('invalid email') ||
    texto.includes('unable to validate email')
  ) {
    return 'Ese correo electrónico no parece válido.'
  }
  return respaldo
}

export function ProveedorAuth({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Session | null>(null)
  const [cargando, setCargando] = useState<boolean>(supabaseConfigurado)

  useEffect(() => {
    if (!supabase) return

    let activo = true
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (activo) {
          setSesion(data.session)
          setCargando(false)
        }
      })
      .catch(() => {
        if (activo) {
          setCargando(false)
        }
      })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_evento, nuevaSesion) => {
      setSesion(nuevaSesion)
      setCargando(false)
    })

    return () => {
      activo = false
      subscription.unsubscribe()
    }
  }, [])

  async function entrarConGoogle(): Promise<void> {
    if (!supabase) {
      throw new Error('Supabase no está configurado en .env.')
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/`,
      },
    })
    if (error) {
      throw new Error(
        traducirErrorAuth(
          error.message,
          'No se pudo iniciar sesión con Google. Inténtalo de nuevo.',
        ),
      )
    }
  }

  async function entrarConEmail(email: string): Promise<void> {
    if (!supabase) {
      throw new Error('Supabase no está configurado en .env.')
    }
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        emailRedirectTo: `${window.location.origin}/`,
      },
    })
    if (error) {
      throw new Error(
        traducirErrorAuth(
          error.message,
          'No se pudo enviar el enlace de acceso a tu correo. Inténtalo de nuevo.',
        ),
      )
    }
  }

  async function cerrarSesion(): Promise<void> {
    if (!supabase) return
    await supabase.auth.signOut()
  }

  return (
    <AuthContext.Provider
      value={{
        usuario: sesion?.user ?? null,
        sesion,
        cargando,
        configurado: supabaseConfigurado,
        entrarConGoogle,
        entrarConEmail,
        cerrarSesion,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
