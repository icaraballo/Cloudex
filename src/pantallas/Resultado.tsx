import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import AnilloNota from '../componentes/AnilloNota'
import ControlVisibilidad from '../componentes/ControlVisibilidad'
import FichaNube from '../componentes/FichaNube'
import Icono from '../componentes/Icono'
import VisorFotoTrazo from '../componentes/VisorFotoTrazo'
import {
  ETIQUETAS_CATEGORIA_FORMA,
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

  const insigniaMock =
    resultado.proveedor === 'mock' ? (
      <span className="insignia-mock">Mock</span>
    ) : null

  // Caso 1: rechazo amable («no es cielo»)
  if (!respuesta.es_cielo) {
    return (
      <main className="pantalla-foto pantalla-resultado">
        <section className="foto-escenario foto-escenario-detalle">
          <VisorFotoTrazo
            foto={foto}
            dibujo={dibujo}
            mostrarDibujo={false}
            alt="Foto analizada"
          />
          <header className="foto-cabecera">
            <button
              type="button"
              className="btn-icono"
              aria-label="Nueva foto"
              onClick={manejarOtraFoto}
            >
              <Icono nombre="atras" />
            </button>
            {insigniaMock}
          </header>
        </section>

        <section className="panel-inferior" role="status">
          <h1 className="titulo-rechazo">Esto no parece un cielo 🙂</h1>
          <p className="texto-comentario">{respuesta.motivo_rechazo}</p>
          <p className="nota-rechazo">
            No se ha guardado la foto. Prueba con una imagen en la que se vea el
            cielo o alguna nube.
          </p>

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
        </section>
      </main>
    )
  }

  // Caso 2: análisis válido de cielo + nube + forma
  const { nube, forma } = respuesta
  const etiquetaCategoria = ETIQUETAS_CATEGORIA_FORMA[forma.categoria]
  const etiquetaMomento = momentoDia
    ? MOMENTOS_DIA.find((m) => m.valor === momentoDia)?.etiqueta
    : null

  return (
    <main className="pantalla-foto pantalla-resultado">
      <section className="foto-escenario foto-escenario-detalle">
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
        <header className="foto-cabecera">
          <button
            type="button"
            className="btn-icono"
            aria-label="Nueva foto"
            onClick={manejarOtraFoto}
          >
            <Icono nombre="atras" />
          </button>
          {insigniaMock}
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

      <section className="panel-inferior" aria-label="Resultado del análisis">
        <div className="cabecera-forma">
          <div className="cabecera-forma-textos">
            <span className="etiqueta-seccion">
              Tu forma · {etiquetaCategoria}
            </span>
            <h1 className="texto-forma-usuario">«{textoForma}»</h1>
          </div>
          <AnilloNota
            nota={forma.nota}
            etiqueta={`Nota ${forma.nota} sobre 10`}
          />
        </div>

        <p className="texto-comentario">{forma.comentario}</p>

        <FichaNube
          tipo={nube.tipo}
          confianza={nube.confianza}
          rasgos={nube.rasgos_especiales}
          comentario={nube.comentario}
        />

        {novedades &&
          (novedades.nuevoGenero || novedades.nuevosLogros.length > 0) && (
            <section
              className="aviso-logros"
              aria-label="Nuevos logros desbloqueados"
              role="status"
            >
              <div className="aviso-logros-cabecera">
                <span className="etiqueta-acento">
                  <Icono nombre="logros" tamano={18} /> ¡Logro desbloqueado!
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

        <div className="acciones-resultado">
          {fotoId && (
            <button
              type="button"
              className="btn-secundario"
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
      </section>
    </main>
  )
}
