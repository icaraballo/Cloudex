// Edge Function `analizar` (Deno / Supabase Edge Runtime)
// Regla de oro: la web nunca habla con la IA ni lleva claves; todo pasa por aquí.

import { createClient } from 'jsr:@supabase/supabase-js@2'
import { z } from 'npm:zod@3.24.2'
import {
  analizarConGemini,
  ErrorProveedorIA,
  MODELO_GEMINI_POR_DEFECTO,
} from './gemini.ts'

const CABECERAS_CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const TIPOS_NUBE = [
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
] as const

const CATEGORIAS_FORMA = [
  'animal',
  'persona_cara',
  'objeto',
  'comida',
  'vehiculo',
  'criatura_fantastica',
  'lugar_paisaje',
  'letra_numero',
  'otro',
] as const

const MOMENTOS_DIA = [
  'amanecer',
  'mañana',
  'mediodía',
  'tarde',
  'atardecer',
  'anochecer',
  'noche',
] as const

const esquemaDibujo = z.object({
  version: z.literal(1),
  trazos: z
    .array(
      z.object({
        color: z.string().min(1),
        grosor: z.number().positive(),
        cerrado: z.boolean().optional().default(true),
        puntos: z
          .array(z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]))
          .min(2),
      }),
    )
    .min(1),
})

const esquemaRespuestaValida = z.object({
  es_cielo: z.literal(true),
  motivo_rechazo: z.null().optional().default(null),
  nube: z.object({
    tipo: z.enum(TIPOS_NUBE),
    confianza: z.number().int().min(0).max(100),
    rasgos_especiales: z.array(z.string().trim().min(1)).default([]),
    comentario: z.string().trim().min(1),
  }),
  forma: z.object({
    categoria: z.enum(CATEGORIAS_FORMA),
    nota: z.number().int().min(0).max(10),
    comentario: z.string().trim().min(1),
  }),
})

const esquemaRespuestaRechazo = z.object({
  es_cielo: z.literal(false),
  motivo_rechazo: z.string().trim().min(1),
  nube: z.null().optional().default(null),
  forma: z.null().optional().default(null),
})

const esquemaRespuestaIA = z.discriminatedUnion('es_cielo', [
  esquemaRespuestaValida,
  esquemaRespuestaRechazo,
])

interface PlantillaMock {
  nube: z.infer<typeof esquemaRespuestaValida>['nube']
  notaBase: number
  comentarioForma: (texto: string) => string
}

const PLANTILLAS_MOCK: readonly PlantillaMock[] = [
  {
    nube: {
      tipo: 'cumulo',
      confianza: 86,
      rasgos_especiales: [],
      comentario:
        'Nubes de buen tiempo: algodonosas, con base plana y bordes bien definidos. Suelen formarse cuando el sol calienta el suelo y el aire sube.',
    },
    notaBase: 8,
    comentarioForma: (texto) =>
      `Tu trazo encaja sorprendentemente bien con «${texto}»: la silueta principal salta a la vista nada más mirarla.`,
  },
  {
    nube: {
      tipo: 'cirro',
      confianza: 79,
      rasgos_especiales: [],
      comentario:
        'Filamentos finos y altos hechos de cristales de hielo, a más de 6.000 metros. A menudo anuncian un cambio de tiempo en las próximas 24 horas.',
    },
    notaBase: 7,
    comentarioForma: (texto) =>
      `Con esos trazos ligeros se distingue «${texto}», aunque las fibras finas dejan un toque bastante abstracto.`,
  },
  {
    nube: {
      tipo: 'altocumulo',
      confianza: 52,
      rasgos_especiales: [],
      comentario:
        'Bancos de nubes a media altura con aspecto de copos o bolitas ordenadas. Pueden indicar cierta inestabilidad si crecen hacia la tarde.',
    },
    notaBase: 6,
    comentarioForma: (texto) =>
      `Hace falta un pelín de imaginación para ver «${texto}», pero tu contorno ayuda a encontrarle el parecido.`,
  },
  {
    nube: {
      tipo: 'cumulonimbo',
      confianza: 91,
      rasgos_especiales: ['mammatus'],
      comentario:
        'Una torre vertical imponente capaz de dejar chubascos y tormentas. Las bolsas colgantes (mammatus) aparecen a veces bajo su yunque.',
    },
    notaBase: 9,
    comentarioForma: (texto) =>
      `Clavadísimo: el volumen de la nube le da a «${texto}» un aire épico imposible de dejar de ver ahora.`,
  },
  {
    nube: {
      tipo: 'estratocumulo',
      confianza: 74,
      rasgos_especiales: [],
      comentario:
        'Capa baja de grumos grises y blancos con claros entre medias. Son las nubes más frecuentes del planeta y rara vez dejan lluvia fuerte.',
    },
    notaBase: 7,
    comentarioForma: (texto) =>
      `Se reconoce bien la parte central de «${texto}», aunque los bordes se mezclan un poco con las nubes vecinas.`,
  },
  {
    nube: {
      tipo: 'altocumulo',
      confianza: 83,
      rasgos_especiales: ['lenticular'],
      comentario:
        'Forma de lente o platillo que nace cuando el viento cruza una montaña y ondula el aire. Parece quieta aunque sople muy fuerte ahí arriba.',
    },
    notaBase: 8,
    comentarioForma: (texto) =>
      `Ese contorno tan limpio le sienta genial a «${texto}»: parece dibujado a medida por el viento.`,
  },
]

