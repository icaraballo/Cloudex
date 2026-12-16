import { useState, type CSSProperties } from 'react'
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
    <section className="selector-voto" aria-label="Votar esta forma">
      <div className="cabecera-tarjeta">
        <h2 className="etiqueta-voto">¿Tú también lo ves?</h2>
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
          {/* 11 barras crecientes: se pintan en amarillo hasta la elegida */}
          <div
            className="barras-voto"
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
                  aria-label={`${item.nota}: ${item.frase}`}
                  className={`barra-voto${item.nota <= seleccion ? ' llena' : ''}${activo ? ' activo' : ''}`}
                  style={
                    {
                      '--alto-barra': `${34 + item.nota * 6.6}%`,
                    } as CSSProperties
                  }
                  disabled={guardando}
                  onClick={() => {
                    setSeleccion(item.nota)
                    setConfirmado(false)
                  }}
                >
                  <span className="barra-voto-relleno">{item.nota}</span>
                </button>
              )
            })}
          </div>

          <p className="frase-voto" role="status" aria-live="polite">
            <strong>{seleccion}</strong> · «{fraseParaNota(seleccion)}»
          </p>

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
