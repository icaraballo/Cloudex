import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router'
import Icono from '../componentes/Icono'
import LienzoDibujo from '../componentes/LienzoDibujo'
import { analizarEnServidor } from '../lib/coleccion'
import {
  generarFotoConTrazo,
  generarMiniatura,
  type FotoProcesada,
} from '../lib/imagen'
import {
  COLOR_TRAZO_DEFECTO,
  COLORES_TRAZO,
  crearDibujo,
  MOMENTOS_DIA,
  type MomentoDia,
  type Trazo,
} from '../lib/trazo'
import { type SesionAnalisis } from './Resultado'

interface EditorProps {
  foto: FotoProcesada | null
  onLimpiarFoto: () => void
  onAnalisisListo: (sesion: SesionAnalisis) => void
}

export default function Editor({
  foto,
  onLimpiarFoto,
  onAnalisisListo,
}: EditorProps) {
  const navegar = useNavigate()

  const [trazos, setTrazos] = useState<Trazo[]>([])
  const [colorActual, setColorActual] = useState<string>(COLOR_TRAZO_DEFECTO)
  const [cerrarTrazo, setCerrarTrazo] = useState<boolean>(true)
  const [textoForma, setTextoForma] = useState<string>('')
  const [ubicacionTexto, setUbicacionTexto] = useState<string>('')
  const [momentoDia, setMomentoDia] = useState<MomentoDia | ''>('')
  const [mostrarOpcionales, setMostrarOpcionales] = useState<boolean>(false)

  const [analizando, setAnalizando] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)

  if (!foto) {
    return <Navigate to="/" replace />
  }

  const textoLimpio = textoForma.trim()
  const puedeAnalizar = trazos.length > 0 && textoLimpio.length > 0

  function manejarAgregarTrazo(trazo: Trazo) {
    setTrazos((previos) => [...previos, trazo])
  }

  function manejarDeshacer() {
    setTrazos((previos) => previos.slice(0, -1))
  }

  function manejarBorrarTodo() {
    setTrazos([])
  }

  function manejarOtraFoto() {
    onLimpiarFoto()
    navegar('/')
  }

  async function manejarEnviar(e: FormEvent) {
    e.preventDefault()
    if (!foto || !puedeAnalizar || analizando) return

    setError(null)
    setAnalizando(true)

    try {
      const dibujo = crearDibujo(trazos)
      const fotoConTrazo = await generarFotoConTrazo(foto, dibujo)

      // La versión con trazo solo sirve para enviarla a la IA; no se guarda
      URL.revokeObjectURL(fotoConTrazo.url)

      // La miniatura es opcional: si falla, se guarda igualmente la foto grande
      const fotoMini = await generarMiniatura(foto).catch(() => undefined)

      const ubicacionLimpia = ubicacionTexto.trim()
      const { resultado, fotoId, restantesHoy } = await analizarEnServidor({
        fotoLimpia: foto.blob,
        fotoMini,
        fotoConTrazo: fotoConTrazo.blob,
        dibujo,
        textoForma: textoLimpio,
        ubicacionTexto: ubicacionLimpia || undefined,
        momentoDia,
      })

      onAnalisisListo({
        foto,
        dibujo,
        textoForma: textoLimpio,
        ubicacionTexto: ubicacionLimpia,
        momentoDia,
        resultado,
        fotoId,
        restantesHoy,
      })
      navegar('/resultado')
    } catch (err) {
      const mensaje =
        err instanceof Error
          ? err.message
          : 'No pudimos analizar la foto ahora mismo. Inténtalo de nuevo.'
      setError(mensaje)
    } finally {
      setAnalizando(false)
    }
  }

  let pistaFaltante: string | null = null
  if (trazos.length === 0 && textoLimpio.length === 0) {
    pistaFaltante = 'Dibuja al menos un trazo sobre la nube y escribe qué ves.'
  } else if (trazos.length === 0) {
    pistaFaltante = 'Dibuja al menos un trazo sobre la nube para continuar.'
  } else if (textoLimpio.length === 0) {
    pistaFaltante = 'Escribe qué ves en tu dibujo para continuar.'
  }

  return (
    <main className="pantalla-foto pantalla-editor">
      <section className="foto-escenario">
        <LienzoDibujo
          foto={foto}
          trazos={trazos}
          colorActual={colorActual}
          cerrarTrazo={cerrarTrazo}
          deshabilitado={analizando}
          onAgregarTrazo={manejarAgregarTrazo}
        />

        <header className="foto-cabecera">
          <button
            type="button"
            className="btn-icono"
            aria-label="Otra foto"
            disabled={analizando}
            onClick={manejarOtraFoto}
          >
            <Icono nombre="atras" />
          </button>
          <span className="chip-cristal titulo-barra">Dibuja lo que ves</span>
          <button
            type="button"
            className="btn-icono"
            aria-label="Deshacer"
            disabled={trazos.length === 0 || analizando}
            onClick={manejarDeshacer}
          >
            <Icono nombre="deshacer" />
          </button>
        </header>
      </section>

      <section className="herramientas" aria-label="Herramientas de dibujo">
        <div className="paleta" role="radiogroup" aria-label="Color del trazo">
          {COLORES_TRAZO.map((color) => {
            const seleccionado = colorActual === color.hex
            return (
              <button
                key={color.hex}
                type="button"
                role="radio"
                aria-checked={seleccionado}
                aria-label={`Color ${color.nombre}`}
                className={`color-swatch${seleccionado ? ' seleccionado' : ''}`}
                disabled={analizando}
                onClick={() => setColorActual(color.hex)}
              >
                <span style={{ backgroundColor: color.hex }} />
              </button>
            )
          })}
        </div>

        <div className="controles-trazo">
          <button
            type="button"
            className={`btn-icono${cerrarTrazo ? ' acento' : ''}`}
            aria-pressed={cerrarTrazo}
            aria-label={`Cerrar trazo: ${cerrarTrazo ? 'Sí' : 'No'}`}
            title={`Cerrar trazo: ${cerrarTrazo ? 'Sí' : 'No'}`}
            disabled={analizando}
            onClick={() => setCerrarTrazo((v) => !v)}
          >
            <Icono nombre="cerrarTrazo" />
          </button>
          <button
            type="button"
            className="btn-icono"
            aria-label="Borrar todo"
            title="Borrar todo"
            disabled={trazos.length === 0 || analizando}
            onClick={manejarBorrarTodo}
          >
            <Icono nombre="papelera" />
          </button>
        </div>
      </section>

      <form className="panel-inferior" onSubmit={manejarEnviar}>
        <div className="fila-texto-forma">
          <label className="campo">
            <span className="etiqueta">¿Qué ves en esta nube? *</span>
            <input
              type="text"
              value={textoForma}
              onChange={(e) => setTextoForma(e.target.value)}
              placeholder="Ej.: un dragón con sombrero"
              maxLength={120}
              autoComplete="off"
              disabled={analizando}
            />
          </label>
          <button
            type="button"
            className={`btn-icono btn-icono-solido${mostrarOpcionales ? ' acento' : ''}`}
            aria-expanded={mostrarOpcionales}
            aria-controls="bloque-opcionales"
            aria-label={
              mostrarOpcionales
                ? 'Ocultar lugar y momento'
                : 'Añadir lugar o momento del día (opcional)'
            }
            disabled={analizando}
            onClick={() => setMostrarOpcionales((v) => !v)}
          >
            <Icono nombre="pin" />
          </button>
        </div>

        {mostrarOpcionales && (
          <div className="bloque-opcionales" id="bloque-opcionales">
            <label className="campo">
              <span className="etiqueta">Lugar (opcional, sin GPS)</span>
              <input
                type="text"
                value={ubicacionTexto}
                onChange={(e) => setUbicacionTexto(e.target.value)}
                placeholder="Ej.: Zaragoza, Monte Perdido…"
                maxLength={80}
                autoComplete="off"
                disabled={analizando}
              />
            </label>

            <div className="campo">
              <span className="etiqueta">Momento del día (opcional)</span>
              <div
                className="chips-momento"
                role="group"
                aria-label="Momento del día"
              >
                {MOMENTOS_DIA.map((m) => {
                  const activo = momentoDia === m.valor
                  return (
                    <button
                      key={m.valor}
                      type="button"
                      className={`btn-chip${activo ? ' activo' : ''}`}
                      aria-pressed={activo}
                      disabled={analizando}
                      onClick={() => setMomentoDia(activo ? '' : m.valor)}
                    >
                      {m.etiqueta}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {error && (
          <p className="mensaje-error" role="alert">
            {error}
          </p>
        )}

        {analizando && (
          <div className="estado-analizando" role="status" aria-live="polite">
            <span className="spinner" aria-hidden="true" />
            <span>
              Analizando la nube y tu dibujo… Esto puede tardar unos segundos.
            </span>
          </div>
        )}

        <button
          type="submit"
          className="btn-primario"
          disabled={!puedeAnalizar || analizando}
        >
          {analizando ? 'Analizando nube…' : 'Analizar'}
        </button>

        {pistaFaltante && <p className="pista-validacion">{pistaFaltante}</p>}
      </form>
    </main>
  )
}
