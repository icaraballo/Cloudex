import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { listarMiColeccion, type FotoGuardada } from '../lib/coleccion'
import { evaluarLogros, GRUPOS_LOGROS, type EstadoLogro } from '../lib/logros'

type FiltroLogros = 'todos' | 'desbloqueados' | 'pendientes'

function textoProgreso(logro: EstadoLogro): string {
  if (logro.etiquetaProgreso) return logro.etiquetaProgreso
  if (logro.desbloqueado) return 'Conseguido'
  return `${logro.actual}/${logro.objetivo}`
}

export default function Logros() {
  const navegar = useNavigate()

  const [fotos, setFotos] = useState<FotoGuardada[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [intento, setIntento] = useState(0)
  const [filtro, setFiltro] = useState<FiltroLogros>('todos')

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
              : 'No pudimos cargar tus logros.',
          )
          setCargando(false)
        }
      })

    return () => {
      activo = false
    }
  }, [intento])

  const evaluacion = useMemo(() => evaluarLogros(fotos), [fotos])

  function manejarReintentar() {
    setCargando(true)
    setError(null)
    setIntento((n) => n + 1)
  }

  const logrosFiltrados = useMemo(() => {
    if (filtro === 'desbloqueados') {
      return evaluacion.logros.filter((l) => l.desbloqueado)
    }
    if (filtro === 'pendientes') {
      return evaluacion.logros.filter((l) => !l.desbloqueado)
    }
    return evaluacion.logros
  }, [evaluacion.logros, filtro])

  return (
    <main className="pantalla-logros">
      <header className="barra-superior">
        <button
          type="button"
          className="btn-texto"
          onClick={() => navegar('/')}
        >
          ← Nueva foto
        </button>
        <span className="titulo-barra">Logros</span>
        <Link to="/coleccion" className="btn-texto enlace-texto">
          Colección
        </Link>
      </header>

      {cargando && <p className="estado-centrado">Calculando tus logros…</p>}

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

      {!cargando && !error && (
        <>
          <section className="resumen-logros" aria-label="Resumen de progreso">
            <div className="tarjeta-metrica">
              <span className="metrica-valor">
                {evaluacion.resumen.albumDesbloqueados}/
                {evaluacion.resumen.albumTotal}
              </span>
              <span className="metrica-etiqueta">Tipos de nube</span>
            </div>
            <div className="tarjeta-metrica">
              <span className="metrica-valor">
                {evaluacion.resumen.desbloqueados}/{evaluacion.resumen.total}
              </span>
              <span className="metrica-etiqueta">Logros</span>
            </div>
            <div className="tarjeta-metrica">
              <span className="metrica-valor">
                {evaluacion.resumen.rachaActual > 0
                  ? `${evaluacion.resumen.rachaActual} d`
                  : `${evaluacion.resumen.rachaMaxima} d`}
              </span>
              <span className="metrica-etiqueta">
                {evaluacion.resumen.rachaActual > 0
                  ? 'Racha actual'
                  : 'Mejor racha'}
              </span>
            </div>
          </section>

          <section className="seccion-logros" aria-label="Álbum de nubes">
            <div className="cabecera-seccion-logros">
              <h2>Álbum de los 10 géneros</h2>
              <span className="contador-seccion">
                {evaluacion.resumen.albumDesbloqueados}/
                {evaluacion.resumen.albumTotal}
              </span>
            </div>

            <div className="cuadricula-album">
              {evaluacion.album.map((item) => {
                if (item.desbloqueado && item.mejorFoto) {
                  return (
                    <Link
                      key={item.tipo}
                      to={`/coleccion/${item.mejorFoto.id}`}
                      className="tarjeta-album desbloqueado"
                    >
                      <div className="album-miniatura-marco">
                        {item.mejorFoto.urlFirmada ? (
                          <img
                            src={item.mejorFoto.urlFirmada}
                            alt={item.nombre}
                            className="album-miniatura-img"
                            loading="lazy"
                          />
                        ) : (
                          <div className="miniatura-placeholder" />
                        )}
                        <span className="album-contador">×{item.cantidad}</span>
                      </div>
                      <div className="album-info">
                        <p className="album-nombre">{item.nombre}</p>
                        <p className="album-piso">{item.etiquetaPiso}</p>
                      </div>
                    </Link>
                  )
                }

                return (
                  <article key={item.tipo} className="tarjeta-album bloqueado">
                    <div className="album-bloqueado-cabecera">
                      <span className="album-piso">{item.etiquetaPiso}</span>
                      <span className="album-candado" aria-hidden="true">
                        ○
                      </span>
                    </div>
                    <p className="album-nombre">{item.nombre}</p>
                    <p className="album-pista">{item.pista}</p>
                  </article>
                )
              })}
            </div>
          </section>

          <section className="seccion-logros" aria-label="Insignias y logros">
            <div className="cabecera-seccion-logros">
              <h2>Insignias</h2>
              <div className="filtros-logros" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={filtro === 'todos'}
                  className={`btn-filtro${filtro === 'todos' ? ' activo' : ''}`}
                  onClick={() => setFiltro('todos')}
                >
                  Todos
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={filtro === 'desbloqueados'}
                  className={`btn-filtro${filtro === 'desbloqueados' ? ' activo' : ''}`}
                  onClick={() => setFiltro('desbloqueados')}
                >
                  Conseguidos
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={filtro === 'pendientes'}
                  className={`btn-filtro${filtro === 'pendientes' ? ' activo' : ''}`}
                  onClick={() => setFiltro('pendientes')}
                >
                  Pendientes
                </button>
              </div>
            </div>

            {logrosFiltrados.length === 0 ? (
              <p className="estado-vacio-suave">
                {filtro === 'desbloqueados'
                  ? 'Todavía no has desbloqueado ningún logro. ¡Sube tu primera nube!'
                  : '¡Enhorabuena! Has completado todos los logros.'}
              </p>
            ) : (
              <div className="grupos-logros">
                {GRUPOS_LOGROS.map((grupo) => {
                  const delGrupo = logrosFiltrados.filter(
                    (l) => l.grupo === grupo.id,
                  )
                  if (delGrupo.length === 0) return null
                  const desbloqueadosGrupo = delGrupo.filter(
                    (l) => l.desbloqueado,
                  ).length

                  return (
                    <div key={grupo.id} className="bloque-grupo-logros">
                      <div className="cabecera-grupo">
                        <h3>{grupo.titulo}</h3>
                        <span className="contador-seccion">
                          {desbloqueadosGrupo}/{delGrupo.length}
                        </span>
                      </div>

                      <div className="lista-logros">
                        {delGrupo.map((logro) => {
                          const porcentaje = Math.round(
                            (logro.actual / logro.objetivo) * 100,
                          )
                          return (
                            <article
                              key={logro.id}
                              className={`tarjeta-logro${logro.desbloqueado ? ' desbloqueado' : ''}`}
                            >
                              <div className="logro-icono" aria-hidden="true">
                                {logro.icono}
                              </div>
                              <div className="logro-cuerpo">
                                <div className="logro-fila-titulo">
                                  <p className="logro-titulo">{logro.titulo}</p>
                                  <span
                                    className={`logro-estado${logro.desbloqueado ? ' ok' : ''}`}
                                  >
                                    {logro.desbloqueado
                                      ? '✓'
                                      : textoProgreso(logro)}
                                  </span>
                                </div>
                                <p className="logro-descripcion">
                                  {logro.descripcion}
                                </p>
                                {!logro.desbloqueado && logro.objetivo > 1 && (
                                  <div
                                    className="barra-progreso-logro"
                                    aria-hidden="true"
                                  >
                                    <div
                                      className="barra-progreso-relleno"
                                      style={{ width: `${porcentaje}%` }}
                                    />
                                  </div>
                                )}
                              </div>
                            </article>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  )
}
