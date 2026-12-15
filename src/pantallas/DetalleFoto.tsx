import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import ControlVisibilidad from '../componentes/ControlVisibilidad'
import VisorFotoTrazo from '../componentes/VisorFotoTrazo'
import {
  ETIQUETAS_CATEGORIA_FORMA,
  formatearRasgoEspecial,
  formatearTituloNube,
} from '../lib/analisis'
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
      <main className="pantalla-resultado">
        <p className="estado-centrado">Cargando foto…</p>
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
            onClick={() => navegar('/coleccion')}
          >
            ← Mi colección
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
    <main className="pantalla-resultado">
      <header className="barra-superior">
        <button
          type="button"
          className="btn-texto"
          onClick={() => navegar('/coleccion')}
        >
          ← Mi colección
        </button>
        <span className="titulo-barra">Detalle</span>
        {analisis?.proveedor === 'mock' && (
          <span className="insignia-mock">Mock</span>
        )}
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
        {mostrarDibujo ? 'Ocultar mi dibujo' : 'Mostrar mi dibujo'}
      </button>

      {analisis && (
        <>
          <section className="tarjeta-resultado" aria-label="Tipo de nube">
            <div className="cabecera-tarjeta">
              <span className="etiqueta-seccion">Tipo de nube</span>
              <span className="insignia-porcentaje">
                {analisis.confianzaNube} %
              </span>
            </div>

            <h1 className="titulo-nube">
              {formatearTituloNube(analisis.tipoNube, analisis.confianzaNube)}
            </h1>

            {analisis.rasgosEspeciales.length > 0 && (
              <div className="lista-rasgos" aria-label="Rasgos especiales">
                {analisis.rasgosEspeciales.map((rasgo) => (
                  <span key={rasgo} className="insignia-rasgo">
                    ✦ {formatearRasgoEspecial(rasgo)}
                  </span>
                ))}
              </div>
            )}

            <p className="texto-comentario">{analisis.comentarioNube}</p>
          </section>

          <section className="tarjeta-resultado" aria-label="Tu forma">
            <div className="cabecera-tarjeta">
              <span className="etiqueta-seccion">Tu forma</span>
              <span className="insignia-categoria">
                {ETIQUETAS_CATEGORIA_FORMA[analisis.categoriaForma]}
              </span>
            </div>

            <div className="fila-forma">
              <p className="texto-forma-usuario">«{foto.textoForma}»</p>
              <span
                className="nota-forma"
                aria-label={`Nota ${analisis.notaForma} sobre 10`}
              >
                {analisis.notaForma}
                <span className="nota-sobre">/10</span>
              </span>
            </div>

            <div className="barra-nota" aria-hidden="true">
              <div
                className="barra-nota-relleno"
                style={{ width: `${analisis.notaForma * 10}%` }}
              />
            </div>

            <p className="texto-comentario">{analisis.comentarioForma}</p>
          </section>
        </>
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
    </main>
  )
}
