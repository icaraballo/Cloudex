import { useEffect, useRef, type PointerEvent } from 'react'
import { type FotoProcesada } from '../lib/imagen'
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
  onAgregarTrazo: (trazo: Trazo) => void
}

const DISTANCIA_MINIMA_NORMALIZADA = 0.004

export default function LienzoDibujo({
  foto,
  trazos,
  colorActual,
  cerrarTrazo,
  onAgregarTrazo,
}: LienzoDibujoProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const punteroActivoRef = useRef<number | null>(null)
  const puntosEnCursoRef = useRef<PuntoNormalizado[]>([])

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

  function manejarInicio(e: PointerEvent<HTMLCanvasElement>) {
    if (punteroActivoRef.current !== null) return
    const punto = obtenerPuntoNormalizado(e)
    if (!punto) return

    e.currentTarget.setPointerCapture(e.pointerId)
    punteroActivoRef.current = e.pointerId
    puntosEnCursoRef.current = [punto]
  }

  function manejarMovimiento(e: PointerEvent<HTMLCanvasElement>) {
    if (punteroActivoRef.current !== e.pointerId) return
    const punto = obtenerPuntoNormalizado(e)
    if (!punto) return

    const puntos = puntosEnCursoRef.current
    const ultimo = puntos[puntos.length - 1]
    if (ultimo) {
      const dx = punto[0] - ultimo[0]
      const dy = punto[1] - ultimo[1]
      if (Math.hypot(dx, dy) < DISTANCIA_MINIMA_NORMALIZADA) return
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
    if (punteroActivoRef.current !== e.pointerId) return
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }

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

  return (
    <div className="lienzo-marco">
      <div
        className="lienzo-contenedor"
        style={{ aspectRatio: `${foto.ancho} / ${foto.alto}` }}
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
          className="lienzo-canvas"
          onPointerDown={manejarInicio}
          onPointerMove={manejarMovimiento}
          onPointerUp={(e) => finalizarTrazo(e, false)}
          onPointerCancel={(e) => finalizarTrazo(e, true)}
          aria-label="Lienzo para dibujar el contorno sobre la nube"
        />
      </div>
    </div>
  )
}
