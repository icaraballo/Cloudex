import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import FichaNube from '../componentes/FichaNube'
import Icono from '../componentes/Icono'
import SelectorVoto from '../componentes/SelectorVoto'
import VisorFotoTrazo from '../componentes/VisorFotoTrazo'
import { ETIQUETAS_CATEGORIA_FORMA } from '../lib/analisis'
import { useAuth } from '../lib/authContext'
import {
  MOTIVOS_REPORTE,
  obtenerFotoComunidad,
  reportarFotoComunidad,
  type FotoComunidad,
  type MotivoReporte,
} from '../lib/comunidad'
import { formatearNota } from '../lib/formato'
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
  const [motivoReporte, setMotivoReporte] =
    useState<MotivoReporte>('no_es_nube')
  const [detalleReporte, setDetalleReporte] = useState('')
  const [enviandoReporte, setEnviandoReporte] = useState(false)
  const [mensajeReporte, setMensajeReporte] = useState<string | null>(null)
  const [errorReporte, setErrorReporte] = useState<string | null>(null)
  const bloqueReporteRef = useRef<HTMLElement | null>(null)

  // La bandera de arriba abre el formulario de reporte, que está al final
  useEffect(() => {
    if (abiertoReporte) {
      bloqueReporteRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      })
    }
  }, [abiertoReporte])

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
      <main className="pantalla-foto pantalla-resultado">
        <p className="estado-centrado">Cargando publicación…</p>
      </main>
    )
  }

  if (!foto || !foto.urlFirmada) {
    return (
      <main className="pantalla-foto pantalla-resultado">
        <header className="foto-cabecera foto-cabecera-fija">
          <button
            type="button"
            className="btn-icono"
            aria-label="Comunidad"
            onClick={() => navegar('/comunidad')}
          >
            <Icono nombre="atras" />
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

  const puedeReportar = !esMia && !restringido

  return (
    <main className="pantalla-foto pantalla-resultado">
      <section className="foto-escenario foto-escenario-detalle">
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
        <header className="foto-cabecera">
          <button
            type="button"
            className="btn-icono"
            aria-label="Comunidad"
            onClick={() => navegar('/comunidad')}
          >
            <Icono nombre="atras" />
          </button>
          <span className="chip-cristal titulo-barra">@{foto.autorApodo}</span>
          {puedeReportar && !foto.yaReportada ? (
            <button
              type="button"
              className={`btn-icono${abiertoReporte ? ' acento' : ''}`}
              aria-label="Reportar publicación"
              aria-expanded={abiertoReporte}
              onClick={() => setAbiertoReporte(true)}
            >
              <Icono nombre="bandera" />
            </button>
          ) : (
            <span className="hueco-icono" aria-hidden="true" />
          )}
        </header>
        <button
          type="button"
          className="chip-cristal btn-revelar"
          aria-pressed={mostrarDibujo}
          onClick={() => setMostrarDibujo((v) => !v)}
        >
          <Icono nombre={mostrarDibujo ? 'ojoTachado' : 'ojo'} tamano={18} />
          {mostrarDibujo
            ? 'Ocultar el dibujo del autor'
            : 'Ver el dibujo del autor'}
        </button>
      </section>

      <section className="panel-inferior" aria-label="Forma y nota mixta">
        <div className="cabecera-forma">
          <div className="cabecera-forma-textos">
            <span className="etiqueta-seccion">
              Forma de @{foto.autorApodo} ·{' '}
              {ETIQUETAS_CATEGORIA_FORMA[foto.categoriaForma]}
            </span>
            <h1 className="texto-forma-usuario">«{foto.textoForma}»</h1>
          </div>
          <span
            className="nota-mixta"
            aria-label={`Nota mixta ${formatearNota(foto.notaMixta, true)} sobre 10`}
          >
            {formatearNota(foto.notaMixta, true)}
          </span>
        </div>

        <p className="ayuda-campo">
          IA: <strong>{foto.notaIA}/10</strong> · Comunidad:{' '}
          {foto.totalVotos > 0 && foto.mediaComunidad !== null ? (
            <strong>
              {formatearNota(foto.mediaComunidad, true)}/10 ({foto.totalVotos}{' '}
              {foto.totalVotos === 1 ? 'voto' : 'votos'})
            </strong>
          ) : (
            'sin votos todavía'
          )}
        </p>

        <p className="texto-comentario">{foto.comentarioForma}</p>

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

        <FichaNube
          tipo={foto.tipoNube}
          confianza={foto.confianzaNube}
          rasgos={foto.rasgosEspeciales}
          comentario={foto.comentarioNube}
        />

        <p className="meta-contexto">
          {[fechaTexto, foto.ubicacionTexto, etiquetaMomento]
            .filter(Boolean)
            .join(' · ')}
        </p>

        {puedeReportar && (
          <section
            className="bloque-reporte"
            aria-label="Reportar publicación"
            ref={bloqueReporteRef}
          >
            {mensajeReporte && (
              <p className="ayuda-campo" role="status">
                {mensajeReporte}
              </p>
            )}

            {foto.yaReportada ? (
              !mensajeReporte && (
                <p className="ayuda-campo">
                  Ya has reportado esta publicación.
                </p>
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
      </section>
    </main>
  )
}
