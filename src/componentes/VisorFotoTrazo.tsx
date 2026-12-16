import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { pintarTrazos, type Dibujo } from '../lib/trazo'

export interface ImagenVisor {
  url: string
  ancho?: number
  alto?: number
}

interface VisorFotoTrazoProps {
  foto: ImagenVisor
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
  const [dimensiones, setDimensiones] = useState<{
    ancho: number
    alto: number
  } | null>(
    foto.ancho && foto.alto ? { ancho: foto.ancho, alto: foto.alto } : null,
  )

  const ancho = foto.ancho ?? dimensiones?.ancho ?? 0
  const alto = foto.alto ?? dimensiones?.alto ?? 0

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || ancho === 0 || alto === 0) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.clearRect(0, 0, canvas.width, canvas.height)
    if (mostrarDibujo) {
      pintarTrazos(ctx, canvas.width, canvas.height, dibujo.trazos)
    }
  }, [dibujo, mostrarDibujo, ancho, alto])

  return (
    <div className="lienzo-marco">
      <div
        className="lienzo-contenedor"
        style={
          ancho > 0 && alto > 0
            ? ({ '--proporcion': ancho / alto } as CSSProperties)
            : undefined
        }
      >
        <img
          src={foto.url}
          alt={alt}
          className="lienzo-foto"
          draggable={false}
          onLoad={(e) => {
            if (!foto.ancho || !foto.alto) {
              const img = e.currentTarget
              if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                setDimensiones({
                  ancho: img.naturalWidth,
                  alto: img.naturalHeight,
                })
              }
            }
          }}
        />
        {ancho > 0 && alto > 0 && (
          <canvas
            ref={canvasRef}
            width={ancho}
            height={alto}
            className="visor-canvas"
            aria-hidden="true"
          />
        )}
      </div>
    </div>
  )
}
