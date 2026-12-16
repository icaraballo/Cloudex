import { type CategoriaForma, type TipoNube } from './analisis'
import { type EstadoCuenta } from './perfil'
import { obtenerSupabase } from './supabase'
import { type Dibujo, type MomentoDia } from './trazo'

export type OrdenFeed = 'recientes' | 'mejor_valoradas' | 'mas_votadas'

export type MotivoReporte =
  'no_es_nube' | 'contenido_inapropiado' | 'texto_ofensivo'

export const ESCALA_VOTO_FORMA: ReadonlyArray<{
  nota: number
  frase: string
}> = [
  { nota: 0, frase: 'No lo veo nada' },
  { nota: 1, frase: 'Uf, demasiada imaginación' },
  { nota: 2, frase: 'Me cuesta mucho verlo' },
  { nota: 3, frase: 'Algo se intuye' },
  { nota: 4, frase: 'Si entrecierro los ojos…' },
  { nota: 5, frase: 'Lo veo, pero justo' },
  { nota: 6, frase: 'Sí, tiene un aire' },
  { nota: 7, frase: 'Se reconoce bien' },
  { nota: 8, frase: '¡Qué bueno, se ve claro!' },
  { nota: 9, frase: 'Casi perfecto' },
  { nota: 10, frase: '¡Clavado!' },
]

export const MOTIVOS_REPORTE: ReadonlyArray<{
  valor: MotivoReporte
  etiqueta: string
}> = [
  { valor: 'no_es_nube', etiqueta: 'No es una nube / cielo' },
  { valor: 'contenido_inapropiado', etiqueta: 'Contenido inapropiado' },
  { valor: 'texto_ofensivo', etiqueta: 'Texto o dibujo ofensivo' },
]

export function fraseParaNota(nota: number): string {
  const entrada = ESCALA_VOTO_FORMA.find((e) => e.nota === nota)
  return entrada ? entrada.frase : ''
}

export interface FotoComunidad {
  id: string
  usuarioId: string
  autorApodo: string
  rutaStorage: string
  urlFirmada: string | null
  trazo: Dibujo
  textoForma: string
  ubicacionTexto: string | null
  momentoDia: MomentoDia | null
  creadaEn: string
  tipoNube: TipoNube
  confianzaNube: number
  rasgosEspeciales: string[]
  comentarioNube: string
  categoriaForma: CategoriaForma
  notaIA: number
  comentarioForma: string
  totalVotos: number
  mediaComunidad: number | null
  notaMixta: number
  miVoto: number | null
  yaReportada: boolean
}

interface FilaFeedBD {
  id: string
  usuario_id: string
  autor_apodo: string
  ruta_storage: string
  trazo: Dibujo
  texto_forma: string
  ubicacion_texto: string | null
  momento_dia: MomentoDia | null
  creada_en: string
  tipo_nube: TipoNube
  confianza_nube: number
  rasgos_especiales: string[] | null
  comentario_nube: string
  categoria_forma: CategoriaForma
  nota_ia: number
  comentario_forma: string
  total_votos: number
  media_comunidad: number | string | null
  nota_mixta: number | string
  mi_voto: number | null
  ya_reportada: boolean
}

const SEGUNDOS_URL_FIRMADA = 3600

function mapearFotoComunidad(
  fila: FilaFeedBD,
  urlFirmada: string | null,
): FotoComunidad {
  return {
    id: fila.id,
    usuarioId: fila.usuario_id,
    autorApodo: fila.autor_apodo,
    rutaStorage: fila.ruta_storage,
    urlFirmada,
    trazo: fila.trazo,
    textoForma: fila.texto_forma,
    ubicacionTexto: fila.ubicacion_texto,
    momentoDia: fila.momento_dia,
    creadaEn: fila.creada_en,
    tipoNube: fila.tipo_nube,
    confianzaNube: Number(fila.confianza_nube),
    rasgosEspeciales: fila.rasgos_especiales ?? [],
    comentarioNube: fila.comentario_nube,
    categoriaForma: fila.categoria_forma,
    notaIA: Number(fila.nota_ia),
    comentarioForma: fila.comentario_forma,
    totalVotos: Number(fila.total_votos ?? 0),
    mediaComunidad:
      fila.media_comunidad !== null ? Number(fila.media_comunidad) : null,
    notaMixta: Number(fila.nota_mixta),
    miVoto: fila.mi_voto !== null ? Number(fila.mi_voto) : null,
    yaReportada: Boolean(fila.ya_reportada),
  }
}

