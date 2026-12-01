import { z } from 'zod'

export const PROVEEDORES_IA = ['mock', 'gemini', 'ollama', 'anthropic'] as const
export type ProveedorIAId = (typeof PROVEEDORES_IA)[number]

export const TIPOS_NUBE = [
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

export type TipoNube = (typeof TIPOS_NUBE)[number]

export const ETIQUETAS_TIPO_NUBE: Record<
  TipoNube,
  { nombre: string; conArticulo: string }
> = {
  cirro: { nombre: 'Cirro', conArticulo: 'un cirro' },
  cirrocumulo: { nombre: 'Cirrocúmulo', conArticulo: 'un cirrocúmulo' },
  cirrostrato: { nombre: 'Cirrostrato', conArticulo: 'un cirrostrato' },
  altocumulo: { nombre: 'Altocúmulo', conArticulo: 'un altocúmulo' },
  altostrato: { nombre: 'Altostrato', conArticulo: 'un altostrato' },
  nimbostrato: { nombre: 'Nimboestrato', conArticulo: 'un nimboestrato' },
  estratocumulo: { nombre: 'Estratocúmulo', conArticulo: 'un estratocúmulo' },
  estrato: { nombre: 'Estrato', conArticulo: 'un estrato' },
  cumulo: { nombre: 'Cúmulo', conArticulo: 'un cúmulo' },
  cumulonimbo: { nombre: 'Cumulonimbo', conArticulo: 'un cumulonimbo' },
  sin_nubes: { nombre: 'Cielo despejado', conArticulo: 'cielo despejado' },
  indeterminado: {
    nombre: 'Tipo indeterminado',
    conArticulo: 'un tipo indeterminado',
  },
}

export const CATEGORIAS_FORMA = [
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

export type CategoriaForma = (typeof CATEGORIAS_FORMA)[number]

export const ETIQUETAS_CATEGORIA_FORMA: Record<CategoriaForma, string> = {
  animal: 'Animal',
  persona_cara: 'Persona o cara',
  objeto: 'Objeto',
  comida: 'Comida',
  vehiculo: 'Vehículo',
  criatura_fantastica: 'Criatura fantástica',
  lugar_paisaje: 'Lugar o paisaje',
  letra_numero: 'Letra o número',
  otro: 'Otro',
}

const ETIQUETAS_RASGOS_ESPECIALES: Record<string, string> = {
  mammatus: 'Mammatus',
  lenticular: 'Lenticular',
  arcus: 'Arcus',
  iridiscencia: 'Iridiscencia',
  virga: 'Virga',
  undulatus: 'Undulatus',
  kelvin_helmholtz: 'Kelvin-Helmholtz',
  pileus: 'Pileus',
}

export function formatearRasgoEspecial(rasgo: string): string {
  const clave = rasgo.trim().toLowerCase()
  if (clave in ETIQUETAS_RASGOS_ESPECIALES) {
    return ETIQUETAS_RASGOS_ESPECIALES[clave]
  }
  const legible = rasgo.trim().replaceAll('_', ' ')
  return legible.length > 0
    ? legible[0].toUpperCase() + legible.slice(1)
    : rasgo
}

export const UMBRAL_CONFIANZA_PROBABLE = 60

/**
 * Regla de interfaz (CX-Brief-v0.1 §6):
 * Por debajo de 60 % se añade "Probablemente…" porque la confianza
 * del modelo es una estimación, no una probabilidad real.
 */
export function formatearTituloNube(tipo: TipoNube, confianza: number): string {
  const info = ETIQUETAS_TIPO_NUBE[tipo]
  if (
    confianza < UMBRAL_CONFIANZA_PROBABLE &&
    tipo !== 'sin_nubes' &&
    tipo !== 'indeterminado'
  ) {
    return `Probablemente ${info.conArticulo}`
  }
  return info.nombre
}

const esquemaNube = z.object({
  tipo: z.enum(TIPOS_NUBE),
  confianza: z.number().int().min(0).max(100),
  rasgos_especiales: z.array(z.string().trim().min(1)).default([]),
  comentario: z.string().trim().min(1),
})

const esquemaForma = z.object({
  categoria: z.enum(CATEGORIAS_FORMA),
  nota: z.number().int().min(0).max(10),
  comentario: z.string().trim().min(1),
})

const esquemaRespuestaValida = z.object({
  es_cielo: z.literal(true),
  motivo_rechazo: z.null().optional().default(null),
  nube: esquemaNube,
  forma: esquemaForma,
})

const esquemaRespuestaRechazo = z.object({
  es_cielo: z.literal(false),
  motivo_rechazo: z.string().trim().min(1),
  nube: z.null().optional().default(null),
  forma: z.null().optional().default(null),
})

export const esquemaRespuestaIA = z.discriminatedUnion('es_cielo', [
  esquemaRespuestaValida,
  esquemaRespuestaRechazo,
])

export type RespuestaIA = z.infer<typeof esquemaRespuestaIA>
export type RespuestaNube = z.infer<typeof esquemaRespuestaValida>
export type RespuestaRechazo = z.infer<typeof esquemaRespuestaRechazo>

export interface ResultadoAnalisis {
  proveedor: ProveedorIAId
  modelo: string
  creadoEn: string
  respuesta: RespuestaIA
}
