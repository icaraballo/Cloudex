import { createContext, useContext } from 'react'
import { type Session, type User } from '@supabase/supabase-js'

export interface ContextoAuth {
  usuario: User | null
  sesion: Session | null
  cargando: boolean
  configurado: boolean
  entrarConGoogle: () => Promise<void>
  entrarConEmail: (email: string) => Promise<void>
  cerrarSesion: () => Promise<void>
}

export const AuthContext = createContext<ContextoAuth | null>(null)

export function useAuth(): ContextoAuth {
  const contexto = useContext(AuthContext)
  if (!contexto) {
    throw new Error('useAuth debe usarse dentro de ProveedorAuth')
  }
  return contexto
}