export async function listarFeedComunidad(opciones?: {
  orden?: OrdenFeed
  tipoNube?: TipoNube | ''
  limite?: number
  offset?: number
}): Promise<FotoComunidad[]> {
  const supabase = obtenerSupabase()
  const { data, error } = await supabase
    .schema('cloudex')
    .rpc('listar_feed_comunidad', {
      p_orden: opciones?.orden ?? 'recientes',
      p_tipo_nube: opciones?.tipoNube || null,
      p_limite: opciones?.limite ?? 30,
      p_offset: opciones?.offset ?? 0,
    })

  if (error) {
    throw new Error('No pudimos cargar el feed de la Comunidad.')
  }

  const filas = (data ?? []) as unknown as FilaFeedBD[]
  if (filas.length === 0) return []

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
    mapearFotoComunidad(fila, mapaUrls.get(fila.ruta_storage) ?? null),
  )
}

export async function obtenerFotoComunidad(
  id: string,
): Promise<FotoComunidad | null> {
  const supabase = obtenerSupabase()
  const { data, error } = await supabase
    .schema('cloudex')
    .rpc('obtener_foto_comunidad', { p_foto_id: id })

  if (error) {
    throw new Error('No pudimos cargar esta publicación.')
  }

  const filas = (data ?? []) as unknown as FilaFeedBD[]
  const fila = filas[0]
  if (!fila) return null

  const { data: firmada } = await supabase.storage
    .from('fotos')
    .createSignedUrl(fila.ruta_storage, SEGUNDOS_URL_FIRMADA)

  return mapearFotoComunidad(fila, firmada?.signedUrl ?? null)
}

export interface ResultadoVoto {
  totalVotos: number
  mediaComunidad: number | null
  notaMixta: number
  miVoto: number
}

export async function votarFotoComunidad(
  fotoId: string,
  nota: number,
): Promise<ResultadoVoto> {
  const supabase = obtenerSupabase()
  const { data, error } = await supabase.schema('cloudex').rpc('votar_foto', {
    p_foto_id: fotoId,
    p_nota: nota,
  })

  if (error) {
    throw new Error(error.message || 'No se pudo registrar tu voto.')
  }

  const res = data as {
    total_votos: number
    media_comunidad: number | null
    nota_mixta: number
    mi_voto: number
  }

  return {
    totalVotos: Number(res.total_votos),
    mediaComunidad:
      res.media_comunidad !== null ? Number(res.media_comunidad) : null,
    notaMixta: Number(res.nota_mixta),
    miVoto: Number(res.mi_voto),
  }
}

export interface ResultadoReporte {
  reportesPendientes: number
  revisadaPorIA: boolean
  oculta: boolean
}

export async function reportarFotoComunidad(params: {
  fotoId: string
  motivo: MotivoReporte
  detalle?: string
}): Promise<ResultadoReporte> {
  const supabase = obtenerSupabase()
  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session?.access_token) {
    throw new Error('Debes iniciar sesión para reportar una publicación.')
  }

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string
  const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string

  const resp = await fetch(`${supabaseUrl}/functions/v1/moderar`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      apikey: supabaseAnonKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      foto_id: params.fotoId,
      motivo: params.motivo,
      detalle: params.detalle?.trim() || null,
    }),
  })

  const cuerpo = (await resp.json().catch(() => null)) as {
    ok?: boolean
    error?: string
    reportes_pendientes?: number
    revisada_por_ia?: boolean
    oculta?: boolean
  } | null

  if (!resp.ok || !cuerpo?.ok) {
    throw new Error(cuerpo?.error || 'No se pudo enviar el reporte.')
  }

  return {
    reportesPendientes: Number(cuerpo.reportes_pendientes ?? 1),
    revisadaPorIA: Boolean(cuerpo.revisada_por_ia),
    oculta: Boolean(cuerpo.oculta),
  }
}

export interface AvisoInterno {
  id: string
  fotoId: string | null
  mensaje: string
  creadoEn: string
}

export async function listarMisAvisosPendientes(): Promise<AvisoInterno[]> {
  const supabase = obtenerSupabase()
  const { data, error } = await supabase
    .schema('cloudex')
    .from('avisos')
    .select('id, foto_id, mensaje, creado_en')
    .is('leido_en', null)
    .order('creado_en', { ascending: false })

  if (error || !data) return []

  return (
    data as Array<{
      id: string
      foto_id: string | null
      mensaje: string
      creado_en: string
    }>
  ).map((a) => ({
    id: a.id,
    fotoId: a.foto_id,
    mensaje: a.mensaje,
    creadoEn: a.creado_en,
  }))
}

