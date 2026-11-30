export type PuntoNormalizado = [number, number]

export interface Trazo {
  color: string
  grosor: number
  cerrado: boolean
  puntos: PuntoNormalizado[]
}

export interface Dibujo {
  version: 1
  trazos: Trazo[]
}

export interface ColorTrazo {
  hex: string
  nombre: string
}

export const COLORES_TRAZO: readonly ColorTrazo[] = [
  { hex: '#FFD60A', nombre: 'Amarillo' },
  { hex: '#FFFFFF', nombre: 'Blanco' },
  { hex: '#111827', nombre: 'Negro' },
  { hex: '#EF4444', nombre: 'Rojo' },
  { hex: '#F97316', nombre: 'Naranja' },
  { hex: '#38BDF8', nombre: 'Azul cielo' },
  { hex: '#22C55E', nombre: 'Verde' },
  { hex: '#E879F9', nombre: 'Fucsia' },
] as const

export const COLOR_TRAZO_DEFECTO = COLORES_TRAZO[0].hex
export const GROSOR_TRAZO_DEFECTO = 0.008

export const MOMENTOS_DIA = [
  { valor: 'amanecer', etiqueta: 'Amanecer' },
  { valor: 'mañana', etiqueta: 'Mañana' },
  { valor: 'mediodía', etiqueta: 'Mediodía' },
  { valor: 'tarde', etiqueta: 'Tarde' },
  { valor: 'atardecer', etiqueta: 'Atardecer' },
  { valor: 'anochecer', etiqueta: 'Anochecer' },
  { valor: 'noche', etiqueta: 'Noche' },
] as const

export type MomentoDia = (typeof MOMENTOS_DIA)[number]['valor']

export function redondearCoordenada(valor: number): number {
  const acotado = Math.min(1, Math.max(0, valor))
  return Math.round(acotado * 10000) / 10000
}

export function crearDibujo(trazos: Trazo[]): Dibujo {
  return {
    version: 1,
    trazos,
  }
}

export interface OpcionesPintado {
  opacidad?: number
  mostrarCierrePrevio?: boolean
}

/**
 * Pinta una lista de trazos normalizados (0..1) sobre un contexto 2D.
 * Es la única función de pintado para editor, imagen compuesta para la IA y visores.
 */
export function pintarTrazos(
  ctx: CanvasRenderingContext2D,
  ancho: number,
  alto: number,
  trazos: readonly Trazo[],
  opciones: OpcionesPintado = {},
): void {
  const { opacidad = 0.95, mostrarCierrePrevio = false } = opciones
  const ladoReferencia = Math.max(ancho, alto)

  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  for (const trazo of trazos) {
    if (trazo.puntos.length < 2) continue

    const grosorPx = Math.max(2, trazo.grosor * ladoReferencia)

    // Sombra suave para mantener contraste sobre cielos muy claros u oscuros
    ctx.save()
    ctx.globalAlpha = opacidad
    ctx.strokeStyle = trazo.color
    ctx.lineWidth = grosorPx
    ctx.shadowColor =
      trazo.color === '#111827'
        ? 'rgba(255, 255, 255, 0.55)'
        : 'rgba(0, 0, 0, 0.45)'
    ctx.shadowBlur = Math.max(2, grosorPx * 0.4)

    ctx.beginPath()
    const [x0, y0] = trazo.puntos[0]
    ctx.moveTo(x0 * ancho, y0 * alto)

    for (let i = 1; i < trazo.puntos.length; i++) {
      const [x, y] = trazo.puntos[i]
      ctx.lineTo(x * ancho, y * alto)
    }

    if (trazo.cerrado && trazo.puntos.length >= 3) {
      ctx.closePath()
    }

    ctx.stroke()
    ctx.restore()

    // Guía discontinua mientras se dibuja si el cierre automático está activo
    if (mostrarCierrePrevio && !trazo.cerrado && trazo.puntos.length >= 3) {
      const [xInicio, yInicio] = trazo.puntos[0]
      const [xFin, yFin] = trazo.puntos[trazo.puntos.length - 1]
      ctx.save()
      ctx.globalAlpha = 0.5
      ctx.strokeStyle = trazo.color
      ctx.lineWidth = Math.max(1.5, grosorPx * 0.55)
      ctx.setLineDash([grosorPx * 1.4, grosorPx * 1.4])
      ctx.beginPath()
      ctx.moveTo(xFin * ancho, yFin * alto)
      ctx.lineTo(xInicio * ancho, yInicio * alto)
      ctx.stroke()
      ctx.restore()
    }
  }

  ctx.restore()
}
