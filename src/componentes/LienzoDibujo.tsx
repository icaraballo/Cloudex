import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react'
import { type FotoProcesada } from '../lib/imagen'
import Icono from './Icono'
import {
  GROSOR_TRAZO_DEFECTO,
  pintarTrazos,
  redondearCoordenada,
  type PuntoNormalizado,
  type Trazo,
} from '../lib/trazo'

interface LienzoDibujoProps {
  foto: FotoProcesada
  trazos: readonly Trazo[]
  colorActual: string
  cerrarTrazo: boolean
  deshabilitado?: boolean
  onAgregarTrazo: (trazo: Trazo) => void
}

interface VistaZoom {
  escala: number
  x: number
  y: number
}

interface EstadoPellizco {
  distInicial: number
  centroInicialX: number
  centroInicialY: number
  vistaInicial: VistaZoom
}

const DISTANCIA_MINIMA_NORMALIZADA = 0.004
const ESCALA_MIN = 1
const ESCALA_MAX = 4
const PASO_ZOOM_BOTON = 0.5
const VISTA_INICIAL: VistaZoom = { escala: 1, x: 0, y: 0 }

export default function LienzoDibujo({
  foto,
  trazos,
  colorActual,
  cerrarTrazo,
  deshabilitado = false,
  onAgregarTrazo,
}: LienzoDibujoProps) {
  const contenedorRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const [vista, setVista] = useState<VistaZoom>(VISTA_INICIAL)
  const vistaRef = useRef<VistaZoom>(VISTA_INICIAL)

  const punterosRef = useRef<Map<number, { x: number; y: number }>>(new Map())
  const pellizcoRef = useRef<EstadoPellizco | null>(null)
  const bloqueoPostPellizcoRef = useRef<boolean>(false)

  const punteroActivoRef = useRef<number | null>(null)
  const puntosEnCursoRef = useRef<PuntoNormalizado[]>([])

  function aplicarVista(nuevaVista: VistaZoom) {
    vistaRef.current = nuevaVista
    setVista(nuevaVista)
  }

  function limitarVista(escala: number, x: number, y: number): VistaZoom {
    const escalaLimitada = Math.min(ESCALA_MAX, Math.max(ESCALA_MIN, escala))
    const rect = contenedorRef.current?.getBoundingClientRect()
    if (!rect || escalaLimitada <= ESCALA_MIN) {
      return VISTA_INICIAL
    }

    const minX = -(rect.width * (escalaLimitada - 1))
    const minY = -(rect.height * (escalaLimitada - 1))
    return {
      escala: escalaLimitada,
      x: Math.min(0, Math.max(minX, x)),
      y: Math.min(0, Math.max(minY, y)),
    }
  }

  function ajustarZoomCentro(delta: number) {
    const rect = contenedorRef.current?.getBoundingClientRect()
    const actual = vistaRef.current
    const nuevaEscala = Math.min(
      ESCALA_MAX,
      Math.max(ESCALA_MIN, Math.round((actual.escala + delta) * 10) / 10),
    )

    if (!rect || nuevaEscala <= ESCALA_MIN) {
      aplicarVista(VISTA_INICIAL)
      return
    }

    const centroX = rect.width / 2
    const centroY = rect.height / 2
    const factor = nuevaEscala / actual.escala
    const nuevoX = centroX - (centroX - actual.x) * factor
    const nuevoY = centroY - (centroY - actual.y) * factor
    aplicarVista(limitarVista(nuevaEscala, nuevoX, nuevoY))
  }

  function restablecerZoom() {
    aplicarVista(VISTA_INICIAL)
  }

  function redibujar(trazoEnCurso?: Trazo) {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.clearRect(0, 0, canvas.width, canvas.height)
    pintarTrazos(ctx, canvas.width, canvas.height, trazos)

    if (trazoEnCurso && trazoEnCurso.puntos.length >= 2) {
      pintarTrazos(ctx, canvas.width, canvas.height, [trazoEnCurso], {
        mostrarCierrePrevio: cerrarTrazo,
      })
    }
  }

  useEffect(() => {
    redibujar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trazos, foto.ancho, foto.alto])

  useEffect(() => {
    aplicarVista(VISTA_INICIAL)
  }, [foto.url])

  function obtenerPuntoNormalizado(
    e: PointerEvent<HTMLCanvasElement>,
  ): PuntoNormalizado | null {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return null

    const x = redondearCoordenada((e.clientX - rect.left) / rect.width)
    const y = redondearCoordenada((e.clientY - rect.top) / rect.height)
    return [x, y]
  }

  function iniciarPellizco() {
    const rect = contenedorRef.current?.getBoundingClientRect()
    if (!rect) return
    const [p1, p2] = Array.from(punterosRef.current.values())
    if (!p1 || !p2) return

    const distInicial = Math.max(10, Math.hypot(p2.x - p1.x, p2.y - p1.y))
    const centroInicialX = (p1.x + p2.x) / 2 - rect.left
    const centroInicialY = (p1.y + p2.y) / 2 - rect.top

    pellizcoRef.current = {
      distInicial,
      centroInicialX,
      centroInicialY,
      vistaInicial: vistaRef.current,
    }
  }

  function manejarInicio(e: PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId)
    punterosRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

    if (punterosRef.current.size === 2) {
      // Cancelar trazo accidental al apoyar el segundo dedo para hacer zoom
      punteroActivoRef.current = null
      puntosEnCursoRef.current = []
      redibujar()
      bloqueoPostPellizcoRef.current = true
      iniciarPellizco()
      return
    }

    if (punterosRef.current.size > 2 || bloqueoPostPellizcoRef.current) {
      return
    }

    if (punteroActivoRef.current !== null) return
    const punto = obtenerPuntoNormalizado(e)
    if (!punto) return

    punteroActivoRef.current = e.pointerId
    puntosEnCursoRef.current = [punto]
  }

  function manejarMovimiento(e: PointerEvent<HTMLCanvasElement>) {
    if (punterosRef.current.has(e.pointerId)) {
      punterosRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    }

    if (pellizcoRef.current && punterosRef.current.size >= 2) {
      const rect = contenedorRef.current?.getBoundingClientRect()
      const [p1, p2] = Array.from(punterosRef.current.values())
      if (!rect || !p1 || !p2) return

      const { distInicial, centroInicialX, centroInicialY, vistaInicial } =
        pellizcoRef.current
      const distActual = Math.max(10, Math.hypot(p2.x - p1.x, p2.y - p1.y))
      const centroActualX = (p1.x + p2.x) / 2 - rect.left
      const centroActualY = (p1.y + p2.y) / 2 - rect.top

      const nuevaEscala = Math.min(
        ESCALA_MAX,
        Math.max(ESCALA_MIN, vistaInicial.escala * (distActual / distInicial)),
      )
      const factor = nuevaEscala / vistaInicial.escala
      const nuevoX = centroActualX - (centroInicialX - vistaInicial.x) * factor
      const nuevoY = centroActualY - (centroInicialY - vistaInicial.y) * factor

      aplicarVista(limitarVista(nuevaEscala, nuevoX, nuevoY))
      return
    }

    if (punteroActivoRef.current !== e.pointerId) return
    const punto = obtenerPuntoNormalizado(e)
    if (!punto) return

    const puntos = puntosEnCursoRef.current
    const ultimo = puntos[puntos.length - 1]
    const distanciaMinima =
      DISTANCIA_MINIMA_NORMALIZADA / Math.max(1, vistaRef.current.escala)
    if (ultimo) {
      const dx = punto[0] - ultimo[0]
      const dy = punto[1] - ultimo[1]
      if (Math.hypot(dx, dy) < distanciaMinima) return
    }

    puntos.push(punto)
    redibujar({
      color: colorActual,
      grosor: GROSOR_TRAZO_DEFECTO,
      cerrado: false,
      puntos,
    })
  }

  function finalizarTrazo(
    e: PointerEvent<HTMLCanvasElement>,
    cancelar = false,
  ) {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    punterosRef.current.delete(e.pointerId)

    if (punterosRef.current.size < 2) {
      pellizcoRef.current = null
    }
    if (punterosRef.current.size === 0) {
      bloqueoPostPellizcoRef.current = false
    }

    if (punteroActivoRef.current !== e.pointerId) return

    punteroActivoRef.current = null
    const puntos = puntosEnCursoRef.current
    puntosEnCursoRef.current = []

    if (cancelar || puntos.length < 2) {
      redibujar()
      return
    }

    onAgregarTrazo({
      color: colorActual,
      grosor: GROSOR_TRAZO_DEFECTO,
      cerrado: cerrarTrazo && puntos.length >= 3,
      puntos,
    })
  }

  const porcentajeZoom = Math.round(vista.escala * 100)

  return (
    <div className="lienzo-marco">
      <div
        ref={contenedorRef}
        className="lienzo-contenedor"
        // La foto se ve entera (contain): el lienzo tiene la proporción real
        // de la foto, así el trazo se normaliza sobre la foto y no la pantalla
        style={{ '--proporcion': foto.ancho / foto.alto } as CSSProperties}
      >
        <div
          className="lienzo-escena"
          style={{
            transform: `translate(${vista.x}px, ${vista.y}px) scale(${vista.escala})`,
          }}
        >
          <img
            src={foto.url}
            alt="Foto de nube seleccionada"
            className="lienzo-foto"
            draggable={false}
          />
          <canvas
            ref={canvasRef}
            width={foto.ancho}
            height={foto.alto}
            className={`lienzo-canvas${deshabilitado ? ' deshabilitado' : ''}`}
            onPointerDown={deshabilitado ? undefined : manejarInicio}
            onPointerMove={deshabilitado ? undefined : manejarMovimiento}
            onPointerUp={
              deshabilitado ? undefined : (e) => finalizarTrazo(e, false)
            }
            onPointerCancel={
              deshabilitado ? undefined : (e) => finalizarTrazo(e, true)
            }
            aria-label="Lienzo para dibujar el contorno sobre la nube. Usa un dedo para dibujar y dos dedos para hacer zoom."
          />
        </div>
      </div>

      <div
        className="lienzo-barra-zoom"
        role="toolbar"
        aria-label="Controles de zoom"
      >
        <button
          type="button"
          className="btn-zoom"
          disabled={deshabilitado || vista.escala <= ESCALA_MIN}
          onClick={() => ajustarZoomCentro(-PASO_ZOOM_BOTON)}
          aria-label="Alejar"
        >
          <Icono nombre="menos" tamano={18} />
        </button>
        <button
          type="button"
          className="btn-zoom btn-zoom-reset"
          disabled={deshabilitado || vista.escala <= ESCALA_MIN}
          onClick={restablecerZoom}
          aria-label="Restablecer zoom al 100%"
        >
          {porcentajeZoom}%
        </button>
        <button
          type="button"
          className="btn-zoom"
          disabled={deshabilitado || vista.escala >= ESCALA_MAX}
          onClick={() => ajustarZoomCentro(PASO_ZOOM_BOTON)}
          aria-label="Acercar"
        >
          <Icono nombre="mas" tamano={18} />
        </button>
      </div>
    </div>
  )
}
