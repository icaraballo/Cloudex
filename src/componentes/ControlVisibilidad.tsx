import { useState } from 'react'
import { useAuth } from '../lib/authContext'
import {
  cambiarVisibilidadFoto,
  type EstadoModeracionFoto,
  type VisibilidadFoto,
} from '../lib/coleccion'

interface ControlVisibilidadProps {
  fotoId: string
  visibilidad: VisibilidadFoto
  estadoModeracion?: EstadoModeracionFoto
  motivoRetirada?: string | null
  onCambio: (nueva: VisibilidadFoto) => void
}

export default function ControlVisibilidad({
  fotoId,
  visibilidad,
  estadoModeracion = 'activa',
  motivoRetirada = null,
  onCambio,
}: ControlVisibilidadProps) {
  const { perfil } = useAuth()
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const restringido = perfil?.estadoCuenta === 'restringido_comunidad'
  const retirada = estadoModeracion === 'retirada'
  const enRevision = estadoModeracion === 'en_revision'
  const esPublica = visibilidad === 'publica'

  async function manejarAlternar() {
    if (guardando) return
    const siguiente: VisibilidadFoto = esPublica ? 'privada' : 'publica'
    setGuardando(true)
    setError(null)
    try {
      const guardada = await cambiarVisibilidadFoto(fotoId, siguiente)
      onCambio(guardada)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo actualizar la visibilidad.',
      )
    } finally {
      setGuardando(false)
    }
  }

  return (
    <section
      className="tarjeta-resultado tarjeta-visibilidad"
      aria-label="Visibilidad en la Comunidad"
    >
      <div className="cabecera-tarjeta">
        <span className="etiqueta-seccion">Comunidad</span>
        <span
          className={`insignia-visibilidad${esPublica && !retirada ? ' publica' : ''}`}
        >
          {retirada
            ? 'Retirada'
            : enRevision
              ? 'En revisión'
              : esPublica
                ? 'Pública'
                : 'Privada'}
        </span>
      </div>

      {retirada ? (
        <p className="texto-comentario">
          Esta foto fue retirada de la Comunidad por moderación
          {motivoRetirada ? `: ${motivoRetirada}` : '.'} Sigue guardada en tu
          colección privada.
        </p>
      ) : enRevision ? (
        <p className="texto-comentario">
          Esta foto está oculta temporalmente mientras moderación la revisa.
        </p>
      ) : (
        <>
          <p className="texto-comentario">
            {esPublica
              ? `Visible en la Comunidad bajo tu apodo @${perfil?.apodo ?? 'anónimo'}. La verán primero limpia, con botón para revelar tu dibujo.`
              : 'Solo la ves tú en tu colección. Si quieres, puedes compartirla con la Comunidad para que otros voten tu forma.'}
          </p>

          {restringido && !esPublica ? (
            <p className="ayuda-campo">
              Tu acceso para publicar en la Comunidad está restringido
              actualmente.
            </p>
          ) : (
            <button
              type="button"
              className={esPublica ? 'btn-secundario' : 'btn-primario'}
              disabled={guardando}
              onClick={manejarAlternar}
            >
              {guardando
                ? 'Actualizando…'
                : esPublica
                  ? 'Hacer privada'
                  : 'Publicar en Comunidad'}
            </button>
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
