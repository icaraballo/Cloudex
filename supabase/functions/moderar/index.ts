// Edge Function `moderar` (Deno / Supabase Edge Runtime)
// Registra un reporte de la comunidad y, al alcanzar 3 reportes de usuarios distintos,
// solicita una revisión automática a la IA (mock o Gemini) antes de pasar al buzón de admin.

import { createClient } from 'jsr:@supabase/supabase-js@2'
import { z } from 'npm:zod@3.24.2'

const CABECERAS_CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const UMBRAL_REPORTES_IA = 3
const MODELO_GEMINI_POR_DEFECTO = 'gemini-3.5-flash-lite'
const ENDPOINT_GEMINI =
  'https://generativelanguage.googleapis.com/v1beta/models'
const TIMEOUT_MS = 25_000

const esquemaEntrada = z.object({
  foto_id: z.string().uuid(),
  motivo: z.enum(['no_es_nube', 'contenido_inapropiado', 'texto_ofensivo']),
  detalle: z
    .string()
    .trim()
    .max(280)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
})

const esquemaVeredictoIA = z.object({
  veredicto: z.enum(['ok', 'sospechosa', 'infringe']),
  comentario: z.string().trim().min(1).max(400),
})

const RESPONSE_SCHEMA_MODERACION = {
  type: 'OBJECT',
  properties: {
    veredicto: {
      type: 'STRING',
      enum: ['ok', 'sospechosa', 'infringe'],
    },
    comentario: { type: 'STRING' },
  },
  required: ['veredicto', 'comentario'],
}

function respuestaJson(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: {
      ...CABECERAS_CORS,
      'Content-Type': 'application/json; charset=utf-8',
    },
  })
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

function moderarConMock(
  textoForma: string,
  motivos: string[],
): z.infer<typeof esquemaVeredictoIA> {
  const hayOfensivo = motivos.some(
    (m) => m === 'contenido_inapropiado' || m === 'texto_ofensivo',
  )
  if (hayOfensivo) {
    return {
      veredicto: 'sospechosa',
      comentario: `Revisión mock: los reportes señalan posible contenido o texto inadecuado («${textoForma}»). Enviada a revisión de administración.`,
    }
  }
  return {
    veredicto: 'infringe',
    comentario:
      'Revisión mock: múltiples usuarios indican que no corresponde a una foto válida de cielo/nube. Ocultada para revisión manual.',
  }
}

