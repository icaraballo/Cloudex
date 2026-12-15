import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { NOMBRE_APP } from '../config/app'
import { useAuth } from '../lib/authContext'
import { guardarApodo, validarApodoLocal } from '../lib/perfil'

export default function ElegirApodo() {
  const navegar = useNavigate()
  const { perfil, actualizarApodoLocal, cerrarSesion } = useAuth()

  const yaTieneApodo = Boolean(perfil?.apodo)
  const [valor, setValor] = useState(perfil?.apodo ?? '')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function manejarEnvio(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const errorLocal = validarApodoLocal(valor)
    if (errorLocal) {
      setError(errorLocal)
      return
    }

    setGuardando(true)
    setError(null)
    try {
      const apodoGuardado = await guardarApodo(valor)
      actualizarApodoLocal(apodoGuardado)
      navegar('/', { replace: true })
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo guardar tu apodo.',
      )
    } finally {
      setGuardando(false)
    }
  }

  return (
    <main className="pantalla-nueva">
      <header className="barra-superior">
        {yaTieneApodo ? (
          <button
            type="button"
            className="btn-texto"
            onClick={() => navegar(-1)}
          >
            ← Volver
          </button>
        ) : (
          <span className="titulo-barra">{NOMBRE_APP}</span>
        )}
        <span className="titulo-barra">
          {yaTieneApodo ? 'Tu apodo' : 'Bienvenido'}
        </span>
        <button
          type="button"
          className="btn-texto"
          onClick={() => {
            void cerrarSesion().then(() => navegar('/login', { replace: true }))
          }}
        >
          Salir
        </button>
      </header>

      <section className="tarjeta-subida" aria-label="Elegir apodo">
        <h1 className="titulo-apodo">
          {yaTieneApodo ? 'Cambia tu apodo' : 'Elige tu apodo'}
        </h1>
        <p className="texto-comentario">
          Es el único nombre que verá la Comunidad si publicas una nube. Nunca
          mostraremos tu nombre real ni tu correo electrónico.
        </p>

        <form className="formulario-apodo" onSubmit={manejarEnvio}>
          <label className="etiqueta-campo" htmlFor="campo-apodo">
            Apodo (3–20 caracteres)
          </label>
          <input
            id="campo-apodo"
            type="text"
            className="campo-texto"
            value={valor}
            onChange={(e) => {
              setValor(e.target.value)
              if (error) setError(null)
            }}
            placeholder="p. ej. cazador_nubes"
            maxLength={20}
            autoComplete="username"
            autoFocus
            disabled={guardando}
          />
          <p className="ayuda-campo">
            Solo letras, números, guion (-) y guion bajo (_). Sin espacios ni @.
          </p>

          {error && (
            <p className="mensaje-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="btn-primario"
            disabled={guardando || valor.trim().length < 3}
          >
            {guardando
              ? 'Guardando…'
              : yaTieneApodo
                ? 'Guardar apodo'
                : 'Continuar'}
          </button>
        </form>
      </section>

      <div aria-hidden="true" />
    </main>
  )
}
