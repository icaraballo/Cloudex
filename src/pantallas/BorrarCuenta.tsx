import { useState } from 'react'
import { useNavigate } from 'react-router'
import { RUTA_PRIVACIDAD } from '../config/app'
import { useAuth } from '../lib/authContext'
import { borrarMiCuenta } from '../lib/cuenta'

export default function BorrarCuenta() {
  const navegar = useNavigate()
  const { usuario, perfil, cerrarSesion } = useAuth()
  const [confirmando, setConfirmando] = useState(false)
  const [borrando, setBorrando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function manejarBorrar() {
    setBorrando(true)
    setError(null)
    try {
      await borrarMiCuenta()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo borrar tu cuenta.',
      )
      setBorrando(false)
      return
    }
    // La cuenta ya no existe: olvidar la sesión en este dispositivo y recargar,
    // para que tampoco quede en memoria ninguna foto suya
    await cerrarSesion().catch(() => {})
    window.location.replace('/login?cuenta=borrada')
  }

  const quien = perfil?.apodo ? `@${perfil.apodo}` : usuario?.email

  return (
    <main className="pantalla-nueva">
      <header className="barra-superior">
        <button
          type="button"
          className="btn-texto"
          disabled={borrando}
          onClick={() => navegar(-1)}
        >
          ← Volver
        </button>
        <span className="titulo-barra">Tu cuenta</span>
        <span className="hueco-icono" aria-hidden="true" />
      </header>

      <section className="tarjeta-subida" aria-label="Borrar mi cuenta">
        <h1 className="titulo-apodo">Borrar mi cuenta</h1>
        <p className="texto-comentario">
          Se borrará para siempre la cuenta <strong>{quien}</strong> y todo lo
          que hay en ella:
        </p>
        <ul className="lista-borrado">
          <li>Tus fotos y dibujos, también los de la Comunidad.</li>
          <li>Los análisis, los logros y tu álbum de nubes.</li>
          <li>Tus votos, tu apodo y tu correo.</li>
        </ul>
        <p className="ayuda-campo">
          No se puede deshacer ni recuperar. Si quieres guardar alguna foto,
          hazlo antes.{' '}
          <a href={`${RUTA_PRIVACIDAD}#borrar-cuenta`}>Más detalle</a>
        </p>

        {error && (
          <p className="mensaje-error" role="alert">
            {error}
          </p>
        )}

        {confirmando ? (
          <>
            <p className="texto-comentario" role="status">
              <strong>¿Seguro? Esto es definitivo.</strong>
            </p>
            <div className="botones-confirmacion">
              <button
                type="button"
                className="btn-peligro"
                disabled={borrando}
                onClick={() => {
                  void manejarBorrar()
                }}
              >
                {borrando ? 'Borrando…' : 'Sí, borrar todo'}
              </button>
              <button
                type="button"
                className="btn-secundario"
                disabled={borrando}
                onClick={() => setConfirmando(false)}
              >
                Cancelar
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            className="btn-peligro"
            onClick={() => setConfirmando(true)}
          >
            Borrar mi cuenta
          </button>
        )}
      </section>

      <div aria-hidden="true" />
    </main>
  )
}