export async function marcarAvisoLeido(avisoId: string): Promise<void> {
  const supabase = obtenerSupabase()
  const { error } = await supabase
    .schema('cloudex')
    .rpc('marcar_aviso_leido', { p_aviso_id: avisoId })

  if (error) {
    throw new Error('No se pudo marcar el aviso como leído.')
  }
}

export interface ReporteAdminItem {
  id: string
  motivo: MotivoReporte
  detalle: string | null
  creado_en: string
  reportador_apodo: string
}

export interface CasoAdmin {
  fotoId: string
  rutaStorage: string
  urlFirmada: string | null
  trazo: Dibujo
  textoForma: string
  visibilidad: 'privada' | 'publica'
  estadoModeracion: 'activa' | 'en_revision' | 'retirada'
  motivoRetirada: string | null
  veredictoIAModeracion: 'ok' | 'sospechosa' | 'infringe' | null
  comentarioIAModeracion: string | null
  revisadaIAEn: string | null
  creadaEn: string
  autorId: string
  autorApodo: string
  autorEstadoCuenta: EstadoCuenta
  autorMotivoSancion: string | null
  autorEsAdmin: boolean
  autorFotosRetiradas: number
  autorAvisosTotales: number
  reportesPendientes: number
  reportes: ReporteAdminItem[]
}

interface FilaCasoAdminBD {
  foto_id: string
  ruta_storage: string
  trazo: Dibujo
  texto_forma: string
  visibilidad: 'privada' | 'publica'
  estado_moderacion: 'activa' | 'en_revision' | 'retirada'
  motivo_retirada: string | null
  veredicto_ia_moderacion: 'ok' | 'sospechosa' | 'infringe' | null
  comentario_ia_moderacion: string | null
  revisada_ia_en: string | null
  creada_en: string
  autor_id: string
  autor_apodo: string
  autor_estado_cuenta: EstadoCuenta
  autor_motivo_sancion: string | null
  autor_es_admin: boolean
  autor_fotos_retiradas: number
  autor_avisos_totales: number
  reportes_pendientes: number
  reportes: ReporteAdminItem[] | null
}

export async function listarCasosAdmin(): Promise<CasoAdmin[]> {
  const supabase = obtenerSupabase()
  const { data, error } = await supabase
    .schema('cloudex')
    .rpc('admin_listar_casos')

  if (error) {
    throw new Error(
      error.message || 'No se pudo cargar el buzón de moderación.',
    )
  }

  const filas = (data ?? []) as unknown as FilaCasoAdminBD[]
  if (filas.length === 0) return []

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

  return filas.map((f) => ({
    fotoId: f.foto_id,
    rutaStorage: f.ruta_storage,
    urlFirmada: mapaUrls.get(f.ruta_storage) ?? null,
    trazo: f.trazo,
    textoForma: f.texto_forma,
    visibilidad: f.visibilidad,
    estadoModeracion: f.estado_moderacion,
    motivoRetirada: f.motivo_retirada,
    veredictoIAModeracion: f.veredicto_ia_moderacion,
    comentarioIAModeracion: f.comentario_ia_moderacion,
    revisadaIAEn: f.revisada_ia_en,
    creadaEn: f.creada_en,
    autorId: f.autor_id,
    autorApodo: f.autor_apodo,
    autorEstadoCuenta: f.autor_estado_cuenta,
    autorMotivoSancion: f.autor_motivo_sancion,
    autorEsAdmin: Boolean(f.autor_es_admin),
    autorFotosRetiradas: Number(f.autor_fotos_retiradas ?? 0),
    autorAvisosTotales: Number(f.autor_avisos_totales ?? 0),
    reportesPendientes: Number(f.reportes_pendientes ?? 0),
    reportes: f.reportes ?? [],
  }))
}

export async function resolverCasoAdmin(params: {
  fotoId: string
  accionFoto: 'aprobar' | 'retirar' | 'sin_cambio'
  motivoFoto?: string
  mensajeAviso?: string
  accionUsuario?: EstadoCuenta | null
  motivoSancion?: string
}): Promise<void> {
  const supabase = obtenerSupabase()
  const { error } = await supabase
    .schema('cloudex')
    .rpc('admin_resolver_caso', {
      p_foto_id: params.fotoId,
      p_accion_foto: params.accionFoto,
      p_motivo_foto: params.motivoFoto?.trim() || null,
      p_mensaje_aviso: params.mensajeAviso?.trim() || null,
      p_accion_usuario: params.accionUsuario ?? null,
      p_motivo_sancion: params.motivoSancion?.trim() || null,
    })

  if (error) {
    throw new Error(error.message || 'No se pudo aplicar la resolución.')
  }
}
