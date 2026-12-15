import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import SelectorVoto from '../componentes/SelectorVoto'
import VisorFotoTrazo from '../componentes/VisorFotoTrazo'
import {
  ETIQUETAS_CATEGORIA_FORMA,
  formatearRasgoEspecial,
  formatearTituloNube,
} from '../lib/analisis'
import { useAuth } from '../lib/authContext'
import {
  MOTIVOS_REPORTE,
  obtenerFotoComunidad,
  reportarFotoComunidad,
  type FotoComunidad,
  type MotivoReporte,
} from '../lib/comunidad'
import { MOMENTOS_DIA } from '../lib/trazo'

function formatearFecha(iso: string): string {
  try {
    return new Intl.DateTimeFormat('es-ES', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(iso))
  } catch {
    return ''
  }
}

export default function DetalleComunidad() {
  const { id } = useParams<{ id: string }>()
  const navegar = useNavigate()
  const { usuario, perfil } = useAuth()

  const [foto, setFoto] = useState<FotoComunidad | null>(null)
  const [cargando, setCargando] = useState(Boolean(id))
  const [error, setError] = useState<string | null>(null)
  // Regla 9: la foto siempre se muestra limpia primero
  const [mostrarDibujo, setMostrarDibujo] = useState(false)

  // Estado de reporte
  const [abiertoReporte, setAbiertoReporte] = useState(false)
  const [motivoReporte, setMotivoReporte] = useState<MotivoReporte>('no_es_nube')
  const [detalleReporte, setDetalleReporte] = useState('')
  const [enviandoReporte, setEnviandoReporte] = useState(false)
  const [mensajeReporte, setMensajeReporte] = useState<string | null>(null)
  const [errorReporte, setErrorReporte] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let activo = true
    obtenerFotoComunidad(id)
      .then((encontrada) => {
        if (activo) {
          setFoto(encontrada)
          setCargando(false)
        }
      })
      .catch((err) => {
        if (activo) {
          setError(
            err instanceof Error
              ? err.message
              : 'No se pudo cargar esta publicación.',
          )
          setCargando(false)
        }
      })
    return () => {
      activo = false
    }
  }, [id])

  async function manejarEnviarReporte(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!foto || enviandoReporte) return
    setEnviandoReporte(true)
    setErrorReporte(null)
    try {
      const res = await reportarFotoComunidad({
        fotoId: foto.id,
        motivo: motivoReporte,
        detalle: detalleReporte,
      })
      setFoto((ant) => (ant ? { ...ant, yaReportada: true } : ant))
      setAbiertoReporte(false)
      setDetalleReporte('')
      setMensajeReporte(
        res.oculta
          ? 'Gracias. La publicación se ha ocultado automáticamente para revisión de moderación.'
          : 'Gracias por avisar. Hemos registrado tu reporte.',
      )
    } catch (err) {
      setErrorReporte(
        err instanceof Error ? err.message : 'No se pudo enviar el reporte.',
      )
    } finally {
      setEnviandoReporte(false)
    }
  }

  if (cargando) {
    return (
      <main className="pantalla-resultado">
        <p className="estado-centrado">Cargando publicación…</p>
      </main>
    )
  }

  if (!foto || !foto.urlFirmada) {
    return (
      <main className="pantalla-resultado">
        <header className="barra-superior">
          <button
            type="button"
            className="btn-texto"
            onClick={() => navegar('/comunidad')}
          >
            ← Comunidad
          </button>
        </header>
        <p className="mensaje-error" role="alert">
          {error || 'Esta publicación ya no está disponible en la Comunidad.'}
        </p>
      </main>
    )
  }

  const esMia = usuario?.id === foto.usuarioId
  const restringido = perfil?.estadoCuenta === 'restringido_comunidad'
  const etiquetaMomento = foto.momentoDia
    ? MOMENTOS_DIA.find((m) => m.valor === foto.momentoDia)?.etiqueta
    : null
  const fechaTexto = formatearFecha(foto.creadaEn)

  return (
    <main className="pantalla-resultado">
      <header className="barra-superior">
        <button
          type="button"
          className="btn-texto"
          onClick={() => navegar('/comunidad')}
        >
          ← Comunidad
        </button>
        <span className="titulo-barra">@{foto.autorApodo}</span>
        <span className="insignia-categoria">{foto.notaMixta.toFixed(1)}/10</span>
      </header>

      <VisorFotoTrazo
        foto={{ url: foto.urlFirmada }}
        dibujo={foto.trazo}
        mostrarDibujo={mostrarDibujo}
        alt={
          mostrarDibujo
            ? `Foto de nube con el dibujo de «${foto.textoForma}»`
            : 'Foto limpia de la nube'
        }
      />

      <button
        type="button"
        className="btn-secundario"
        aria-pressed={mostrarDibujo}
        onClick={() => setMostrarDibujo((v) => !v)}
      >
        {mostrarDibujo
          ? 'Ocultar el dibujo del autor'
          : 'Ver el dibujo del autor'}
      </button>

      <section className="tarjeta-resultado" aria-label="Forma y nota mixta">
        <div className="cabecera-tarjeta">
          <span className="etiqueta-seccion">
            Forma de @{foto.autorApodo}
          </span>
          <span className="insignia-categoria">
            {ETIQUETAS_CATEGORIA_FORMA[foto.categoriaForma]}
          </span>
        </div>

        <div className="fila-forma">
          <p className="texto-forma-usuario">«{foto.textoForma}»</p>
          <span
            className="nota-forma"
            aria-label={`Nota mixta ${foto.notaMixta.toFixed(1)} sobre 10`}
          >
            {foto.notaMixta.toFixed(1)}
            <span className="nota-sobre">/10</span>
          </span>
        </div>

        <div className="barra-nota" aria-hidden="true">
          <div
            className="barra-nota-relleno"
            style={{ width: `${Math.min(100, foto.notaMixta * 10)}%` }}
          />
        </div>

        <p className="ayuda-campo">
          IA: <strong>{foto.notaIA}/10</strong> · Comunidad:{' '}
          {foto.totalVotos > 0 && foto.mediaComunidad !== null ? (
            <strong>
              {foto.mediaComunidad.toFixed(1)}/10 ({foto.totalVotos}{' '}
              {foto.totalVotos === 1 ? 'voto' : 'votos'})
            </strong>
          ) : (
            'sin votos todavía'
          )}
        </p>

        <p className="texto-comentario">{foto.comentarioForma}</p>
      </section>

      <SelectorVoto
        fotoId={foto.id}
        miVotoActual={foto.miVoto}
        deshabilitado={esMia || restringido}
        motivoDeshabilitado={
          esMia
            ? 'Es tu propia publicación; aquí verás cómo la valora la Comunidad.'
            : 'Tu cuenta tiene restringido el acceso a votar en la Comunidad.'
        }
        onVotado={(res) =>
          setFoto((ant) =>
            ant
              ? {
                  ...ant,
                  totalVotos: res.totalVotos,
                  mediaComunidad: res.mediaComunidad,
                  notaMixta: res.notaMixta,
                  miVoto: res.miVoto,
                }
              : ant,
          )
        }
      />

      <section className="tarjeta-resultado" aria-label="Tipo de nube">
        <div className="cabecera-tarjeta">
          <span className="etiqueta-seccion">Tipo de nube</span>
          <span className="insignia-porcentaje">{foto.confianzaNube} %</span>
        </div>
        <h1 className="titulo-nube">
          {formatearTituloNube(foto.tipoNube, foto.confianzaNube)}
        </h1>
        {foto.rasgosEspeciales.length > 0 && (
          <div className="lista-rasgos" aria-label="Rasgos especiales">
            {foto.rasgosEspeciales.map((rasgo) => (
              <span key={rasgo} className="insignia-rasgo">
                ✦ {formatearRasgoEspecial(rasgo)}
              </span>
            ))}
          </div>
        )}
        <p className="texto-comentario">{foto.comentarioNube}</p>
      </section>

      <p className="meta-contexto">
        {[fechaTexto, foto.ubicacionTexto, etiquetaMomento]
          .filter(Boolean)
          .join(' · ')}
      </p>

      {!esMia && !restringido && (
        <section className="bloque-reporte" aria-label="Reportar publicación">
          {mensajeReporte && (
            <p className="ayuda-campo" role="status">
              {mensajeReporte}
            </p>
          )}

          {foto.yaReportada ? (
            !mensajeReporte && (
              <p className="ayuda-campo">Ya has reportado esta publicación.</p>
            )
          ) : abiertoReporte ? (
            <form
              className="tarjeta-resultado formulario-apodo"
              onSubmit={manejarEnviarReporte}
            >
              <span className="etiqueta-seccion">Reportar publicación</span>
              <div className="lista-motivos-reporte">
                {MOTIVOS_REPORTE.map((m) => (
                  <label key={m.valor} className="opcion-radio-reporte">
                    <input
                      type="radio"
                      name="motivo-reporte"
                      value={m.valor}
                      checked={motivoReporte === m.valor}
                      onChange={() => setMotivoReporte(m.valor)}
                    />
                    <span>{m.etiqueta}</span>
                  </label>
                ))}
              </div>
              <input
                type="text"
                className="campo-texto"
                placeholder="Detalle opcional (máx. 280 caracteres)"
                maxLength={280}
                value={detalleReporte}
                onChange={(e) => setDetalleReporte(e.target.value)}
                disabled={enviandoReporte}
              />
              {errorReporte && (
                <p className="mensaje-error" role="alert">
                  {errorReporte}
                </p>
              )}
              <div className="botones-confirmacion">
                <button
                  type="submit"
                  className="btn-peligro"
                  disabled={enviandoReporte}
                >
                  {enviandoReporte ? 'Enviando…' : 'Enviar reporte'}
                </button>
                <button
                  type="button"
                  className="btn-secundario"
                  disabled={enviandoReporte}
                  onClick={() => setAbiertoReporte(false)}
                >
                  Cancelar
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              className="btn-texto btn-borrar-texto"
              onClick={() => setAbiertoReporte(true)}
            >
              Reportar publicación
            </button>
          )}
        </section>
      )}
    </main>
  )
}
