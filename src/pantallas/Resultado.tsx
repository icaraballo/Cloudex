import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import ControlVisibilidad from '../componentes/ControlVisibilidad'
import VisorFotoTrazo from '../componentes/VisorFotoTrazo'
import {
  ETIQUETAS_CATEGORIA_FORMA,
  formatearRasgoEspecial,
  formatearTituloNube,
  type ResultadoAnalisis,
} from '../lib/analisis'
import { listarMiColeccion, type VisibilidadFoto } from '../lib/coleccion'
import { type FotoProcesada } from '../lib/imagen'
import { detectarNovedadesFoto, type NovedadesLogrosFoto } from '../lib/logros'
import { MOMENTOS_DIA, type Dibujo, type MomentoDia } from '../lib/trazo'

export interface SesionAnalisis {
  foto: FotoProcesada
  dibujo: Dibujo
  textoForma: string
  ubicacionTexto: string
  momentoDia: MomentoDia | ''
  resultado: ResultadoAnalisis
  fotoId: string | null
  restantesHoy: number | null
}

interface ResultadoProps {
  sesion: SesionAnalisis | null
  onNuevaFoto: () => void
}

export default function Resultado({ sesion, onNuevaFoto }: ResultadoProps) {
  const navegar = useNavigate()
  // Regla de producto: la foto siempre se muestra limpia primero
  const [mostrarDibujo, setMostrarDibujo] = useState<boolean>(false)
  const [novedades, setNovedades] = useState<NovedadesLogrosFoto | null>(null)
  const [visibilidad, setVisibilidad] = useState<VisibilidadFoto>('privada')

  const fotoIdActual = sesion?.fotoId ?? null
  const esCieloValido = sesion?.resultado.respuesta.es_cielo ?? false

  useEffect(() => {
    if (!fotoIdActual || !esCieloValido) {
      return
    }
    let activo = true
    listarMiColeccion({ conUrls: false })
      .then((fotos) => {
        if (!activo) return
        const diff = detectarNovedadesFoto(fotos, fotoIdActual)
        if (diff.nuevoGenero || diff.nuevosLogros.length > 0) {
          setNovedades(diff)
        } else {
          setNovedades(null)
        }
      })
      .catch(() => {})

    return () => {
      activo = false
    }
  }, [fotoIdActual, esCieloValido])

  if (!sesion) {
    return <Navigate to="/" replace />
  }

  const {
    foto,
    dibujo,
    textoForma,
    ubicacionTexto,
    momentoDia,
    resultado,
    fotoId,
    restantesHoy,
  } = sesion
  const { respuesta } = resultado

  function manejarOtraFoto() {
    onNuevaFoto()
    navegar('/')
  }

  function manejarVolverEditor() {
    navegar('/editor')
  }

  // Caso 1: rechazo amable («no es cielo»)
  if (!respuesta.es_cielo) {
    return (
      <main className="pantalla-resultado">
        <header className="barra-superior">
          <button type="button" className="btn-texto" onClick={manejarOtraFoto}>
            ← Nueva foto
          </button>
          <span className="titulo-barra">Resultado</span>
          {resultado.proveedor === 'mock' && (
            <span className="insignia-mock">Mock</span>
          )}
        </header>

        <VisorFotoTrazo
          foto={foto}
          dibujo={dibujo}
          mostrarDibujo={false}
          alt="Foto analizada"
        />

        <section className="tarjeta-rechazo" role="status">
          <h1 className="titulo-rechazo">Esto no parece un cielo 🙂</h1>
          <p className="texto-comentario">{respuesta.motivo_rechazo}</p>
          <p className="nota-rechazo">
            No se ha guardado la foto. Prueba con una imagen en la que se vea el
            cielo o alguna nube.
          </p>
        </section>

        <div className="acciones-resultado">
          <button
            type="button"
            className="btn-primario"
            onClick={manejarOtraFoto}
          >
            Probar con otra foto
          </button>
          <button
            type="button"
            className="btn-secundario"
            onClick={manejarVolverEditor}
          >
            Volver al editor
          </button>
        </div>
      </main>
    )
  }

  // Caso 2: análisis válido de cielo + nube + forma
  const { nube, forma } = respuesta
  const tituloNube = formatearTituloNube(nube.tipo, nube.confianza)
  const etiquetaCategoria = ETIQUETAS_CATEGORIA_FORMA[forma.categoria]
  const etiquetaMomento = momentoDia
    ? MOMENTOS_DIA.find((m) => m.valor === momentoDia)?.etiqueta
    : null

  return (
    <main className="pantalla-resultado">
      <header className="barra-superior">
        <button type="button" className="btn-texto" onClick={manejarOtraFoto}>
          ← Nueva foto
        </button>
        <span className="titulo-barra">Resultado</span>
        {resultado.proveedor === 'mock' && (
          <span className="insignia-mock">Mock</span>
        )}
      </header>

      <VisorFotoTrazo
        foto={foto}
        dibujo={dibujo}
        mostrarDibujo={mostrarDibujo}
        alt={
          mostrarDibujo
            ? `Foto de nube con el dibujo de «${textoForma}»`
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

      <section className="tarjeta-resultado" aria-label="Tipo de nube">
        <div className="cabecera-tarjeta">
          <span className="etiqueta-seccion">Tipo de nube</span>
          <span className="insignia-porcentaje">{nube.confianza} %</span>
        </div>

        <h1 className="titulo-nube">{tituloNube}</h1>

        {nube.rasgos_especiales.length > 0 && (
          <div className="lista-rasgos" aria-label="Rasgos especiales">
            {nube.rasgos_especiales.map((rasgo) => (
              <span key={rasgo} className="insignia-rasgo">
                ✦ {formatearRasgoEspecial(rasgo)}
              </span>
            ))}
          </div>
        )}

        <p className="texto-comentario">{nube.comentario}</p>
      </section>

      <section className="tarjeta-resultado" aria-label="Tu forma">
        <div className="cabecera-tarjeta">
          <span className="etiqueta-seccion">Tu forma</span>
          <span className="insignia-categoria">{etiquetaCategoria}</span>
        </div>

        <div className="fila-forma">
          <p className="texto-forma-usuario">«{textoForma}»</p>
          <span
            className="nota-forma"
            aria-label={`Nota ${forma.nota} sobre 10`}
          >
            {forma.nota}
            <span className="nota-sobre">/10</span>
          </span>
        </div>

        <div className="barra-nota" aria-hidden="true">
          <div
            className="barra-nota-relleno"
            style={{ width: `${forma.nota * 10}%` }}
          />
        </div>

        <p className="texto-comentario">{forma.comentario}</p>
      </section>

      {novedades &&
        (novedades.nuevoGenero || novedades.nuevosLogros.length > 0) && (
          <section
            className="tarjeta-novedades-logros"
            aria-label="Nuevos logros desbloqueados"
            role="status"
          >
            <div className="cabecera-tarjeta">
              <span className="etiqueta-seccion etiqueta-acento">
                ¡Logro desbloqueado!
              </span>
              <Link to="/logros" className="btn-texto enlace-texto">
                Ver logros →
              </Link>
            </div>

            {novedades.nuevoGenero && (
              <p className="novedad-genero">
                ☁️ Nuevo tipo en tu álbum:{' '}
                <strong>{novedades.nuevoGenero.nombre}</strong>
              </p>
            )}

            {novedades.nuevosLogros.length > 0 && (
              <ul className="lista-novedades-logros">
                {novedades.nuevosLogros.map((logro) => (
                  <li key={logro.id} className="item-novedad-logro">
                    <span aria-hidden="true">{logro.icono}</span>
                    <span>
                      <strong>{logro.titulo}</strong> — {logro.descripcion}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

      {fotoId && (
        <ControlVisibilidad
          fotoId={fotoId}
          visibilidad={visibilidad}
          onCambio={setVisibilidad}
        />
      )}

      {(ubicacionTexto || etiquetaMomento) && (
        <p className="meta-contexto">
          {[ubicacionTexto, etiquetaMomento].filter(Boolean).join(' · ')}
        </p>
      )}

      <p className="meta-proveedor">
        {fotoId ? 'Guardada en tu colección · ' : ''}
        {restantesHoy !== null
          ? restantesHoy === 0
            ? 'Has agotado tus análisis de hoy · '
            : restantesHoy === 1
              ? 'Te queda 1 análisis hoy · '
              : `Te quedan ${restantesHoy} análisis hoy · `
          : ''}
        <code>{resultado.proveedor}</code> (<code>{resultado.modelo}</code>)
      </p>

      <div className="acciones-resultado">
        {fotoId && (
          <button
            type="button"
            className="btn-primario"
            onClick={() => navegar('/coleccion')}
          >
            Ver mi colección
          </button>
        )}
        <button
          type="button"
          className={fotoId ? 'btn-secundario' : 'btn-primario'}
          onClick={manejarOtraFoto}
        >
          Analizar otra nube
        </button>
        <button
          type="button"
          className="btn-texto"
          onClick={manejarVolverEditor}
        >
          Volver al editor
        </button>
      </div>
    </main>
  )
}