async function moderarConGemini(params: {
  apiKey: string
  modelo: string
  fotoBytes: Uint8Array
  mimeType: string
  textoForma: string
  motivos: string[]
}): Promise<z.infer<typeof esquemaVeredictoIA>> {
  const { apiKey, modelo, fotoBytes, mimeType, textoForma, motivos } = params

  const resumenMotivos = motivos
    .map((m) =>
      m === 'no_es_nube'
        ? 'No es una nube/cielo'
        : m === 'contenido_inapropiado'
          ? 'Contenido inapropiado'
          : 'Texto o dibujo ofensivo',
    )
    .join(', ')

  const instrucciones = [
    'Eres el moderador automático de Cloudex, una app familiar para fotografiar nubes y decir qué forma ves en ellas.',
    'Varios usuarios han reportado una publicación. Debes comprobar si el reporte es fundado o si parece un reporte injustificado (trolleo).',
    'Evalúa la imagen y el texto de la forma:',
    '- Responde "infringe" si claramente NO es una foto de cielo/nube, contiene contenido inapropiado/sexual/violento/datos personales, o el texto es claramente ofensivo, insultante o spam.',
    '- Responde "sospechosa" si tienes dudas razonables y conviene que un administrador humano la revise.',
    '- Responde "ok" si es claramente una foto normal de cielo/nube con un texto inocente y los reportes parecen infundados.',
    'Escribe "comentario" en castellano, breve (1-2 frases), directo y objetivo para el administrador.',
  ].join('\n')

  const controlador = new AbortController()
  const temporizador = setTimeout(() => controlador.abort(), TIMEOUT_MS)

  try {
    const url = `${ENDPOINT_GEMINI}/${encodeURIComponent(modelo)}:generateContent?key=${encodeURIComponent(apiKey)}`
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controlador.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: instrucciones }],
        },
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `Texto de la forma escrita por el autor: "${textoForma}"\nMotivos de los reportes recibidos: ${resumenMotivos}\nAnaliza la imagen y devuelve el veredicto en JSON.`,
              },
              {
                inlineData: {
                  mimeType,
                  data: bytesABase64(fotoBytes),
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_SCHEMA_MODERACION,
        },
      }),
    })

    if (!resp.ok) {
      throw new Error(`Gemini respondió con HTTP ${resp.status}`)
    }

    const cuerpo = await resp.json()
    const texto = cuerpo?.candidates?.[0]?.content?.parts?.[0]?.text
    if (typeof texto !== 'string') {
      throw new Error('Respuesta vacía de Gemini al moderar.')
    }

    const parseado = JSON.parse(texto)
    return esquemaVeredictoIA.parse(parseado)
  } finally {
    clearTimeout(temporizador)
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CABECERAS_CORS })
  }

  if (req.method !== 'POST') {
    return respuestaJson({ error: 'Método no permitido.' }, 405)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !serviceRoleKey) {
    return respuestaJson(
      { error: 'Configuración del servidor incompleta.' },
      500,
    )
  }

  const authHeader = req.headers.get('Authorization')
  const token = authHeader?.replace(/^Bearer\s+/i, '').trim()
  if (!token) {
    return respuestaJson({ error: 'Debes iniciar sesión para reportar.' }, 401)
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const {
    data: { user },
    error: errorAuth,
  } = await supabase.auth.getUser(token)

  if (errorAuth || !user) {
    return respuestaJson(
      { error: 'Tu sesión no es válida o ha caducado.' },
      401,
    )
  }

  const body = await req.json().catch(() => null)
  const validacion = esquemaEntrada.safeParse(body)
  if (!validacion.success) {
    return respuestaJson({ error: 'Datos de reporte no válidos.' }, 400)
  }
  const { foto_id: fotoId, motivo, detalle } = validacion.data

  // Comprobar estado de cuenta del reportador
  const { data: perfilReportador } = await supabase
    .schema('cloudex')
    .from('perfiles')
    .select('estado_cuenta')
    .eq('id', user.id)
    .maybeSingle()

  if (perfilReportador && perfilReportador.estado_cuenta !== 'activo') {
    return respuestaJson(
      { error: 'Tu cuenta no puede enviar reportes actualmente.' },
      403,
    )
  }

  // Comprobar que la foto es pública, activa y de otro usuario
  const { data: foto, error: errorFoto } = await supabase
    .schema('cloudex')
    .from('fotos')
    .select(
      'id, usuario_id, ruta_storage, texto_forma, visibilidad, estado_moderacion, revisada_ia_en',
    )
    .eq('id', fotoId)
    .maybeSingle()

  if (errorFoto || !foto) {
    return respuestaJson({ error: 'No encontramos esa foto.' }, 404)
  }
  if (foto.usuario_id === user.id) {
    return respuestaJson({ error: 'No puedes reportar tu propia foto.' }, 400)
  }
  if (foto.visibilidad !== 'publica' || foto.estado_moderacion !== 'activa') {
    return respuestaJson(
      { error: 'Esta foto ya no está visible en la Comunidad.' },
      400,
    )
  }

  // Insertar el reporte (unique por foto_id + usuario_id)
  const { error: errorInsert } = await supabase
    .schema('cloudex')
    .from('reportes')
    .insert({
      foto_id: fotoId,
      usuario_id: user.id,
      motivo,
      detalle,
    })

  if (errorInsert) {
    if (errorInsert.code === '23505') {
      return respuestaJson({ error: 'Ya habías reportado esta foto.' }, 409)
    }
    return respuestaJson({ error: 'No se pudo registrar el reporte.' }, 500)
  }

  // Contar reportes pendientes de usuarios distintos
  const { data: reportesPendientes } = await supabase
    .schema('cloudex')
    .from('reportes')
    .select('motivo')
    .eq('foto_id', fotoId)
    .eq('resuelto', false)

  const totalPendientes = reportesPendientes?.length ?? 1
  let revisadaPorIA = false
  let oculta = false

  if (totalPendientes >= UMBRAL_REPORTES_IA && !foto.revisada_ia_en) {
    const motivosLista = (reportesPendientes ?? []).map(
      (r) => r.motivo as string,
    )
    const proveedor = (Deno.env.get('PROVEEDOR_IA') ?? 'mock').toLowerCase()
    const apiKey = Deno.env.get('GEMINI_API_KEY') ?? ''
    const modelo = Deno.env.get('GEMINI_MODELO') ?? MODELO_GEMINI_POR_DEFECTO

    let veredictoIA: z.infer<typeof esquemaVeredictoIA>

    if (proveedor === 'gemini' && apiKey) {
      try {
        const { data: archivo, error: errorDescarga } = await supabase.storage
          .from('fotos')
          .download(foto.ruta_storage)

        if (errorDescarga || !archivo) {
          throw new Error('No se pudo descargar la foto para moderación.')
        }

        const bytes = new Uint8Array(await archivo.arrayBuffer())
        veredictoIA = await moderarConGemini({
          apiKey,
          modelo,
          fotoBytes: bytes,
          mimeType: archivo.type || 'image/jpeg',
          textoForma: foto.texto_forma,
          motivos: motivosLista,
        })
      } catch (err) {
        console.error('[moderar] Error al consultar Gemini:', err)
        // Ante fallo de IA con 3+ reportes, la pasamos a revisión humana por seguridad
        veredictoIA = {
          veredicto: 'sospechosa',
          comentario:
            'No se pudo completar la revisión automática con IA; derivada al buzón de administración.',
        }
      }
    } else {
      veredictoIA = moderarConMock(foto.texto_forma, motivosLista)
    }

    revisadaPorIA = true
    const debeOcultar =
      veredictoIA.veredicto === 'infringe' ||
      veredictoIA.veredicto === 'sospechosa'
    oculta = debeOcultar

    await supabase
      .schema('cloudex')
      .from('fotos')
      .update({
        estado_moderacion: debeOcultar ? 'en_revision' : 'activa',
        veredicto_ia_moderacion: veredictoIA.veredicto,
        comentario_ia_moderacion: veredictoIA.comentario,
        revisada_ia_en: new Date().toISOString(),
      })
      .eq('id', fotoId)
  }

  return respuestaJson({
    ok: true,
    reportes_pendientes: totalPendientes,
    revisada_por_ia: revisadaPorIA,
    oculta,
  })
})
