import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import PieApp from '../componentes/PieApp'
import { LEMA_APP, NOMBRE_APP } from '../config/app'
import { useAuth } from '../lib/authContext'
import { esAppNativa, escucharCierreNavegador } from '../lib/nativo'

export default function Login() {
  const { entrarConGoogle, entrarConEmail, configurado } = useAuth()
  const [parametros] = useSearchParams()
  const cuentaBorrada = parametros.get('cuenta') === 'borrada'
  const [email, setEmail] = useState('')
  const [enviandoGoogle, setEnviandoGoogle] = useState(false)
  const [enviandoEmail, setEnviandoEmail] = useState(false)
  const [enlaceEnviadoA, setEnlaceEnviadoA] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [mostrarCorreo, setMostrarCorreo] = useState(false)

  useEffect(() => {
    if (!esAppNativa()) return
    return escucharCierreNavegador(() => {
      setEnviandoGoogle(false)
    })
  }, [])

  async function manejarGoogle() {
    setError(null)
    setEnviandoGoogle(true)
    try {
      await entrarConGoogle()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo iniciar sesión con Google.',
      )
      setEnviandoGoogle(false)
    }
  }

  async function manejarEmail(e: FormEvent) {
    e.preventDefault()
    const limpio = email.trim()
    if (!limpio) return

    setError(null)
    setEnviandoEmail(true)
    try {
      await entrarConEmail(limpio)
      setEnlaceEnviadoA(limpio)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo enviar el enlace de acceso.',
      )
    } finally {
      setEnviandoEmail(false)
    }
  }

  const ocupado = !configurado || enviandoGoogle || enviandoEmail

  return (
    <main className="pantalla-cielo pantalla-entrar">
      <header className="entrar-marca">
        <h1>{NOMBRE_APP}</h1>
        <p className="lema">{LEMA_APP}</p>
      </header>

      <section className="panel-inferior" aria-label="Iniciar sesión">
        {cuentaBorrada && (
          <p className="aviso-exito" role="status">
            Tu cuenta y todo lo que tenía se han borrado. Gracias por haber
            mirado al cielo con nosotros.
          </p>
        )}

        {!configurado && (
          <p className="mensaje-error" role="alert">
            Falta configurar <code>VITE_SUPABASE_URL</code> y{' '}
            <code>VITE_SUPABASE_ANON_KEY</code> en <code>.env</code>.
          </p>
        )}

        <button
          type="button"
          className="btn-primario"
          disabled={ocupado}
          onClick={manejarGoogle}
        >
          {enviandoGoogle ? 'Abriendo Google…' : 'Entrar con Google'}
        </button>

        {enlaceEnviadoA ? (
          <div className="aviso-exito" role="status">
            <p>
              Te hemos enviado un enlace de acceso a{' '}
              <strong>{enlaceEnviadoA}</strong>. Ábrelo desde este mismo
              dispositivo para entrar.
            </p>
            <button
              type="button"
              className="btn-texto"
              onClick={() => setEnlaceEnviadoA(null)}
            >
              Usar otro correo
            </button>
          </div>
        ) : mostrarCorreo ? (
          <form className="formulario-login" onSubmit={manejarEmail}>
            <label className="campo">
              <span className="etiqueta">Correo electrónico</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@correo.com"
                autoComplete="email"
                autoFocus
                disabled={ocupado}
              />
            </label>
            <button
              type="submit"
              className="btn-secundario"
              disabled={ocupado || email.trim().length === 0}
            >
              {enviandoEmail ? 'Enviando enlace…' : 'Enviar enlace de acceso'}
            </button>
          </form>
        ) : (
          <button
            type="button"
            className="btn-secundario"
            disabled={ocupado}
            onClick={() => setMostrarCorreo(true)}
          >
            Entrar con mi correo
          </button>
        )}

        <Link to="/ejemplos" className="btn-texto enlace-ejemplos">
          Ver ejemplos sin registrarme →
        </Link>

        {error && (
          <p className="mensaje-error" role="alert">
            {error}
          </p>
        )}

        <p className="aviso-privacidad">
          Tus fotos son privadas por defecto y solo las ves tú, salvo que
          decidas compartir alguna en la Comunidad. Quitamos el GPS y los
          metadatos antes de subirlas; para analizarlas se envían a una IA.
        </p>

        <PieApp />
      </section>
    </main>
  )
}
