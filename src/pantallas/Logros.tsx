import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { listarMiColeccion, type FotoGuardada } from '../lib/coleccion'
import {
  evaluarLogros,
  GRUPOS_LOGROS,
  type ElementoAlbum,
  type EstadoLogro,
  type GeneroNubeAlbum,
} from '../lib/logros'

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
  const [seccionesAbiertas, setSeccionesAbiertas] = useState<Set<string>>(
    () => new Set(['album']),
  )
  const [generoAbierto, setGeneroAbierto] = useState<GeneroNubeAlbum | null>(
    null,
  )

  function alternarSeccion(id: string) {
    setSeccionesAbiertas((prev) => {
      const siguiente = new Set(prev)
      if (siguiente.has(id)) {
        siguiente.delete(id)
      } else {
        siguiente.add(id)
      }
      return siguiente
    })
  }

  const todasIdsSecciones = useMemo(
    () => ['album', ...GRUPOS_LOGROS.map((g) => g.id)],
    [],
  )
  const todoAbierto = todasIdsSecciones.every((id) => seccionesAbiertas.has(id))

  function alternarTodas() {
    setSeccionesAbiertas(todoAbierto ? new Set() : new Set(todasIdsSecciones))
  }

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
  const elementoGeneroAbierto: ElementoAlbum | null = useMemo(() => {
    if (!generoAbierto) return null
    return (
      evaluacion.album.find(
        (g) => g.tipo === generoAbierto && g.desbloqueado,
      ) ?? null
    )
  }, [evaluacion.album, generoAbierto])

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
            <button
              type="button"
              className="cabecera-plegable"
              aria-expanded={seccionesAbiertas.has('album')}
              onClick={() => alternarSeccion('album')}
            >
              <span className="cabecera-plegable-titulo">
                <span className="flecha-plegable" aria-hidden="true">
                  {seccionesAbiertas.has('album') ? '▾' : '▸'}
                </span>
                Álbum de los 10 géneros
              </span>
              <span className="contador-seccion">
                {evaluacion.resumen.albumDesbloqueados}/
                {evaluacion.resumen.albumTotal}
              </span>
            </button>

            {seccionesAbiertas.has('album') && (
              <div className="cuadricula-album">
                {evaluacion.album.map((item) => {
                  if (item.desbloqueado && item.mejorFoto) {
                    return (
                      <button
                        key={item.tipo}
                        type="button"
                        className="tarjeta-album desbloqueado tarjeta-album-btn"
                        onClick={() => setGeneroAbierto(item.tipo)}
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
                          <span className="album-contador">
                            ×{item.cantidad}
                          </span>
                        </div>
                        <div className="album-info">
                          <p className="album-nombre">{item.nombre}</p>
                          <p className="album-piso">{item.etiquetaPiso}</p>
                          {item.mejorNota !== null && (
                            <p className="album-resumen-tarjeta">
                              {item.cantidad > 1
                                ? `Máx. ${item.mejorNota}/10 · Media ${item.notaMedia}`
                                : `Nota ${item.mejorNota}/10`}
                              {item.confianzaMedia !== null
                                ? ` · ${item.confianzaMedia} %`
                                : ''}
                            </p>
                          )}
                        </div>
                      </button>
                    )
                  }

                  return (
                    <article
                      key={item.tipo}
                      className="tarjeta-album bloqueado"
                    >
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
            )}
          </section>

          <section className="seccion-logros" aria-label="Insignias y logros">
            <div className="cabecera-seccion-logros">
              <h2>Insignias</h2>
              <button
                type="button"
                className="btn-texto btn-toggle-todo"
                onClick={alternarTodas}
              >
                {todoAbierto ? 'Cerrar todo' : 'Abrir todo'}
              </button>
            </div>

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
                  const abierto = seccionesAbiertas.has(grupo.id)

                  return (
                    <div key={grupo.id} className="bloque-grupo-logros">
                      <button
                        type="button"
                        className="cabecera-plegable cabecera-plegable-grupo"
                        aria-expanded={abierto}
                        onClick={() => alternarSeccion(grupo.id)}
                      >
                        <span className="cabecera-plegable-titulo">
                          <span className="flecha-plegable" aria-hidden="true">
                            {abierto ? '▾' : '▸'}
                          </span>
                          {grupo.titulo}
                        </span>
                        <span className="contador-seccion">
                          {desbloqueadosGrupo}/{delGrupo.length}
                        </span>
                      </button>

                      {abierto && (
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
                                    <p className="logro-titulo">
                                      {logro.titulo}
                                    </p>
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
                                  {!logro.desbloqueado &&
                                    logro.objetivo > 1 && (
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
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        </>
      )}

      {elementoGeneroAbierto && (
        <div
          className="modal-fondo"
          role="dialog"
          aria-modal="true"
          aria-label={`Fotos de ${elementoGeneroAbierto.nombre}`}
          onClick={() => setGeneroAbierto(null)}
        >
          <div className="modal-genero" onClick={(e) => e.stopPropagation()}>
            <div className="modal-genero-cabecera">
              <div>
                <p className="album-piso">
                  {elementoGeneroAbierto.etiquetaPiso}
                </p>
                <h2 className="modal-genero-titulo">
                  {elementoGeneroAbierto.nombre}
                </h2>
              </div>
              <button
                type="button"
                className="btn-cerrar-modal"
                aria-label="Cerrar"
                onClick={() => setGeneroAbierto(null)}
              >
                ✕
              </button>
            </div>

            <p className="modal-genero-pista">{elementoGeneroAbierto.pista}</p>

            <div className="resumen-genero-modal">
              <div className="mini-metrica">
                <span className="mini-metrica-valor">
                  {elementoGeneroAbierto.cantidad}
                </span>
                <span className="mini-metrica-etiqueta">
                  {elementoGeneroAbierto.cantidad === 1 ? 'Foto' : 'Fotos'}
                </span>
              </div>
              <div className="mini-metrica">
                <span className="mini-metrica-valor">
                  {elementoGeneroAbierto.notaMedia !== null
                    ? `${elementoGeneroAbierto.notaMedia}/10`
                    : '—'}
                </span>
                <span className="mini-metrica-etiqueta">
                  Media
                  {elementoGeneroAbierto.mejorNota !== null
                    ? ` (máx. ${elementoGeneroAbierto.mejorNota})`
                    : ''}
                </span>
              </div>
              <div className="mini-metrica">
                <span className="mini-metrica-valor">
                  {elementoGeneroAbierto.confianzaMedia !== null
                    ? `${elementoGeneroAbierto.confianzaMedia} %`
                    : '—'}
                </span>
                <span className="mini-metrica-etiqueta">Confianza IA</span>
              </div>
            </div>

            <p className="modal-subtitulo">
              Ordenadas de mejor a peor nota (toca una para abrirla)
            </p>

            <div className="lista-comparativa-genero">
              {elementoGeneroAbierto.fotos.map((foto, indice) => {
                const nota = foto.analisis?.notaForma ?? 0
                const confianza = foto.analisis?.confianzaNube ?? null
                return (
                  <Link
                    key={foto.id}
                    to={`/coleccion/${foto.id}`}
                    className="fila-comparativa"
                  >
                    <div className="comparativa-thumb-marco">
                      {foto.urlFirmada ? (
                        <img
                          src={foto.urlFirmada}
                          alt={foto.textoForma}
                          className="comparativa-thumb"
                          loading="lazy"
                        />
                      ) : (
                        <div className="miniatura-placeholder" />
                      )}
                      {indice === 0 && elementoGeneroAbierto.cantidad > 1 && (
                        <span className="insignia-top" title="Mejor nota">
                          ★
                        </span>
                      )}
                    </div>
                    <div className="comparativa-cuerpo">
                      <div className="comparativa-fila-top">
                        <p className="comparativa-forma">«{foto.textoForma}»</p>
                        <span className="comparativa-nota">{nota}/10</span>
                      </div>
                      <div className="barra-progreso-logro" aria-hidden="true">
                        <div
                          className="barra-progreso-relleno"
                          style={{ width: `${nota * 10}%` }}
                        />
                      </div>
                      <p className="comparativa-meta">
                        {confianza !== null ? `Confianza ${confianza} %` : ''}
                        {foto.ubicacionTexto ? ` · ${foto.ubicacionTexto}` : ''}
                      </p>
                    </div>
                  </Link>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
