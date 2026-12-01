// Proveedor de IA `gemini` (Google AI Studio / Gemini Developer API REST).
// Usa Structured Outputs (`responseMimeType` + `responseSchema`) y thinking bajo.

import { construirMensajeUsuario, INSTRUCCIONES_SISTEMA } from './prompt.ts'

export const MODELO_GEMINI_POR_DEFECTO = 'gemini-3.5-flash-lite'

const ENDPOINT_GEMINI =
  'https://generativelanguage.googleapis.com/v1beta/models'
const TIMEOUT_MS = 25_000

const TIPOS_NUBE_SCHEMA = [
  'cirro',
  'cirrocumulo',
  'cirrostrato',
  'altocumulo',
  'altostrato',
  'nimbostrato',
  'estratocumulo',
  'estrato',
  'cumulo',
  'cumulonimbo',
  'sin_nubes',
  'indeterminado',
]

const CATEGORIAS_FORMA_SCHEMA = [
  'animal',
  'persona_cara',
  'objeto',
  'comida',
  'vehiculo',
  'criatura_fantastica',
  'lugar_paisaje',
  'letra_numero',
  'otro',
]

const RESPONSE_SCHEMA_ANALISIS = {
  type: 'OBJECT',
  properties: {
    es_cielo: { type: 'BOOLEAN' },
    motivo_rechazo: { type: 'STRING', nullable: true },
    nube: {
      type: 'OBJECT',
      nullable: true,
      properties: {
        tipo: { type: 'STRING', enum: TIPOS_NUBE_SCHEMA },
        confianza: { type: 'INTEGER' },
        rasgos_especiales: {
          type: 'ARRAY',
          items: { type: 'STRING' },
        },
        comentario: { type: 'STRING' },
      },
      required: ['tipo', 'confianza', 'rasgos_especiales', 'comentario'],
    },
    forma: {
      type: 'OBJECT',
      nullable: true,
      properties: {
        categoria: { type: 'STRING', enum: CATEGORIAS_FORMA_SCHEMA },
        nota: { type: 'INTEGER' },
        comentario: { type: 'STRING' },
      },
      required: ['categoria', 'nota', 'comentario'],
    },
  },
  required: ['es_cielo', 'motivo_rechazo', 'nube', 'forma'],
}

export class ErrorProveedorIA extends Error {
  readonly estadoHttp: number

  constructor(mensaje: string, estadoHttp = 502) {
    super(mensaje)
    this.name = 'ErrorProveedorIA'
    this.estadoHttp = estadoHttp
  }
}

function bytesABase64(bytes: Uint8Array): string {
  const TAMANO_BLOQUE = 0x8000
  let binario = ''
  for (let i = 0; i < bytes.length; i += TAMANO_BLOQUE) {
    const bloque = bytes.subarray(i, i + TAMANO_BLOQUE)
    binario += String.fromCharCode(...bloque)
  }
  return btoa(binario)
}

function normalizarRespuestaCruda(cruda: unknown): unknown {
  if (!cruda || typeof cruda !== 'object') return cruda
  const obj = { ...(cruda as Record<string, unknown>) }

  if (obj.es_cielo === false) {
    obj.nube = null
    obj.forma = null
    return obj
  }

  if (obj.es_cielo === true) {
    obj.motivo_rechazo = null
    if (obj.nube && typeof obj.nube === 'object') {
      const nube = { ...(obj.nube as Record<string, unknown>) }
      if (typeof nube.confianza === 'number') {
        nube.confianza = Math.min(100, Math.max(0, Math.round(nube.confianza)))
      }
      if (!Array.isArray(nube.rasgos_especiales)) {
        nube.rasgos_especiales = []
      }
      obj.nube = nube
    }
    if (obj.forma && typeof obj.forma === 'object') {
      const forma = { ...(obj.forma as Record<string, unknown>) }
      if (typeof forma.nota === 'number') {
        forma.nota = Math.min(10, Math.max(0, Math.round(forma.nota)))
      }
      obj.forma = forma
    }
  }

  return obj
}

export interface ParametrosGemini {
  apiKey: string
  modelo: string
  fotoLimpia: Blob
  fotoConTrazo: Blob
  textoForma: string
  ubicacionTexto: string | null
  momentoDia: string | null
}