const PALABRAS_RECHAZO = [
  'no es cielo',
  'rechazo',
  'interior',
  'pared',
  'techo',
  'mesa',
  'oficina',
]

function normalizarTexto(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

function deducirCategoria(
  textoNormalizado: string,
): (typeof CATEGORIAS_FORMA)[number] {
  if (
    /(dragon|unicornio|fantasma|monstruo|duende|fenix|hada|sirena|alien|extraterrestre)/.test(
      textoNormalizado,
    )
  ) {
    return 'criatura_fantastica'
  }
  if (
    /(perro|gato|pajaro|aguila|ballena|delfin|caballo|elefante|leon|oso|conejo|pez|tortuga|dinosaurio|oveja|lobo|zorro|pato|serpiente)/.test(
      textoNormalizado,
    )
  ) {
    return 'animal'
  }
  if (
    /(cara|rostro|persona|hombre|mujer|nino|nina|mano|perfil|viejo|abuelo|bebe|cabeza)/.test(
      textoNormalizado,
    )
  ) {
    return 'persona_cara'
  }
  if (
    /(coche|avion|barco|tren|cohete|bici|moto|globo|submarino|ovnis?)/.test(
      textoNormalizado,
    )
  ) {
    return 'vehiculo'
  }
  if (
    /(pizza|helado|tarta|manzana|platano|hamburguesa|croissant|algodon|donut|pan|queso)/.test(
      textoNormalizado,
    )
  ) {
    return 'comida'
  }
  if (
    /(montana|isla|castillo|arbol|volcan|bosque|ciudad|casa|puente|ola)/.test(
      textoNormalizado,
    )
  ) {
    return 'lugar_paisaje'
  }
  if (/\b([a-z]|[0-9])\b|letra|numero/.test(textoNormalizado)) {
    return 'letra_numero'
  }
  if (
    /(sombrero|espada|llave|corazon|estrella|corona|paraguas|taza|libro|guitarra|lampara)/.test(
      textoNormalizado,
    )
  ) {
    return 'objeto'
  }
  return 'otro'
}

function hashSimple(texto: string, tamanoBytes: number): number {
  let hash = tamanoBytes % 997
  for (let i = 0; i < texto.length; i++) {
    hash = (hash * 31 + texto.charCodeAt(i)) >>> 0
  }
  return hash
}

function analizarConMock(textoForma: string, tamanoBytes: number): unknown {
  const normalizado = normalizarTexto(textoForma)

  if (PALABRAS_RECHAZO.some((palabra) => normalizado.includes(palabra))) {
    return {
      es_cielo: false,
      motivo_rechazo:
        'No se distingue cielo ni nubes reales en la imagen. Prueba con una foto mirando hacia arriba en exteriores.',
      nube: null,
      forma: null,
    }
  }

  let plantilla: PlantillaMock
  if (
    normalizado.includes('dudoso') ||
    normalizado.includes('poca confianza')
  ) {
    plantilla = PLANTILLAS_MOCK[2]
  } else if (normalizado.includes('mammatus')) {
    plantilla = PLANTILLAS_MOCK[3]
  } else if (
    normalizado.includes('lenticular') ||
    normalizado.includes('raro')
  ) {
    plantilla = PLANTILLAS_MOCK[5]
  } else {
    const indice = hashSimple(normalizado, tamanoBytes) % PLANTILLAS_MOCK.length
    plantilla = PLANTILLAS_MOCK[indice]
  }

  return {
    es_cielo: true,
    motivo_rechazo: null,
    nube: plantilla.nube,
    forma: {
      categoria: deducirCategoria(normalizado),
      nota: plantilla.notaBase,
      comentario: plantilla.comentarioForma(textoForma),
    },
  }
}

function responderJson(cuerpo: unknown, estado = 200): Response {
  return new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: {
      ...CABECERAS_CORS,
      'Content-Type': 'application/json; charset=utf-8',
    },
  })
}

