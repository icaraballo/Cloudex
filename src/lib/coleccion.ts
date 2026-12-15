import {
  esquemaRespuestaIA,
  type CategoriaForma,
  type ProveedorIAId,
  type ResultadoAnalisis,
  type TipoNube,
} from './analisis'
import { obtenerSupabase } from './supabase'
import { type Dibujo, type MomentoDia } from './trazo'

export interface EntradaEnvioAnalizar {
  fotoLimpia: Blob
  fotoConTrazo: Blob
  dibujo: Dibujo
  textoForma: string
  ubicacionTexto?: string
  momentoDia?: MomentoDia | ''
}

export interface RespuestaFuncionAnalizar {
  resultado: ResultadoAnalisis
  fotoId: string | null
  restantesHoy: number | null
}

const TIMEOUT_ANALISIS_MS = 45_000

function construirFormDataAnalisis(entrada: EntradaEnvioAnalizar): FormData {
  const formData = new FormData()
  formData.append('foto_limpia', entrada.fotoLimpia, 'foto_limpia.jpg')
  formData.append('foto_con_trazo', entrada.fotoConTrazo, 'foto_con_trazo.jpg')
  formData.append('trazo', JSON.stringify(entrada.dibujo))
  formData.append('texto_forma', entrada.textoForma)
  if (entrada.ubicacionTexto) {
    formData.append('ubicacion_texto', entrada.ubicacionTexto)
  }
  if (entrada.momentoDia) {
    formData.append('momento_dia', entrada.momentoDia)
  }
  return formData
}

async function enviarPeticionAnalizar(
  supabaseUrl: string,
  supabaseAnonKey: string,
  accessToken: string,
  entrada: EntradaEnvioAnalizar,
): Promise<Response> {
  const controlador = new AbortController()
  const temporizador = window.setTimeout(
    () => controlador.abort(),
    TIMEOUT_ANALISIS_MS,
  )

  try {
    return await fetch(`${supabaseUrl}/functions/v1/analizar`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        apikey: supabaseAnonKey,
      },
      body: construirFormDataAnalisis(entrada),
      signal: controlador.signal,
    })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error(
        'El análisis está tardando demasiado. Comprueba tu conexión e inténtalo de nuevo.',
      )
    }
    throw new Error(
      'No se pudo conectar con el servidor. Comprueba tu conexión a internet e inténtalo de nuevo.',
    )
  } finally {
    window.clearTimeout(temporizador)
  }
}

/**
 * Envía la foto limpia, la versión con trazo y el formulario a la Edge Function `analizar`.
 * La función valida la sesión, aplica el límite diario, llama al proveedor de IA
 * y guarda foto + análisis en Supabase si es cielo.
 */
export async function analizarEnServidor(
  entrada: EntradaEnvioAnalizar,
): Promise<RespuestaFuncionAnalizar> {
  const supabase = obtenerSupabase()
  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session?.access_token) {
    throw new Error('Debes iniciar sesión para analizar una nube.')
  }

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string
  const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string

  let respuestaHttp = await enviarPeticionAnalizar(
    supabaseUrl,
    supabaseAnonKey,
    session.access_token,
    entrada,
  )

  // Si el token acababa de caducar, intentamos renovarlo una vez automáticamente
  if (respuestaHttp.status === 401) {
    const {
      data: { session: sesionRenovada },
    } = await supabase.auth.refreshSession()
    if (sesionRenovada?.access_token) {
      respuestaHttp = await enviarPeticionAnalizar(
        supabaseUrl,
        supabaseAnonKey,
        sesionRenovada.access_token,
        entrada,
      )
    }
  }

  const cuerpo = (await respuestaHttp.json().catch(() => null)) as {
    error?: string
    resultado?: ResultadoAnalisis
    foto_id?: string | null
    restantes_hoy?: number
  } | null

  if (!respuestaHttp.ok || !cuerpo?.resultado) {
    if (respuestaHttp.status === 401) {
      throw new Error('Tu sesión ha caducado. Vuelve a iniciar sesión.')
    }
    throw new Error(
      cuerpo?.error ||
        'No pudimos completar el análisis en el servidor. Inténtalo de nuevo.',
    )
  }

  // Validación defensiva también en cliente con el mismo esquema zod
  const validacion = esquemaRespuestaIA.safeParse(cuerpo.resultado.respuesta)
  if (!validacion.success) {
    throw new Error('La respuesta del servidor no tiene el formato esperado.')
  }

  return {
    resultado: {
      ...cuerpo.resultado,
      respuesta: validacion.data,
    },
    fotoId: cuerpo.foto_id ?? null,
    restantesHoy:
      typeof cuerpo.restantes_hoy === 'number' ? cuerpo.restantes_hoy : null,
  }
}