function esperar(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export async function analizarConGemini(
  params: ParametrosGemini,
): Promise<unknown> {
  const [bytesLimpia, bytesConTrazo] = await Promise.all([
    params.fotoLimpia.arrayBuffer().then((b) => new Uint8Array(b)),
    params.fotoConTrazo.arrayBuffer().then((b) => new Uint8Array(b)),
  ])

  const imagenLimpiaBase64 = bytesABase64(bytesLimpia)
  const imagenConTrazoBase64 = bytesABase64(bytesConTrazo)
  const mimeLimpia = params.fotoLimpia.type || 'image/jpeg'
  const mimeConTrazo = params.fotoConTrazo.type || 'image/jpeg'

  const cuerpo = {
    systemInstruction: {
      parts: [{ text: INSTRUCCIONES_SISTEMA }],
    },
    contents: [
      {
        role: 'user',
        parts: [
          { text: 'Imagen 1 (foto limpia, sin trazo):' },
          {
            inlineData: {
              mimeType: mimeLimpia,
              data: imagenLimpiaBase64,
            },
          },
          { text: 'Imagen 2 (foto con trazo del usuario como referencia):' },
          {
            inlineData: {
              mimeType: mimeConTrazo,
              data: imagenConTrazoBase64,
            },
          },
          {
            text: construirMensajeUsuario({
              textoForma: params.textoForma,
              ubicacionTexto: params.ubicacionTexto,
              momentoDia: params.momentoDia,
            }),
          },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: RESPONSE_SCHEMA_ANALISIS,
      temperature: 0.4,
      maxOutputTokens: 1024,
      thinkingConfig: {
        thinkingLevel: 'LOW',
      },
    },
  }

  const url = `${ENDPOINT_GEMINI}/${encodeURIComponent(params.modelo)}:generateContent`
  const payload = JSON.stringify(cuerpo)

  let respuestaHttp: Response | null = null
  for (let intentoRed = 1; intentoRed <= 2; intentoRed++) {
    try {
      respuestaHttp = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': params.apiKey,
        },
        body: payload,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
    } catch (err) {
      const esTimeout =
        err instanceof DOMException && err.name === 'TimeoutError'
      if (intentoRed === 1 && !esTimeout) {
        await esperar(1000)
        continue
      }
      throw new ErrorProveedorIA(
        esTimeout
          ? 'El análisis está tardando demasiado. Inténtalo de nuevo en unos segundos.'
          : 'No se pudo conectar con el servicio de análisis. Inténtalo de nuevo.',
        504,
      )
    }

    // Reintentar una vez ante picos de demanda temporales (503)
    if (respuestaHttp.status === 503 && intentoRed === 1) {
      await esperar(1200)
      continue
    }
    break
  }

  if (!respuestaHttp) {
    throw new ErrorProveedorIA(
      'No se recibió respuesta del servicio de análisis.',
      502,
    )
  }

  if (!respuestaHttp.ok) {
    const detalle = await respuestaHttp.text().catch(() => '')
    console.error(
      `[gemini] HTTP ${respuestaHttp.status} (${params.modelo}): ${detalle.slice(0, 400)}`,
    )

    if (respuestaHttp.status === 429) {
      throw new ErrorProveedorIA(
        'El servicio de análisis está saturado ahora mismo. Espera unos segundos y vuelve a intentarlo.',
        429,
      )
    }
    if (respuestaHttp.status === 503) {
      throw new ErrorProveedorIA(
        'El modelo de IA tiene mucha demanda en este momento. Inténtalo de nuevo en un minuto.',
        503,
      )
    }
    if (respuestaHttp.status === 401 || respuestaHttp.status === 403) {
      throw new ErrorProveedorIA(
        'Error de configuración del servicio de IA en el servidor.',
        500,
      )
    }
    throw new ErrorProveedorIA(
      'El servicio de análisis devolvió un error inesperado. Inténtalo de nuevo.',
      502,
    )
  }

  const datos = (await respuestaHttp.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string; thought?: boolean }>
      }
      finishReason?: string
    }>
  }

  const partes = datos.candidates?.[0]?.content?.parts ?? []
  const textoJson =
    partes.find((p) => !p.thought && typeof p.text === 'string')?.text ??
    partes.find((p) => typeof p.text === 'string')?.text

  if (!textoJson) {
    console.error(
      `[gemini] Respuesta sin texto JSON (finishReason=${datos.candidates?.[0]?.finishReason ?? 'desconocido'})`,
    )
    return null
  }

  try {
    const parsed = JSON.parse(textoJson)
    return normalizarRespuestaCruda(parsed)
  } catch {
    console.error(
      `[gemini] JSON malformado devuelto por ${params.modelo}: ${textoJson.slice(0, 200)}`,
    )
    return null
  }
}
