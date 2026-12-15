import { useState } from 'react'
import {
  ESCALA_VOTO_FORMA,
  fraseParaNota,
  votarFotoComunidad,
  type ResultadoVoto,
} from '../lib/comunidad'

interface SelectorVotoProps {
  fotoId: string
  miVotoActual: number | null
  deshabilitado?: boolean
  motivoDeshabilitado?: string
  onVotado: (resultado: ResultadoVoto) => void
}

export default function SelectorVoto({
  fotoId,
  miVotoActual,
  deshabilitado = false,
  motivoDeshabilitado,
  onVotado,
}: SelectorVotoProps) {
  const [seleccion, setSeleccion] = useState<number>(miVotoActual ?? 7)
  const [guardando, setGuardando] = useState(false)
  const [confirmado, setConfirmado] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function manejarGuardar() {
    if (guardando || deshabilitado) return
    setGuardando(true)
    setError(null)
    setConfirmado(false)
    try {
      const resultado = await votarFotoComunidad(fotoId, seleccion)
      onVotado(resultado)
      setConfirmado(true)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo guardar tu voto.',
      )
    } finally {
      setGuardando(false)
    }
  }

  return (
    <section className="tarjeta-resultado" aria-label="Votar esta forma">
      <div className="cabecera-tarjeta">
        <span className="etiqueta-seccion">¿Tú también lo ves?</span>
        {miVotoActual !== null && (
          <span className="insignia-categoria">Tu voto: {miVotoActual}/10</span>
        )}
      </div>

      {deshabilitado ? (
        <p className="texto-comentario">
          {motivoDeshabilitado || 'No puedes votar en esta publicación.'}
        </p>
      ) : (
        <>
          <div className="visor-frase-voto" role="status" aria-live="polite">
            <span className="numero-voto-elegido">{seleccion}/10</span>
            <span className="frase-voto-elegida">
              {fraseParaNota(seleccion)}
            </span>
          </div>

          <div
            className="cuadricula-notas"
            role="radiogroup"
            aria-label="Elige una nota del 0 al 10"
          >
            {ESCALA_VOTO_FORMA.map((item) => {
              const activo = seleccion === item.nota
              return (
                <button
                  key={item.nota}
                  type="button"
                  role="radio"
                  aria-checked={activo}
                  className={`btn-nota${activo ? ' activo' : ''}`}
                  disabled={guardando}
                  onClick={() => {
                    setSeleccion(item.nota)
                    setConfirmado(false)
                  }}
                >
                  {item.nota}
                </button>
              )
            })}
          </div>

          <button
            type="button"
            className="btn-primario"
            disabled={guardando || (miVotoActual === seleccion && confirmado)}
            onClick={manejarGuardar}
          >
            {guardando
              ? 'Guardando voto…'
              : miVotoActual !== null
                ? `Actualizar mi voto (${seleccion}/10)`
                : `Votar con ${seleccion}/10`}
          </button>

          {confirmado && (
            <p className="ayuda-campo" role="status">
              ¡Voto guardado! La nota mixta se ha actualizado.
            </p>
          )}
        </>
      )}

      {error && (
        <p className="mensaje-error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
