import { useEffect, useRef } from 'react'
import { type FotoProcesada } from '../lib/imagen'
import { pintarTrazos, type Dibujo } from '../lib/trazo'

interface VisorFotoTrazoProps {
  foto: FotoProcesada
  dibujo: Dibujo
  mostrarDibujo: boolean
  alt: string
}

/**
 * Muestra la foto limpia y, solo cuando `mostrarDibujo` está activo,
 * superpone el dibujo vectorial con la misma función `pintarTrazos` del editor.
 */
export default function VisorFotoTrazo({
  foto,
  dibujo,
  mostrarDibujo,
  alt,
}: VisorFotoTrazoProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.clearRect(0, 0, canvas.width, canvas.height)
    if (mostrarDibujo) {
      pintarTrazos(ctx, canvas.width, canvas.height, dibujo.trazos)
    }
  }, [dibujo, mostrarDibujo, foto.ancho, foto.alto])

  return (
    <div className="lienzo-marco">
      <div
        className="lienzo-contenedor"
        style={{ aspectRatio: `${foto.ancho} / ${foto.alto}` }}
      >
        <img
          src={foto.url}
          alt={alt}
          className="lienzo-foto"
          draggable={false}
        />
        <canvas
          ref={canvasRef}
          width={foto.ancho}
          height={foto.alto}
          className="visor-canvas"
          aria-hidden="true"
        />
      </div>
    </div>
  )
}
