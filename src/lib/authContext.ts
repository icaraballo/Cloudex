import { createContext, useContext } from 'react'
import { type Session, type User } from '@supabase/supabase-js'
import { type PerfilUsuario } from './perfil'

export interface ContextoAuth {
  usuario: User | null
  sesion: Session | null
  perfil: PerfilUsuario | null
  cargando: boolean
  cargandoPerfil: boolean
  configurado: boolean
  entrarConGoogle: () => Promise<void>
  entrarConEmail: (email: string) => Promise<void>
  cerrarSesion: () => Promise<void>
  recargarPerfil: () => Promise<void>
  actualizarApodoLocal: (apodo: string) => void
}

export const AuthContext = createContext<ContextoAuth | null>(null)

export function useAuth(): ContextoAuth {
  const contexto = useContext(AuthContext)
  if (!contexto) {
    throw new Error('useAuth debe usarse dentro de ProveedorAuth')
  }
  return contexto
}
