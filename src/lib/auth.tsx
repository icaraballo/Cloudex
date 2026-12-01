import { useEffect, useState, type ReactNode } from 'react'
import { type Session } from '@supabase/supabase-js'
import { AuthContext } from './authContext'
import { supabase, supabaseConfigurado } from './supabase'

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
      throw new Error(error.message || 'No se pudo iniciar sesión con Google.')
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
        error.message || 'No se pudo enviar el enlace de acceso a tu correo.',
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
