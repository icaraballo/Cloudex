import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ETIQUETAS_TIPO_NUBE, type TipoNube } from '../lib/analisis'
import { useAuth } from '../lib/authContext'
import {
  listarFeedComunidad,
  type FotoComunidad,
  type OrdenFeed,
} from '../lib/comunidad'

const GENEROS_FILTRO: readonly TipoNube[] = [
  'cumulo',
  'cumulonimbo',
  'cirro',
  'cirrocumulo',
  'cirrostrato',
  'altocumulo',
  'altostrato',
  'estratocumulo',
  'estrato',
  'nimbostrato',
]

export default function Comunidad() {
  const navegar = useNavigate()
  const { perfil } = useAuth()

  const [orden, setOrden] = useState<OrdenFeed>('recientes')
  const [tipoNube, setTipoNube] = useState<TipoNube | ''>('')
  const [fotos, setFotos] = useState<FotoComunidad[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [intento, setIntento] = useState(0)

  useEffect(() => {
    let activo = true
    listarFeedComunidad({ orden, tipoNube })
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
              : 'No se pudo cargar la Comunidad.',
          )
          setCargando(false)
        }
      })

    return () => {
      activo = false
    }
  }, [orden, tipoNube, intento])

  function cambiarOrden(nuevo: OrdenFeed) {
    setCargando(true)
    setError(null)
    setOrden(nuevo)
  }

  function cambiarTipo(nuevo: TipoNube | '') {
    setCargando(true)
    setError(null)
    setTipoNube(nuevo)
  }

  return (
    <main className="pantalla-coleccion">
      <header className="barra-superior">
        <button
          type="button"
          className="btn-texto"
          onClick={() => navegar('/')}
        >
          ← Nueva foto
        </button>
        <span className="titulo-barra">Comunidad</span>
        <div className="nav-derecha">
          <Link to="/coleccion" className="btn-texto enlace-texto">
            Mi colección
          </Link>
          {perfil?.esAdmin && (
            <Link to="/admin" className="btn-texto enlace-texto">
              Admin
            </Link>
          )}
        </div>
      </header>

      <section className="barra-filtros-comunidad" aria-label="Filtros del feed">
        <div className="grupo-orden" role="group" aria-label="Ordenar por">
          {(
            [
              { valor: 'recientes', etiqueta: 'Recientes' },
              { valor: 'mejor_valoradas', etiqueta: 'Mejor nota' },
              { valor: 'mas_votadas', etiqueta: 'Más votadas' },
            ] as const
          ).map((op) => (
            <button
              key={op.valor}
              type="button"
              className={`btn-chip${orden === op.valor ? ' activo' : ''}`}
              onClick={() => cambiarOrden(op.valor)}
            >
              {op.etiqueta}
            </button>
          ))}
        </div>

        <select
          className="selector-filtro"
          aria-label="Filtrar por tipo de nube"
          value={tipoNube}
          onChange={(e) => cambiarTipo(e.target.value as TipoNube | '')}
        >
          <option value="">Todos los tipos de nube</option>
          {GENEROS_FILTRO.map((g) => (
            <option key={g} value={g}>
              {ETIQUETAS_TIPO_NUBE[g].nombre}
            </option>
          ))}
        </select>
      </section>

      {cargando && <p className="estado-centrado">Cargando nubes…</p>}

      {error && (
        <div className="bloque-reintentar" role="alert">
          <p className="mensaje-error">{error}</p>
          <button
            type="button"
            className="btn-secundario"
            onClick={() => {
              setCargando(true)
              setError(null)
              setIntento((n) => n + 1)
            }}
          >
            Reintentar
          </button>
        </div>
      )}

      {!cargando && !error && fotos.length === 0 && (
        <section className="estado-vacio">
          <p>
            Todavía no hay nubes públicas con este filtro. ¡Anímate a compartir
            una desde tu colección!
          </p>
          <button
            type="button"
            className="btn-primario"
            onClick={() => navegar('/coleccion')}
          >
            Ir a mi colección
          </button>
        </section>
      )}

      {!cargando && fotos.length > 0 && (
        <section className="lista-feed-comunidad" aria-label="Fotos públicas">
          {fotos.map((foto) => {
            const nombreNube = ETIQUETAS_TIPO_NUBE[foto.tipoNube].nombre
            return (
              <Link
                key={foto.id}
                to={`/comunidad/${foto.id}`}
                className="tarjeta-feed"
              >
                <div className="feed-marco">
                  {foto.urlFirmada ? (
                    <img
                      src={foto.urlFirmada}
                      alt={`Foto limpia de nube de @${foto.autorApodo}`}
                      className="feed-img"
                      loading="lazy"
                    />
                  ) : (
                    <div className="miniatura-placeholder" />
                  )}
                  <span className="insignia-nota-feed">
                    {foto.notaMixta.toFixed(1)}/10
                  </span>
                </div>

                <div className="feed-info">
                  <div className="feed-cabecera-info">
                    <p className="feed-forma">«{foto.textoForma}»</p>
                    <span className="feed-autor">@{foto.autorApodo}</span>
                  </div>
                  <p className="feed-meta">
                    {nombreNube} · IA {foto.notaIA}/10
                    {foto.totalVotos > 0 && foto.mediaComunidad !== null
                      ? ` · Comunidad ${foto.mediaComunidad.toFixed(1)} (${foto.totalVotos})`
                      : ' · Sin votos aún'}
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
