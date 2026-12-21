import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { type Session } from '@supabase/supabase-js'
import { AuthContext } from './authContext'
import {
  abrirNavegadorSistema,
  cerrarNavegadorSistema,
  esAppNativa,
  escucharUrlEntrada,
  obtenerUrlArranque,
  URL_RETORNO_AUTH_NATIVO,
} from './nativo'
import { obtenerMiPerfil, type PerfilUsuario } from './perfil'
import { supabase, supabaseConfigurado } from './supabase'

async function completarSesionDesdeUrlNativa(urlCruda: string): Promise<void> {
  if (!supabase || !urlCruda.startsWith('icaraballo.cloudex://')) return

  await cerrarNavegadorSistema()

  let url: URL
  try {
    url = new URL(urlCruda)
  } catch {
    return
  }

  const codigo = url.searchParams.get('code')
  if (codigo) {
    await supabase.auth.exchangeCodeForSession(codigo)
    return
  }

  const hash = url.hash.startsWith('#') ? url.hash.slice(1) : url.hash
  if (!hash) return
  const parametrosHash = new URLSearchParams(hash)
  const accessToken = parametrosHash.get('access_token')
  const refreshToken = parametrosHash.get('refresh_token')
  if (accessToken && refreshToken) {
    await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    })
  }
}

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
  const [perfil, setPerfil] = useState<PerfilUsuario | null>(null)
  const [cargandoPerfil, setCargandoPerfil] = useState<boolean>(false)

  const usuarioId = sesion?.user?.id ?? null

  const cargarPerfil = useCallback(async (uid: string) => {
    setCargandoPerfil(true)
    try {
      const datos = await obtenerMiPerfil(uid)
      setPerfil(datos)
    } catch {
      setPerfil({
        id: uid,
        apodo: null,
        esAdmin: false,
        estadoCuenta: 'activo',
        motivoSancion: null,
      })
    } finally {
      setCargandoPerfil(false)
    }
  }, [])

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

    let dejarDeEscucharUrl = () => {}
    if (esAppNativa()) {
      void obtenerUrlArranque().then((url) => {
        if (activo && url) {
          void completarSesionDesdeUrlNativa(url)
        }
      })
      dejarDeEscucharUrl = escucharUrlEntrada((url) => {
        void completarSesionDesdeUrlNativa(url)
      })
    }

    return () => {
      activo = false
      subscription.unsubscribe()
      dejarDeEscucharUrl()
    }
  }, [])

  useEffect(() => {
    if (!usuarioId) return
    let activo = true
    obtenerMiPerfil(usuarioId)
      .then((datos) => {
        if (activo) {
          setPerfil(datos)
          setCargandoPerfil(false)
        }
      })
      .catch(() => {
        if (activo) {
          setPerfil({
            id: usuarioId,
            apodo: null,
            esAdmin: false,
            estadoCuenta: 'activo',
            motivoSancion: null,
          })
          setCargandoPerfil(false)
        }
      })
    return () => {
      activo = false
    }
  }, [usuarioId])

  async function entrarConGoogle(): Promise<void> {
    if (!supabase) {
      throw new Error('Supabase no está configurado en .env.')
    }
    if (esAppNativa()) {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: URL_RETORNO_AUTH_NATIVO,
          skipBrowserRedirect: true,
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
      if (!data?.url) {
        throw new Error(
          'No se pudo abrir la pantalla de acceso con Google. Inténtalo de nuevo.',
        )
      }
      await abrirNavegadorSistema(data.url)
      return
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
        emailRedirectTo: esAppNativa()
          ? URL_RETORNO_AUTH_NATIVO
          : `${window.location.origin}/`,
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
    setPerfil(null)
  }

  const recargarPerfil = useCallback(async () => {
    if (!usuarioId) return
    await cargarPerfil(usuarioId)
  }, [usuarioId, cargarPerfil])

  const actualizarApodoLocal = useCallback(
    (apodo: string) => {
      setPerfil((anterior) => {
        if (anterior) {
          return { ...anterior, apodo }
        }
        if (!usuarioId) return null
        return {
          id: usuarioId,
          apodo,
          esAdmin: false,
          estadoCuenta: 'activo',
          motivoSancion: null,
        }
      })
    },
    [usuarioId],
  )

  const perfilActual =
    usuarioId && perfil && perfil.id === usuarioId ? perfil : null
  const cargandoPerfilActual =
    Boolean(usuarioId) && (!perfilActual || cargandoPerfil)

  return (
    <AuthContext.Provider
      value={{
        usuario: sesion?.user ?? null,
        sesion,
        perfil: perfilActual,
        cargando,
        cargandoPerfil: cargandoPerfilActual,
        configurado: supabaseConfigurado,
        entrarConGoogle,
        entrarConEmail,
        cerrarSesion,
        recargarPerfil,
        actualizarApodoLocal,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
