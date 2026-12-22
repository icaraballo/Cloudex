import { type Dibujo, pintarTrazos } from './trazo'

export const LADO_MAXIMO_PX = 1280
export const CALIDAD_JPEG_LIMPIA = 0.8
export const CALIDAD_JPEG_CON_TRAZO = 0.82
export const LADO_MINIATURA_PX = 480
export const CALIDAD_JPEG_MINIATURA = 0.72

export interface FotoProcesada {
  blob: Blob
  url: string
  ancho: number
  alto: number
  bytes: number
}

function calcularDimensiones(anchoOriginal: number, altoOriginal: number) {
  const ladoMayor = Math.max(anchoOriginal, altoOriginal)
  if (ladoMayor <= LADO_MAXIMO_PX) {
    return { ancho: anchoOriginal, alto: altoOriginal }
  }
  const escala = LADO_MAXIMO_PX / ladoMayor
  return {
    ancho: Math.max(1, Math.round(anchoOriginal * escala)),
    alto: Math.max(1, Math.round(altoOriginal * escala)),
  }
}

function canvasABlob(
  canvas: HTMLCanvasElement,
  calidad: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob)
        } else {
          reject(new Error('No se pudo generar la imagen JPEG.'))
        }
      },
      'image/jpeg',
      calidad,
    )
  })
}

function cargarImagenFallback(archivo: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(archivo)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('No se pudo leer la imagen seleccionada.'))
    }
    img.src = url
  })
}

/**
 * Re-codifica la foto en un canvas (máx. 1280 px, JPEG 0,8).
 * Esto elimina cualquier metadato EXIF, incluida la ubicación GPS.
 */
export async function recodificarFotoSinExif(
  archivo: File,
): Promise<FotoProcesada> {
  if (!archivo.type.startsWith('image/')) {
    throw new Error('El archivo seleccionado no es una imagen.')
  }

  let fuente: ImageBitmap | HTMLImageElement
  let anchoOriginal: number
  let altoOriginal: number

  if ('createImageBitmap' in window) {
    const bitmap = await createImageBitmap(archivo)
    fuente = bitmap
    anchoOriginal = bitmap.width
    altoOriginal = bitmap.height
  } else {
    const img = await cargarImagenFallback(archivo)
    fuente = img
    anchoOriginal = img.naturalWidth
    altoOriginal = img.naturalHeight
  }

  try {
    const { ancho, alto } = calcularDimensiones(anchoOriginal, altoOriginal)
    const canvas = document.createElement('canvas')
    canvas.width = ancho
    canvas.height = alto

    const ctx = canvas.getContext('2d')
    if (!ctx) {
      throw new Error('Tu navegador no soporta el lienzo de imagen.')
    }

    ctx.drawImage(fuente, 0, 0, ancho, alto)
    const blob = await canvasABlob(canvas, CALIDAD_JPEG_LIMPIA)
    const url = URL.createObjectURL(blob)

    return {
      blob,
      url,
      ancho,
      alto,
      bytes: blob.size,
    }
  } finally {
    if ('close' in fuente) {
      fuente.close()
    }
  }
}

/**
 * Genera la versión temporal de la foto con el trazo semitransparente superpuesto.
 * Esta versión solo se envía a la IA y nunca se guarda en Storage.
 */
export async function generarFotoConTrazo(
  foto: FotoProcesada,
  dibujo: Dibujo,
): Promise<FotoProcesada> {
  const img = await cargarImagenFallback(foto.blob)
  const canvas = document.createElement('canvas')
  canvas.width = foto.ancho
  canvas.height = foto.alto

  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Tu navegador no soporta el lienzo de imagen.')
  }

  ctx.drawImage(img, 0, 0, foto.ancho, foto.alto)
  pintarTrazos(ctx, foto.ancho, foto.alto, dibujo.trazos, { opacidad: 0.72 })

  const blob = await canvasABlob(canvas, CALIDAD_JPEG_CON_TRAZO)
  const url = URL.createObjectURL(blob)

  return {
    blob,
    url,
    ancho: foto.ancho,
    alto: foto.alto,
    bytes: blob.size,
  }
}

/**
 * Miniatura para los listados (lado mayor 480 px, JPEG 0,72, unos 25 KB).
 * Parte de la foto ya limpia, así que tampoco lleva EXIF ni GPS.
 */
export async function generarMiniatura(foto: FotoProcesada): Promise<Blob> {
  const img = await cargarImagenFallback(foto.blob)
  const escala = Math.min(
    1,
    LADO_MINIATURA_PX / Math.max(foto.ancho, foto.alto),
  )
  const ancho = Math.max(1, Math.round(foto.ancho * escala))
  const alto = Math.max(1, Math.round(foto.alto * escala))

  const canvas = document.createElement('canvas')
  canvas.width = ancho
  canvas.height = alto
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Tu navegador no soporta el lienzo de imagen.')
  }
  ctx.drawImage(img, 0, 0, ancho, alto)
  return canvasABlob(canvas, CALIDAD_JPEG_MINIATURA)
}

export function formatearTamanoKb(bytes: number): string {
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}
