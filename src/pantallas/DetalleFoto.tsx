import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import AnilloNota from '../componentes/AnilloNota'
import ControlVisibilidad from '../componentes/ControlVisibilidad'
import FichaNube from '../componentes/FichaNube'
import Icono from '../componentes/Icono'
import VisorFotoTrazo from '../componentes/VisorFotoTrazo'
import { ETIQUETAS_CATEGORIA_FORMA } from '../lib/analisis'
import {
  eliminarFotoGuardada,
  obtenerDetalleFoto,
  type FotoGuardada,
} from '../lib/coleccion'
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

export default function DetalleFoto() {
  const { id } = useParams<{ id: string }>()
  const navegar = useNavigate()

  const [foto, setFoto] = useState<FotoGuardada | null>(null)
  const [cargando, setCargando] = useState(Boolean(id))
  const [error, setError] = useState<string | null>(null)
  // Regla de producto: la foto se muestra limpia primero
  const [mostrarDibujo, setMostrarDibujo] = useState(false)
  const [confirmandoBorrado, setConfirmandoBorrado] = useState(false)
  const [borrando, setBorrando] = useState(false)
  const [intento, setIntento] = useState(0)

  useEffect(() => {
    if (!id) return
    let activo = true
    obtenerDetalleFoto(id)
      .then((encontrada) => {
        if (activo) {
          setFoto(encontrada)
          setCargando(false)
        }
      })
      .catch((err) => {
        if (activo) {
          setError(
            err instanceof Error ? err.message : 'No se pudo cargar esta foto.',
          )
          setCargando(false)
        }
      })

    return () => {
      activo = false
    }
  }, [id, intento])

  function manejarReintentar() {
    setCargando(true)
    setError(null)
    setIntento((n) => n + 1)
  }

  async function manejarBorrar() {
    if (!foto || borrando) return
    setBorrando(true)
    setError(null)
    try {
      await eliminarFotoGuardada(foto.id, foto.rutaStorage)
      navegar('/coleccion', { replace: true })
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo borrar la foto.',
      )
      setBorrando(false)
      setConfirmandoBorrado(false)
    }
  }

  if (cargando) {
    return (
      <main className="pantalla-foto pantalla-resultado">
        <p className="estado-centrado">Cargando foto…</p>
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
            aria-label="Mi colección"
            onClick={() => navegar('/coleccion')}
          >
            <Icono nombre="atras" />
          </button>
        </header>
        <div className="bloque-reintentar" role="alert">
          <p className="mensaje-error">
            {error || 'No encontramos esta foto en tu colección.'}
          </p>
          {error && (
            <button
              type="button"
              className="btn-secundario"
              onClick={manejarReintentar}
            >
              Reintentar
            </button>
          )}
        </div>
      </main>
    )
  }

  const { analisis } = foto
  const etiquetaMomento = foto.momentoDia
    ? MOMENTOS_DIA.find((m) => m.valor === foto.momentoDia)?.etiqueta
    : null
  const fechaTexto = formatearFecha(foto.creadaEn)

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
            aria-label="Mi colección"
            onClick={() => navegar('/coleccion')}
          >
            <Icono nombre="atras" />
          </button>
          {analisis?.proveedor === 'mock' && (
            <span className="insignia-mock">Mock</span>
          )}
          <button
            type="button"
            className={`btn-icono${mostrarDibujo ? ' acento' : ''}`}
            aria-pressed={mostrarDibujo}
            aria-label={
              mostrarDibujo ? 'Ocultar mi dibujo' : 'Mostrar mi dibujo'
            }
            title={mostrarDibujo ? 'Ocultar mi dibujo' : 'Mostrar mi dibujo'}
            onClick={() => setMostrarDibujo((v) => !v)}
          >
            <Icono nombre={mostrarDibujo ? 'ojoTachado' : 'ojo'} />
          </button>
        </header>
      </section>

      <section className="panel-inferior" aria-label="Detalle de la foto">
        {analisis ? (
          <>
            <div className="cabecera-forma">
              <div className="cabecera-forma-textos">
                <span className="etiqueta-seccion">
                  Tu forma ·{' '}
                  {ETIQUETAS_CATEGORIA_FORMA[analisis.categoriaForma]}
                </span>
                <h1 className="texto-forma-usuario">«{foto.textoForma}»</h1>
              </div>
              <AnilloNota
                nota={analisis.notaForma}
                etiqueta={`Nota ${analisis.notaForma} sobre 10`}
              />
            </div>

            <p className="texto-comentario">{analisis.comentarioForma}</p>

            <FichaNube
              tipo={analisis.tipoNube}
              confianza={analisis.confianzaNube}
              rasgos={analisis.rasgosEspeciales}
              comentario={analisis.comentarioNube}
            />
          </>
        ) : (
          <h1 className="texto-forma-usuario">«{foto.textoForma}»</h1>
        )}

        <ControlVisibilidad
          fotoId={foto.id}
          visibilidad={foto.visibilidad}
          estadoModeracion={foto.estadoModeracion}
          motivoRetirada={foto.motivoRetirada}
          onCambio={(nueva) =>
            setFoto((anterior) =>
              anterior ? { ...anterior, visibilidad: nueva } : anterior,
            )
          }
        />

        <p className="meta-contexto">
          {[fechaTexto, foto.ubicacionTexto, etiquetaMomento]
            .filter(Boolean)
            .join(' · ')}
        </p>

        {error && (
          <p className="mensaje-error" role="alert">
            {error}
          </p>
        )}

        <div className="acciones-resultado">
          {confirmandoBorrado ? (
            <div className="confirmacion-borrado">
              <p className="texto-confirmacion">
                ¿Seguro que quieres borrar esta foto de tu colección?
              </p>
              <div className="botones-confirmacion">
                <button
                  type="button"
                  className="btn-peligro"
                  disabled={borrando}
                  onClick={manejarBorrar}
                >
                  {borrando ? 'Borrando…' : 'Sí, borrar'}
                </button>
                <button
                  type="button"
                  className="btn-secundario"
                  disabled={borrando}
                  onClick={() => setConfirmandoBorrado(false)}
                >
                  Cancelar
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="btn-texto btn-borrar-texto"
              onClick={() => setConfirmandoBorrado(true)}
            >
              Borrar esta foto
            </button>
          )}
        </div>
      </section>
    </main>
  )
}
