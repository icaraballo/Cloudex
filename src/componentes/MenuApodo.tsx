import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useAuth } from '../lib/authContext'
import Icono from './Icono'

/**
 * Chip con el apodo que abre un menú: cambiar apodo, Admin (solo
 * administradores), cerrar sesión y borrar la cuenta.
 */
export default function MenuApodo() {
  const navegar = useNavigate()
  const { perfil, cerrarSesion } = useAuth()
  const [abierto, setAbierto] = useState(false)
  const raizRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!abierto) return
    function alPulsarFuera(e: PointerEvent) {
      if (!raizRef.current?.contains(e.target as Node)) setAbierto(false)
    }
    function alPulsarTecla(e: KeyboardEvent) {
      if (e.key === 'Escape') setAbierto(false)
    }
    document.addEventListener('pointerdown', alPulsarFuera)
    document.addEventListener('keydown', alPulsarTecla)
    return () => {
      document.removeEventListener('pointerdown', alPulsarFuera)
      document.removeEventListener('keydown', alPulsarTecla)
    }
  }, [abierto])

  if (!perfil?.apodo) return null

  return (
    <div className="menu-apodo" ref={raizRef}>
      <button
        type="button"
        className="chip-cristal"
        aria-haspopup="menu"
        aria-expanded={abierto}
        onClick={() => setAbierto((v) => !v)}
      >
        @{perfil.apodo}
        <Icono nombre="flechaAbajo" tamano={16} />
      </button>

      {abierto && (
        <div className="menu-apodo-lista" role="menu">
          <button
            type="button"
            role="menuitem"
            className="menu-apodo-item"
            onClick={() => navegar('/apodo')}
          >
            <Icono nombre="lapiz" tamano={18} />
            Cambiar apodo
          </button>
          {perfil.esAdmin && (
            <button
              type="button"
              role="menuitem"
              className="menu-apodo-item"
              onClick={() => navegar('/admin')}
            >
              <Icono nombre="escudo" tamano={18} />
              Admin
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            className="menu-apodo-item"
            onClick={() => {
              void cerrarSesion().then(() =>
                navegar('/login', { replace: true }),
              )
            }}
          >
            <Icono nombre="salir" tamano={18} />
            Cerrar sesión
          </button>
          <button
            type="button"
            role="menuitem"
            className="menu-apodo-item menu-apodo-peligro"
            onClick={() => navegar('/borrar-cuenta')}
          >
            <Icono nombre="papelera" tamano={18} />
            Borrar mi cuenta
          </button>
        </div>
      )}
    </div>
  )
}
