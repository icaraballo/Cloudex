import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import Icono from '../componentes/Icono'
import { ETIQUETAS_TIPO_NUBE, type TipoNube } from '../lib/analisis'
import {
  listarFeedComunidad,
  type FotoComunidad,
  type OrdenFeed,
} from '../lib/comunidad'
import { formatearNota } from '../lib/formato'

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
      <header className="cabecera-seccion">
        <h1 className="titulo-pantalla">Comunidad</h1>
        <label className="selector-filtro-texto">
          <span className="oculto-visual">Filtrar por tipo de nube</span>
          <select
            className="selector-filtro"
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
          <Icono nombre="flechaAbajo" tamano={16} />
        </label>
      </header>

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
            aria-pressed={orden === op.valor}
            onClick={() => cambiarOrden(op.valor)}
          >
            {op.etiqueta}
          </button>
        ))}
      </div>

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
                    {formatearNota(foto.notaMixta, true)}
                  </span>

                  <div className="feed-info">
                    <div className="feed-textos">
                      <h2 className="feed-forma">«{foto.textoForma}»</h2>
                      <p className="feed-meta">
                        <span className="feed-autor">@{foto.autorApodo}</span>
                        {' · '}
                        {nombreNube} · IA {foto.notaIA}/10
                        {foto.totalVotos > 0 && foto.mediaComunidad !== null
                          ? ` · Comunidad ${formatearNota(foto.mediaComunidad, true)} (${foto.totalVotos})`
                          : ' · Sin votos aún'}
                      </p>
                    </div>
                    <Icono nombre="ojo" />
                  </div>
                </div>
              </Link>
            )
          })}
        </section>
      )}
    </main>
  )
}
