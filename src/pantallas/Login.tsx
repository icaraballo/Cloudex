import { useState, type FormEvent } from 'react'
import { LEMA_APP, NOMBRE_APP } from '../config/app'
import { useAuth } from '../lib/authContext'

export default function Login() {
  const { entrarConGoogle, entrarConEmail, configurado } = useAuth()
  const [email, setEmail] = useState('')
  const [enviandoGoogle, setEnviandoGoogle] = useState(false)
  const [enviandoEmail, setEnviandoEmail] = useState(false)
  const [enlaceEnviadoA, setEnlaceEnviadoA] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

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

  return (
    <main className="pantalla-nueva">
      <header className="cabecera-marca">
        <h1>{NOMBRE_APP}</h1>
        <p className="lema">{LEMA_APP}</p>
      </header>

      <section className="tarjeta-subida" aria-label="Iniciar sesión">
        <p className="subtitulo-paso">
          Entra para analizar nubes y guardar tu colección privada.
        </p>

        {!configurado && (
          <p className="mensaje-error" role="alert">
            Falta configurar <code>VITE_SUPABASE_URL</code> y{' '}
            <code>VITE_SUPABASE_ANON_KEY</code> en <code>.env</code>.
          </p>
        )}

        <button
          type="button"
          className="btn-primario"
          disabled={!configurado || enviandoGoogle || enviandoEmail}
          onClick={manejarGoogle}
        >
          {enviandoGoogle ? 'Abriendo Google…' : 'Entrar con Google'}
        </button>

        <div className="separador-login" aria-hidden="true">
          <span>o entra con tu correo</span>
        </div>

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
        ) : (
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
                disabled={!configurado || enviandoGoogle || enviandoEmail}
              />
            </label>
            <button
              type="submit"
              className="btn-secundario"
              disabled={
                !configurado ||
                enviandoGoogle ||
                enviandoEmail ||
                email.trim().length === 0
              }
            >
              {enviandoEmail ? 'Enviando enlace…' : 'Enviar enlace de acceso'}
            </button>
          </form>
        )}

        {error && (
          <p className="mensaje-error" role="alert">
            {error}
          </p>
        )}
      </section>

      <footer className="aviso-privacidad">
        <p>
          Tus fotos son privadas y solo las ves tú. Quitamos el GPS y los
          metadatos antes de subirlas; para analizarlas se envían a una IA.
        </p>
      </footer>
    </main>
  )
}