export interface AnalisisGuardado {
  id: string
  proveedor: ProveedorIAId
  modelo: string
  tipoNube: TipoNube
  confianzaNube: number
  rasgosEspeciales: string[]
  comentarioNube: string
  categoriaForma: CategoriaForma
  notaForma: number
  comentarioForma: string
  creadoEn: string
}

export type VisibilidadFoto = 'privada' | 'publica'
export type EstadoModeracionFoto = 'activa' | 'en_revision' | 'retirada'

export interface FotoGuardada {
  id: string
  usuarioId: string
  rutaStorage: string
  urlFirmada: string | null
  trazo: Dibujo
  textoForma: string
  ubicacionTexto: string | null
  momentoDia: MomentoDia | null
  visibilidad: VisibilidadFoto
  estadoModeracion: EstadoModeracionFoto
  motivoRetirada: string | null
  creadaEn: string
  analisis: AnalisisGuardado | null
}

interface FilaFotoBD {
  id: string
  usuario_id: string
  ruta_storage: string
  trazo: Dibujo
  texto_forma: string
  ubicacion_texto: string | null
  momento_dia: MomentoDia | null
  visibilidad: VisibilidadFoto
  estado_moderacion: EstadoModeracionFoto | null
  motivo_retirada: string | null
  creada_en: string
  analisis: Array<{
    id: string
    proveedor: ProveedorIAId
    modelo: string
    tipo_nube: TipoNube
    confianza_nube: number
    rasgos_especiales: string[]
    comentario_nube: string
    categoria_forma: CategoriaForma
    nota_forma: number
    comentario_forma: string
    es_vigente: boolean
    creado_en: string
  }>
}

function mapearFoto(fila: FilaFotoBD, urlFirmada: string | null): FotoGuardada {
  const vigente =
    fila.analisis?.find((a) => a.es_vigente) ?? fila.analisis?.[0] ?? null

  return {
    id: fila.id,
    usuarioId: fila.usuario_id,
    rutaStorage: fila.ruta_storage,
    urlFirmada,
    trazo: fila.trazo,
    textoForma: fila.texto_forma,
    ubicacionTexto: fila.ubicacion_texto,
    momentoDia: fila.momento_dia,
    visibilidad: fila.visibilidad ?? 'privada',
    estadoModeracion: fila.estado_moderacion ?? 'activa',
    motivoRetirada: fila.motivo_retirada ?? null,
    creadaEn: fila.creada_en,
    analisis: vigente
      ? {
          id: vigente.id,
          proveedor: vigente.proveedor,
          modelo: vigente.modelo,
          tipoNube: vigente.tipo_nube,
          confianzaNube: vigente.confianza_nube,
          rasgosEspeciales: vigente.rasgos_especiales ?? [],
          comentarioNube: vigente.comentario_nube,
          categoriaForma: vigente.categoria_forma,
          notaForma: vigente.nota_forma,
          comentarioForma: vigente.comentario_forma,
          creadoEn: vigente.creado_en,
        }
      : null,
  }
}

const SEGUNDOS_URL_FIRMADA = 3600