const MAX_BYTES_IMAGEN = 5 * 1024 * 1024
const MAX_BYTES_MINIATURA = 300 * 1024

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CABECERAS_CORS })
  }

  if (req.method !== 'POST') {
    return responderJson({ error: 'Método no permitido.' }, 405)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')

  if (!supabaseUrl || !serviceRoleKey || !anonKey) {
    return responderJson(
      { error: 'Configuración del servidor incompleta.' },
      500,
    )
  }

  // 1. Verificar sesión del usuario
  const authHeader = req.headers.get('Authorization')
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return responderJson({ error: 'Debes iniciar sesión para analizar.' }, 401)
  }

  const supabaseUsuario = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  })
  const {
    data: { user: usuario },
    error: errorAuth,
  } = await supabaseUsuario.auth.getUser()

  if (errorAuth || !usuario) {
    return responderJson(
      { error: 'Tu sesión ha caducado. Vuelve a entrar.' },
      401,
    )
  }

  // 2. Leer y validar el formulario
  let formData: FormData
  try {
    formData = await req.formData()
  } catch {
    return responderJson({ error: 'Formato de petición no válido.' }, 400)
  }

  const fotoLimpia = formData.get('foto_limpia')
  const fotoConTrazo = formData.get('foto_con_trazo')
  const fotoMini = formData.get('foto_mini')
  const trazoCrudo = formData.get('trazo')
  const textoFormaCrudo = formData.get('texto_forma')
  const ubicacionCruda = formData.get('ubicacion_texto')
  const momentoCrudo = formData.get('momento_dia')

  if (!(fotoLimpia instanceof Blob) || !(fotoConTrazo instanceof Blob)) {
    return responderJson(
      { error: 'Falta la imagen limpia o la imagen con trazo.' },
      400,
    )
  }

  if (
    fotoLimpia.size === 0 ||
    fotoLimpia.size > MAX_BYTES_IMAGEN ||
    fotoConTrazo.size === 0 ||
    fotoConTrazo.size > MAX_BYTES_IMAGEN
  ) {
    return responderJson(
      { error: 'La imagen supera el tamaño máximo permitido (5 MB).' },
      400,
    )
  }

  const textoForma =
    typeof textoFormaCrudo === 'string' ? textoFormaCrudo.trim() : ''
  if (textoForma.length === 0 || textoForma.length > 120) {
    return responderJson(
      { error: 'Escribe qué ves en la nube (máximo 120 caracteres).' },
      400,
    )
  }

  let dibujoValidado: z.infer<typeof esquemaDibujo>
  try {
    const parsed =
      typeof trazoCrudo === 'string' ? JSON.parse(trazoCrudo) : null
    dibujoValidado = esquemaDibujo.parse(parsed)
  } catch {
    return responderJson(
      { error: 'Debes dibujar al menos un trazo válido sobre la nube.' },
      400,
    )
  }

  const ubicacionTexto =
    typeof ubicacionCruda === 'string' && ubicacionCruda.trim().length > 0
      ? ubicacionCruda.trim().slice(0, 80)
      : null

  const momentoDia =
    typeof momentoCrudo === 'string' &&
    (MOMENTOS_DIA as readonly string[]).includes(momentoCrudo)
      ? momentoCrudo
      : null

  // 3. Validar configuración del proveedor antes de consumir cupo
  const proveedorId = (Deno.env.get('IA_PROVEEDOR') ?? 'mock')
    .trim()
    .toLowerCase()

  if (proveedorId !== 'mock' && proveedorId !== 'gemini') {
    return responderJson(
      {
        error: `El proveedor «${proveedorId}» no está soportado actualmente.`,
      },
      501,
    )
  }

  const geminiApiKey = Deno.env.get('GEMINI_API_KEY')?.trim() ?? ''
  const geminiModelo =
    Deno.env.get('GEMINI_MODELO')?.trim() || MODELO_GEMINI_POR_DEFECTO

  if (proveedorId === 'gemini' && !geminiApiKey) {
    return responderJson(
      {
        error:
          'Falta configurar GEMINI_API_KEY en el servidor para usar Gemini.',
      },
      500,
    )
  }

  // 4. Comprobar y consumir límite diario en el servidor (antes de llamar a la IA)
  const limiteUsuario = Number(Deno.env.get('LIMITE_DIARIO') ?? '10') || 10
  const limiteGlobal =
    Number(Deno.env.get('LIMITE_GLOBAL_DIARIO') ?? '200') || 200

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey)
  const { data: cupo, error: errorCupo } = await supabaseAdmin
    .schema('cloudex')
    .rpc('consumir_cupo', {
      p_usuario: usuario.id,
      p_limite_usuario: limiteUsuario,
      p_limite_global: limiteGlobal,
    })

  if (errorCupo || !cupo) {
    return responderJson(
      { error: 'No se pudo comprobar tu límite diario. Inténtalo de nuevo.' },
      500,
    )
  }

  if (!cupo.permitido) {
    const mensajeLimite =
      cupo.motivo === 'limite_global'
        ? 'Cloudex ha alcanzado el tope diario de análisis. Vuelve mañana 🙂'
        : `Has llegado a tu límite de ${limiteUsuario} análisis hoy. ¡Mañana más nubes!`
    return responderJson(
      {
        error: mensajeLimite,
        restantes_hoy: 0,
      },
      429,
    )
  }

  const restantesHoy = Math.max(0, limiteUsuario - Number(cupo.usados_usuario))

  // 5. Llamar al proveedor de IA (mock o gemini) con validación zod + 1 reintento
  const modelo = proveedorId === 'mock' ? 'cloudex-mock-v1' : geminiModelo

  let respuestaValidada: z.infer<typeof esquemaRespuestaIA> | null = null
  for (let intento = 1; intento <= 2; intento++) {
    let cruda: unknown
    try {
      cruda =
        proveedorId === 'gemini'
          ? await analizarConGemini({
              apiKey: geminiApiKey,
              modelo,
              fotoLimpia,
              fotoConTrazo,
              textoForma,
              ubicacionTexto,
              momentoDia,
            })
          : analizarConMock(textoForma, fotoConTrazo.size)
    } catch (err) {
      if (err instanceof ErrorProveedorIA) {
        return responderJson(
          { error: err.message, restantes_hoy: restantesHoy },
          err.estadoHttp,
        )
      }
      throw err
    }

    const validacion = esquemaRespuestaIA.safeParse(cruda)
    if (validacion.success) {
      respuestaValidada = validacion.data
      break
    }
    console.warn(
      `[analizar] Intento ${intento} (${proveedorId}/${modelo}) no pasó zod:`,
      validacion.error.issues,
    )
  }

  if (!respuestaValidada) {
    return responderJson(
      {
        error:
          'No pudimos interpretar la respuesta del análisis. Inténtalo de nuevo.',
        restantes_hoy: restantesHoy,
      },
      502,
    )
  }

  const resultado = {
    proveedor: proveedorId,
    modelo,
    creadoEn: new Date().toISOString(),
    respuesta: respuestaValidada,
  }

  // 5. Si NO es cielo: no se guarda nada (el cupo ya se descontó arriba)
  if (!respuestaValidada.es_cielo) {
    return responderJson({
      resultado,
      foto_id: null,
      restantes_hoy: restantesHoy,
    })
  }

  // 6. Si es cielo: subir foto limpia a Storage y guardar foto + análisis en Postgres
  const fotoId = crypto.randomUUID()
  const rutaStorage = `${usuario.id}/${fotoId}.jpg`

  const bytesFoto = await fotoLimpia.arrayBuffer()
  const { error: errorSubida } = await supabaseAdmin.storage
    .from('fotos')
    .upload(rutaStorage, bytesFoto, {
      contentType: 'image/jpeg',
      upsert: false,
    })

  if (errorSubida) {
    return responderJson(
      { error: 'No se pudo guardar tu foto en el almacenamiento.' },
      500,
    )
  }

  // Miniatura para los listados: opcional; si falla, la foto grande sirve igual
  const rutaMini = rutaStorage.replace(/\.jpg$/, '_mini.jpg')
  let miniSubida = false
  if (
    fotoMini instanceof Blob &&
    fotoMini.size > 0 &&
    fotoMini.size <= MAX_BYTES_MINIATURA
  ) {
    const { error: errorMini } = await supabaseAdmin.storage
      .from('fotos')
      .upload(rutaMini, await fotoMini.arrayBuffer(), {
        contentType: 'image/jpeg',
        upsert: false,
      })
    miniSubida = !errorMini
  }
  const rutasASubir = miniSubida ? [rutaStorage, rutaMini] : [rutaStorage]

  const { error: errorFoto } = await supabaseAdmin
    .schema('cloudex')
    .from('fotos')
    .insert({
      id: fotoId,
      usuario_id: usuario.id,
      ruta_storage: rutaStorage,
      trazo: dibujoValidado,
      texto_forma: textoForma,
      ubicacion_texto: ubicacionTexto,
      momento_dia: momentoDia,
      visibilidad: 'privada',
    })

  if (errorFoto) {
    await supabaseAdmin.storage.from('fotos').remove(rutasASubir)
    return responderJson(
      { error: 'No se pudo guardar la foto en tu colección.' },
      500,
    )
  }

  const { nube, forma } = respuestaValidada
  const { error: errorAnalisis } = await supabaseAdmin
    .schema('cloudex')
    .from('analisis')
    .insert({
      foto_id: fotoId,
      proveedor: resultado.proveedor,
      modelo: resultado.modelo,
      tipo_nube: nube.tipo,
      confianza_nube: nube.confianza,
      rasgos_especiales: nube.rasgos_especiales,
      comentario_nube: nube.comentario,
      categoria_forma: forma.categoria,
      nota_forma: forma.nota,
      comentario_forma: forma.comentario,
      respuesta_cruda: respuestaValidada,
      es_vigente: true,
    })

  if (errorAnalisis) {
    await supabaseAdmin
      .schema('cloudex')
      .from('fotos')
      .delete()
      .eq('id', fotoId)
    await supabaseAdmin.storage.from('fotos').remove(rutasASubir)
    return responderJson(
      { error: 'No se pudo guardar el resultado del análisis.' },
      500,
    )
  }

  return responderJson({
    resultado,
    foto_id: fotoId,
    ruta_storage: rutaStorage,
    restantes_hoy: restantesHoy,
  })
})
