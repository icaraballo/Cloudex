import { useEffect, useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router'
import LienzoDibujo from '../componentes/LienzoDibujo'
import {
  formatearTamanoKb,
  generarFotoConTrazo,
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

interface EditorProps {
  foto: FotoProcesada | null
  onLimpiarFoto: () => void
}

interface ResumenEnvio {
  fotoConTrazo: FotoProcesada
  dibujoJson: string
}

export default function Editor({ foto, onLimpiarFoto }: EditorProps) {
  const navegar = useNavigate()

  const [trazos, setTrazos] = useState<Trazo[]>([])
  const [colorActual, setColorActual] = useState<string>(COLOR_TRAZO_DEFECTO)
  const [cerrarTrazo, setCerrarTrazo] = useState<boolean>(true)
  const [textoForma, setTextoForma] = useState<string>('')
  const [ubicacionTexto, setUbicacionTexto] = useState<string>('')
  const [momentoDia, setMomentoDia] = useState<MomentoDia | ''>('')
  const [mostrarOpcionales, setMostrarOpcionales] = useState<boolean>(false)

  const [generando, setGenerando] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)
  const [resumen, setResumen] = useState<ResumenEnvio | null>(null)
  const [mostrarDibujoEnResumen, setMostrarDibujoEnResumen] =
    useState<boolean>(false)

  useEffect(() => {
    return () => {
      if (resumen) {
        URL.revokeObjectURL(resumen.fotoConTrazo.url)
      }
    }
  }, [resumen])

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
    if (resumen) {
      URL.revokeObjectURL(resumen.fotoConTrazo.url)
      setResumen(null)
    }
    onLimpiarFoto()
    navegar('/')
  }

  function cerrarResumen() {
    if (resumen) {
      URL.revokeObjectURL(resumen.fotoConTrazo.url)
      setResumen(null)
    }
    setMostrarDibujoEnResumen(false)
  }

  async function manejarEnviar(e: FormEvent) {
    e.preventDefault()
    if (!foto || !puedeAnalizar) return

    setError(null)
    setGenerando(true)

    try {
      const dibujo = crearDibujo(trazos)
      const fotoConTrazo = await generarFotoConTrazo(foto, dibujo)

      if (resumen) {
        URL.revokeObjectURL(resumen.fotoConTrazo.url)
      }

      setMostrarDibujoEnResumen(false)
      setResumen({
        fotoConTrazo,
        dibujoJson: JSON.stringify(dibujo, null, 2),
      })
    } catch (err) {
      const mensaje =
        err instanceof Error
          ? err.message
          : 'No se pudo preparar la imagen para analizar.'
      setError(mensaje)
    } finally {
      setGenerando(false)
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

  if (resumen) {
    return (
      <main className="pantalla-editor">
        <header className="barra-superior">
          <button type="button" className="btn-texto" onClick={cerrarResumen}>
            ← Seguir editando
          </button>
          <span className="titulo-barra">Comprobación · Hito 2</span>
        </header>

        <section className="resumen-hito2">
          <div className="resumen-imagen-caja">
            <img
              src={mostrarDibujoEnResumen ? resumen.fotoConTrazo.url : foto.url}
              alt={
                mostrarDibujoEnResumen
                  ? 'Foto con trazo para la IA'
                  : 'Foto limpia sin EXIF'
              }
              className="resumen-imagen"
            />
          </div>

          <button
            type="button"
            className="btn-secundario"
            onClick={() => setMostrarDibujoEnResumen((v) => !v)}
          >
            {mostrarDibujoEnResumen
              ? 'Ver foto limpia (sin EXIF)'
              : 'Ver el dibujo del autor (versión para la IA)'}
          </button>

          <div className="resumen-datos">
            <p>
              <strong>Qué ves:</strong> {textoLimpio}
            </p>
            {ubicacionTexto.trim() && (
              <p>
                <strong>Lugar:</strong> {ubicacionTexto.trim()}
              </p>
            )}
            {momentoDia && (
              <p>
                <strong>Momento del día:</strong>{' '}
                {MOMENTOS_DIA.find((m) => m.valor === momentoDia)?.etiqueta}
              </p>
            )}
            <p className="meta-tecnica">
              Foto limpia: {foto.ancho} × {foto.alto} px ·{' '}
              {formatearTamanoKb(foto.bytes)} · {trazos.length}{' '}
              {trazos.length === 1 ? 'trazo' : 'trazos'}
            </p>
          </div>

          <details className="detalles-json">
            <summary>Ver JSON del trazo (coordenadas 0–1)</summary>
            <pre>{resumen.dibujoJson}</pre>
          </details>

          <p className="nota-hito">
            En el <strong>hito 3</strong> este botón enviará esta foto al
            proveedor <code>mock</code> y abrirá la pantalla de resultado.
          </p>

          <div className="acciones-resumen">
            <button
              type="button"
              className="btn-primario"
              onClick={manejarOtraFoto}
            >
              Probar con otra foto
            </button>
          </div>
        </section>
      </main>
    )
  }

  return (
    <main className="pantalla-editor">
      <header className="barra-superior">
        <button type="button" className="btn-texto" onClick={manejarOtraFoto}>
          ← Otra foto
        </button>
        <span className="titulo-barra">Dibuja lo que ves</span>
      </header>

      <LienzoDibujo
        foto={foto}
        trazos={trazos}
        colorActual={colorActual}
        cerrarTrazo={cerrarTrazo}
        onAgregarTrazo={manejarAgregarTrazo}
      />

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
                style={{ backgroundColor: color.hex }}
                onClick={() => setColorActual(color.hex)}
              />
            )
          })}
        </div>

        <div className="controles-trazo">
          <button
            type="button"
            className={`btn-chip${cerrarTrazo ? ' activo' : ''}`}
            aria-pressed={cerrarTrazo}
            onClick={() => setCerrarTrazo((v) => !v)}
          >
            Cerrar trazo: {cerrarTrazo ? 'Sí' : 'No'}
          </button>

          <div className="controles-edicion">
            <button
              type="button"
              className="btn-chip"
              disabled={trazos.length === 0}
              onClick={manejarDeshacer}
            >
              Deshacer
            </button>
            <button
              type="button"
              className="btn-chip"
              disabled={trazos.length === 0}
              onClick={manejarBorrarTodo}
            >
              Borrar todo
            </button>
          </div>
        </div>
      </section>

      <form className="formulario-editor" onSubmit={manejarEnviar}>
        <label className="campo">
          <span className="etiqueta">¿Qué ves en esta nube? *</span>
          <input
            type="text"
            value={textoForma}
            onChange={(e) => setTextoForma(e.target.value)}
            placeholder="Ej.: un dragón con sombrero"
            maxLength={120}
            autoComplete="off"
          />
        </label>

        <button
          type="button"
          className="btn-desplegar"
          aria-expanded={mostrarOpcionales}
          onClick={() => setMostrarOpcionales((v) => !v)}
        >
          {mostrarOpcionales
            ? '▾ Ocultar lugar y momento'
            : '▸ Añadir lugar o momento del día (opcional)'}
        </button>

        {mostrarOpcionales && (
          <div className="bloque-opcionales">
            <label className="campo">
              <span className="etiqueta">Lugar (opcional, sin GPS)</span>
              <input
                type="text"
                value={ubicacionTexto}
                onChange={(e) => setUbicacionTexto(e.target.value)}
                placeholder="Ej.: Zaragoza, Monte Perdido…"
                maxLength={80}
                autoComplete="off"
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

        <button
          type="submit"
          className="btn-primario"
          disabled={!puedeAnalizar || generando}
        >
          {generando ? 'Preparando…' : 'Analizar'}
        </button>

        {pistaFaltante && <p className="pista-validacion">{pistaFaltante}</p>}
      </form>
    </main>
  )
}
