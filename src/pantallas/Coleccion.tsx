import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ETIQUETAS_TIPO_NUBE } from '../lib/analisis'
import { listarMiColeccion, type FotoGuardada } from '../lib/coleccion'

export default function Coleccion() {
  const navegar = useNavigate()

  const [fotos, setFotos] = useState<FotoGuardada[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [intento, setIntento] = useState(0)

  useEffect(() => {
    let activo = true
    listarMiColeccion()
      .then((lista) => {
        if (activo) {
          setFotos(lista)
          setCargando(false)
        }
      })
      .catch((err) => {
        if (activo) {
          setError(
            err instanceof Error
              ? err.message
              : 'No se pudo cargar tu colección.',
          )
          setCargando(false)
        }
      })

    return () => {
      activo = false
    }
  }, [intento])

  function manejarReintentar() {
    setCargando(true)
    setError(null)
    setIntento((n) => n + 1)
  }

  return (
    <main className="pantalla-coleccion">
      <header className="cabecera-seccion">
        <h1 className="titulo-pantalla">Mi colección</h1>
        {!cargando && !error && fotos.length > 0 && (
          <span className="insignia-contador">
            {fotos.length} {fotos.length === 1 ? 'cazada' : 'cazadas'}
          </span>
        )}
      </header>

      {cargando && <p className="estado-centrado">Cargando tus nubes…</p>}

      {error && (
        <div className="bloque-reintentar" role="alert">
          <p className="mensaje-error">{error}</p>
          <button
            type="button"
            className="btn-secundario"
            onClick={manejarReintentar}
          >
            Reintentar
          </button>
        </div>
      )}

      {!cargando && !error && fotos.length === 0 && (
        <section className="estado-vacio">
          <p>Todavía no tienes nubes guardadas en tu colección.</p>
          <button
            type="button"
            className="btn-primario"
            onClick={() => navegar('/')}
          >
            Fotografiar mi primera nube
          </button>
        </section>
      )}

      {!cargando && fotos.length > 0 && (
        <section className="cuadricula-coleccion" aria-label="Fotos guardadas">
          {fotos.map((foto) => {
            const nombreNube = foto.analisis
              ? ETIQUETAS_TIPO_NUBE[foto.analisis.tipoNube].nombre
              : 'Sin análisis'
            return (
              <Link
                key={foto.id}
                to={`/coleccion/${foto.id}`}
                className="tarjeta-miniatura"
              >
                <div className="miniatura-marco">
                  {foto.urlFirmada ? (
                    <img
                      src={foto.urlFirmada}
                      alt={foto.textoForma}
                      className="miniatura-img"
                      loading="lazy"
                    />
                  ) : (
                    <div className="miniatura-placeholder" />
                  )}
                  {foto.visibilidad === 'publica' &&
                    foto.estadoModeracion === 'activa' && (
                      <span className="insignia-miniatura-publica">
                        Pública
                      </span>
                    )}
                </div>
                <div className="miniatura-info">
                  <h2 className="miniatura-forma">{foto.textoForma}</h2>
                  <p className="miniatura-nube">
                    {nombreNube}
                    {foto.analisis ? ` · ${foto.analisis.notaForma}/10` : ''}
                  </p>
                </div>
              </Link>
            )
          })}
        </section>
      )}
    </main>
  )
}