export async function listarMiColeccion(opciones?: {
  conUrls?: boolean
}): Promise<FotoGuardada[]> {
  const conUrls = opciones?.conUrls ?? true
  const supabase = obtenerSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return []

  const { data, error } = await supabase
    .schema('cloudex')
    .from('fotos')
    .select(
      `
      id,
      usuario_id,
      ruta_storage,
      trazo,
      texto_forma,
      ubicacion_texto,
      momento_dia,
      visibilidad,
      estado_moderacion,
      motivo_retirada,
      creada_en,
      analisis (
        id,
        proveedor,
        modelo,
        tipo_nube,
        confianza_nube,
        rasgos_especiales,
        comentario_nube,
        categoria_forma,
        nota_forma,
        comentario_forma,
        es_vigente,
        creado_en
      )
    `,
    )
    .eq('usuario_id', user.id)
    .order('creada_en', { ascending: false })

  if (error) {
    throw new Error('No pudimos cargar tu colección de nubes.')
  }

  const filas = (data ?? []) as unknown as FilaFotoBD[]
  if (filas.length === 0) return []

  if (!conUrls) {
    return filas.map((fila) => mapearFoto(fila, null))
  }

  const rutas = filas.map((f) => f.ruta_storage)
  const { data: firmadas } = await supabase.storage
    .from('fotos')
    .createSignedUrls(rutas, SEGUNDOS_URL_FIRMADA)

  const mapaUrls = new Map<string, string>()
  for (const item of firmadas ?? []) {
    if (item.path && item.signedUrl) {
      mapaUrls.set(item.path, item.signedUrl)
    }
  }

  return filas.map((fila) =>
    mapearFoto(fila, mapaUrls.get(fila.ruta_storage) ?? null),
  )
}

export async function obtenerDetalleFoto(
  id: string,
): Promise<FotoGuardada | null> {
  const supabase = obtenerSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return null

  const { data, error } = await supabase
    .schema('cloudex')
    .from('fotos')
    .select(
      `
      id,
      usuario_id,
      ruta_storage,
      trazo,
      texto_forma,
      ubicacion_texto,
      momento_dia,
      visibilidad,
      estado_moderacion,
      motivo_retirada,
      creada_en,
      analisis (
        id,
        proveedor,
        modelo,
        tipo_nube,
        confianza_nube,
        rasgos_especiales,
        comentario_nube,
        categoria_forma,
        nota_forma,
        comentario_forma,
        es_vigente,
        creado_en
      )
    `,
    )
    .eq('id', id)
    .eq('usuario_id', user.id)
    .maybeSingle()

  if (error) {
    throw new Error('No pudimos cargar esta foto.')
  }
  if (!data) return null

  const fila = data as unknown as FilaFotoBD
  const { data: firmada } = await supabase.storage
    .from('fotos')
    .createSignedUrl(fila.ruta_storage, SEGUNDOS_URL_FIRMADA)

  return mapearFoto(fila, firmada?.signedUrl ?? null)
}

export async function eliminarFotoGuardada(
  id: string,
  rutaStorage: string,
): Promise<void> {
  const supabase = obtenerSupabase()

  const { error } = await supabase
    .schema('cloudex')
    .from('fotos')
    .delete()
    .eq('id', id)

  if (error) {
    throw new Error('No se pudo borrar la foto.')
  }

  // Limpiar también el archivo en Storage (si falla no bloquea el borrado lógico)
  await supabase.storage.from('fotos').remove([rutaStorage])
}

export async function cambiarVisibilidadFoto(
  fotoId: string,
  visibilidad: VisibilidadFoto,
): Promise<VisibilidadFoto> {
  const supabase = obtenerSupabase()
  const { data, error } = await supabase
    .schema('cloudex')
    .rpc('cambiar_visibilidad_foto', {
      p_foto_id: fotoId,
      p_visibilidad: visibilidad,
    })

  if (error) {
    throw new Error(
      error.message || 'No se pudo cambiar la visibilidad de la foto.',
    )
  }

  const res = data as { visibilidad?: VisibilidadFoto } | null
  return res?.visibilidad ?? visibilidad
}

export interface CupoHoy {
  usados: number
  limite: number
  restantes: number
}

export async function obtenerCupoHoy(
  limiteDefecto = 10,
): Promise<CupoHoy | null> {
  const supabase = obtenerSupabase()
  const { data, error } = await supabase
    .schema('cloudex')
    .rpc('obtener_cupo_hoy', { p_limite_usuario: limiteDefecto })

  if (error || !data) return null

  const cupo = data as Partial<CupoHoy>
  if (
    typeof cupo.usados !== 'number' ||
    typeof cupo.limite !== 'number' ||
    typeof cupo.restantes !== 'number'
  ) {
    return null
  }
  return {
    usados: cupo.usados,
    limite: cupo.limite,
    restantes: cupo.restantes,
  }
}
