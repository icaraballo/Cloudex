import { ZONA_HORARIA } from '../config/app'
import {
  ETIQUETAS_TIPO_NUBE,
  type CategoriaForma,
  type TipoNube,
} from './analisis'
import { type FotoGuardada } from './coleccion'

export type GeneroNubeAlbum = Exclude<TipoNube, 'sin_nubes' | 'indeterminado'>

export type PisoNube = 'alto' | 'medio' | 'bajo' | 'vertical'

export interface DefinicionGeneroAlbum {
  tipo: GeneroNubeAlbum
  piso: PisoNube
  etiquetaPiso: string
  pista: string
}

export const GENEROS_ALBUM: readonly DefinicionGeneroAlbum[] = [
  {
    tipo: 'cirro',
    piso: 'alto',
    etiquetaPiso: 'Nube alta',
    pista: 'Filamentos blancos muy altos y finos, como pinceladas de hielo.',
  },
  {
    tipo: 'cirrocumulo',
    piso: 'alto',
    etiquetaPiso: 'Nube alta',
    pista: 'Pequeños grumos o «cielo borreguito» muy alto y sin sombras.',
  },
  {
    tipo: 'cirrostrato',
    piso: 'alto',
    etiquetaPiso: 'Nube alta',
    pista:
      'Velo fino y translúcido que a veces forma un halo alrededor del sol.',
  },
  {
    tipo: 'altocumulo',
    piso: 'medio',
    etiquetaPiso: 'Nube media',
    pista: 'Bancos de copos o bolitas a media altura, con algo de sombra.',
  },
  {
    tipo: 'altostrato',
    piso: 'medio',
    etiquetaPiso: 'Nube media',
    pista:
      'Manto gris o azulado que deja ver el sol como tras un cristal esmerilado.',
  },
  {
    tipo: 'estratocumulo',
    piso: 'bajo',
    etiquetaPiso: 'Nube baja',
    pista:
      'Capa baja de rollos o grumos grises y blancos con claros entre medias.',
  },
  {
    tipo: 'estrato',
    piso: 'bajo',
    etiquetaPiso: 'Nube baja',
    pista: 'Capa baja, uniforme y grisácea, como niebla levantada del suelo.',
  },
  {
    tipo: 'nimbostrato',
    piso: 'bajo',
    etiquetaPiso: 'Nube baja',
    pista: 'Manto espeso y oscuro que cubre el cielo y deja lluvia continua.',
  },
  {
    tipo: 'cumulo',
    piso: 'vertical',
    etiquetaPiso: 'Desarrollo vertical',
    pista: 'Algodonosas de buen tiempo, con base plana y cimas redondeadas.',
  },
  {
    tipo: 'cumulonimbo',
    piso: 'vertical',
    etiquetaPiso: 'Desarrollo vertical',
    pista: 'Torre gigante de tormenta, a menudo con cima en forma de yunque.',
  },
] as const

const CONJUNTO_GENEROS_ALBUM = new Set<string>(GENEROS_ALBUM.map((g) => g.tipo))

export function esGeneroAlbum(tipo: TipoNube): tipo is GeneroNubeAlbum {
  return CONJUNTO_GENEROS_ALBUM.has(tipo)
}

export interface ElementoAlbum extends DefinicionGeneroAlbum {
  nombre: string
  desbloqueado: boolean
  cantidad: number
  mejorFoto: FotoGuardada | null
  fotos: FotoGuardada[]
  mejorNota: number | null
  notaMedia: number | null
  confianzaMedia: number | null
}

export type GrupoLogro =
  | 'coleccion'
  | 'meteorologia'
  | 'creatividad'
  | 'dibujo'
  | 'tiempo'
  | 'combinaciones'

export const GRUPOS_LOGROS: ReadonlyArray<{
  id: GrupoLogro
  titulo: string
}> = [
  { id: 'coleccion', titulo: 'Colección' },
  { id: 'meteorologia', titulo: 'Meteorología' },
  { id: 'creatividad', titulo: 'Creatividad y formas' },
  { id: 'dibujo', titulo: 'Estilo de dibujo' },
  { id: 'tiempo', titulo: 'Momentos, viajes y constancia' },
  { id: 'combinaciones', titulo: 'Combinaciones' },
]

export interface EstadoLogro {
  id: string
  grupo: GrupoLogro
  icono: string
  titulo: string
  descripcion: string
  actual: number
  objetivo: number
  desbloqueado: boolean
  etiquetaProgreso?: string
}

export interface ResumenLogros {
  desbloqueados: number
  total: number
  albumDesbloqueados: number
  albumTotal: number
  rachaActual: number
  rachaMaxima: number
  totalFotos: number
}

export interface EvaluacionLogros {
  album: ElementoAlbum[]
  logros: EstadoLogro[]
  resumen: ResumenLogros
}

const CATEGORIAS_CONCRETAS: readonly CategoriaForma[] = [
  'animal',
  'persona_cara',
  'objeto',
  'comida',
  'vehiculo',
  'criatura_fantastica',
  'lugar_paisaje',
  'letra_numero',
]

function normalizarClaveTexto(texto: string): string {
  return texto
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
}

const formateadorFechaLocal = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA_HORARIA,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

function obtenerClaveDiaLocal(isoFecha: string): string | null {
  const fecha = new Date(isoFecha)
  if (Number.isNaN(fecha.getTime())) return null
  return formateadorFechaLocal.format(fecha) // YYYY-MM-DD
}

function claveDiaANumeroDias(claveDia: string): number {
  const [anio, mes, dia] = claveDia.split('-').map(Number)
  return Math.floor(Date.UTC(anio, mes - 1, dia) / 86_400_000)
}

function calcularRachas(diasUnicos: Set<string>): {
  actual: number
  maxima: number
} {
  if (diasUnicos.size === 0) return { actual: 0, maxima: 0 }

  const numeros = Array.from(diasUnicos)
    .map(claveDiaANumeroDias)
    .sort((a, b) => a - b)

  let maxima = 1
  let corrida = 1
  for (let i = 1; i < numeros.length; i++) {
    if (numeros[i] === numeros[i - 1] + 1) {
      corrida++
      if (corrida > maxima) maxima = corrida
    } else if (numeros[i] !== numeros[i - 1]) {
      corrida = 1
    }
  }

  // Racha actual: cuenta hacia atrás desde hoy (o ayer si hoy aún no ha subido)
  const hoyClave = formateadorFechaLocal.format(new Date())
  const hoyNum = claveDiaANumeroDias(hoyClave)
  const conjuntoNums = new Set(numeros)

  let cursor = conjuntoNums.has(hoyNum)
    ? hoyNum
    : conjuntoNums.has(hoyNum - 1)
      ? hoyNum - 1
      : null

  let actual = 0
  while (cursor !== null && conjuntoNums.has(cursor)) {
    actual++
    cursor--
  }

  return { actual, maxima }
}

type Estacion = 'primavera' | 'verano' | 'otono' | 'invierno'

function obtenerEstacion(claveDia: string): Estacion {
  const [, mesStr, diaStr] = claveDia.split('-')
  const mmdd = Number(mesStr) * 100 + Number(diaStr)
  if (mmdd >= 320 && mmdd < 621) return 'primavera'
  if (mmdd >= 621 && mmdd < 922) return 'verano'
  if (mmdd >= 922 && mmdd < 1221) return 'otono'
  return 'invierno'
}

function crearLogro(
  base: Omit<EstadoLogro, 'desbloqueado' | 'actual'> & { actual: number },
): EstadoLogro {
  const actualLimitado = Math.min(base.actual, base.objetivo)
  return {
    ...base,
    actual: actualLimitado,
    desbloqueado: base.actual >= base.objetivo,
  }
}

export function evaluarLogros(fotos: FotoGuardada[]): EvaluacionLogros {
  const fotosPorGenero = new Map<GeneroNubeAlbum, FotoGuardada[]>()
  const rasgosDistintos = new Set<string>()
  const categoriasDistintas = new Set<CategoriaForma>()
  const categoriasConcretasDistintas = new Set<CategoriaForma>()
  const momentosDistintos = new Set<string>()
  const lugaresDistintos = new Set<string>()
  const diasConFotos = new Map<string, number>()
  const estacionesDistintas = new Set<Estacion>()
  const tiposConAnimal = new Set<GeneroNubeAlbum>()

  let fotosConRasgo = 0
  let maxConfianza = 0
  let maxNota = 0
  let tieneNotaBaja = false
  let totalAnimales = 0
  let totalCriaturas = 0
  let tieneMinimalista = false
  let tieneDetallista = false
  let tieneATodoColor = false
  let tieneMadrugador = false
  let tieneHoraDorada = false
  let tieneBuho = false
  let tieneCriaturaTormenta = false

  for (const foto of fotos) {
    const claveDia = obtenerClaveDiaLocal(foto.creadaEn)
    if (claveDia) {
      diasConFotos.set(claveDia, (diasConFotos.get(claveDia) ?? 0) + 1)
      estacionesDistintas.add(obtenerEstacion(claveDia))
    }

    if (foto.momentoDia) {
      momentosDistintos.add(foto.momentoDia)
      if (foto.momentoDia === 'amanecer') tieneMadrugador = true
      if (foto.momentoDia === 'atardecer') tieneHoraDorada = true
      if (foto.momentoDia === 'anochecer' || foto.momentoDia === 'noche') {
        tieneBuho = true
      }
    }

    if (foto.ubicacionTexto) {
      const claveLugar = normalizarClaveTexto(foto.ubicacionTexto)
      if (claveLugar.length > 0) lugaresDistintos.add(claveLugar)
    }

    const trazos = foto.trazo?.trazos ?? []
    if (trazos.length >= 4) tieneDetallista = true
    const coloresEnFoto = new Set(
      trazos.map((t) => t.color.trim().toLowerCase()).filter(Boolean),
    )
    if (coloresEnFoto.size >= 3) tieneATodoColor = true

    const analisis = foto.analisis
    if (!analisis) continue

    if (esGeneroAlbum(analisis.tipoNube)) {
      const lista = fotosPorGenero.get(analisis.tipoNube) ?? []
      lista.push(foto)
      fotosPorGenero.set(analisis.tipoNube, lista)
    }

    if (analisis.confianzaNube > maxConfianza) {
      maxConfianza = analisis.confianzaNube
    }

    if (analisis.rasgosEspeciales.length > 0) {
      fotosConRasgo++
      for (const rasgo of analisis.rasgosEspeciales) {
        const clave = normalizarClaveTexto(rasgo)
        if (clave) rasgosDistintos.add(clave)
      }
    }

    categoriasDistintas.add(analisis.categoriaForma)
    if (CATEGORIAS_CONCRETAS.includes(analisis.categoriaForma)) {
      categoriasConcretasDistintas.add(analisis.categoriaForma)
    }

    if (analisis.notaForma > maxNota) maxNota = analisis.notaForma
    if (analisis.notaForma <= 3) tieneNotaBaja = true

    if (analisis.notaForma >= 8 && trazos.length === 1) {
      tieneMinimalista = true
    }

    if (analisis.categoriaForma === 'animal') {
      totalAnimales++
      if (esGeneroAlbum(analisis.tipoNube)) {
        tiposConAnimal.add(analisis.tipoNube)
      }
    }

    if (analisis.categoriaForma === 'criatura_fantastica') {
      totalCriaturas++
      if (
        analisis.tipoNube === 'cumulonimbo' ||
        analisis.tipoNube === 'cumulo'
      ) {
        tieneCriaturaTormenta = true
      }
    }
  }

  // Álbum de los 10 géneros oficiales (ordenando fotos de cada género de mejor a peor)
  const album: ElementoAlbum[] = GENEROS_ALBUM.map((def) => {
    const lista = [...(fotosPorGenero.get(def.tipo) ?? [])].sort((a, b) => {
      const notaA = a.analisis?.notaForma ?? -1
      const notaB = b.analisis?.notaForma ?? -1
      if (notaB !== notaA) return notaB - notaA
      const confA = a.analisis?.confianzaNube ?? -1
      const confB = b.analisis?.confianzaNube ?? -1
      if (confB !== confA) return confB - confA
      return b.creadaEn.localeCompare(a.creadaEn)
    })

    const conAnalisis = lista.filter((f) => f.analisis !== null)
    const mejorFoto = lista[0] ?? null
    const mejorNota =
      conAnalisis.length > 0
        ? Math.max(...conAnalisis.map((f) => f.analisis!.notaForma))
        : null
    const notaMedia =
      conAnalisis.length > 0
        ? Math.round(
            (conAnalisis.reduce((acc, f) => acc + f.analisis!.notaForma, 0) /
              conAnalisis.length) *
              10,
          ) / 10
        : null
    const confianzaMedia =
      conAnalisis.length > 0
        ? Math.round(
            conAnalisis.reduce((acc, f) => acc + f.analisis!.confianzaNube, 0) /
              conAnalisis.length,
          )
        : null

    return {
      ...def,
      nombre: ETIQUETAS_TIPO_NUBE[def.tipo].nombre,
      desbloqueado: lista.length > 0,
      cantidad: lista.length,
      mejorFoto,
      fotos: lista,
      mejorNota,
      notaMedia,
      confianzaMedia,
    }
  })

  const generosDesbloqueados = album.filter((g) => g.desbloqueado).length
  const tieneGenero = (g: GeneroNubeAlbum) =>
    (fotosPorGenero.get(g)?.length ?? 0) > 0

  const bajasCazadas = (
    ['estrato', 'estratocumulo', 'nimbostrato'] as const
  ).filter(tieneGenero).length
  const mediasCazadas = (['altocumulo', 'altostrato'] as const).filter(
    tieneGenero,
  ).length
  const altasCazadas = (
    ['cirro', 'cirrocumulo', 'cirrostrato'] as const
  ).filter(tieneGenero).length

  const rachas = calcularRachas(new Set(diasConFotos.keys()))
  let maxFotosMismoDia = 0
  for (const cuenta of diasConFotos.values()) {
    if (cuenta > maxFotosMismoDia) maxFotosMismoDia = cuenta
  }

  const bestiarioDesbloqueado = totalAnimales >= 5 || totalCriaturas >= 3
  const bestiarioProgresoAnimales = totalAnimales / 5
  const bestiarioProgresoCriaturas = totalCriaturas / 3
  const bestiarioUsaCriaturas =
    bestiarioProgresoCriaturas >= bestiarioProgresoAnimales

  const totalFotos = fotos.length

  const logros: EstadoLogro[] = [
    // 1. Colección (4)
    crearLogro({
      id: 'primera_nube',
      grupo: 'coleccion',
      icono: '☁️',
      titulo: 'Primera nube',
      descripcion: 'Guarda tu primera foto analizada.',
      actual: totalFotos,
      objetivo: 1,
    }),
    crearLogro({
      id: 'mirando_al_cielo',
      grupo: 'coleccion',
      icono: '🌤️',
      titulo: 'Mirando al cielo',
      descripcion: 'Reúne 5 nubes en tu colección.',
      actual: totalFotos,
      objetivo: 5,
    }),
    crearLogro({
      id: 'cazador_de_nubes',
      grupo: 'coleccion',
      icono: '📸',
      titulo: 'Cazador de nubes',
      descripcion: 'Reúne 15 nubes en tu colección.',
      actual: totalFotos,
      objetivo: 15,
    }),
    crearLogro({
      id: 'atlas_personal',
      grupo: 'coleccion',
      icono: '📘',
      titulo: 'Atlas personal',
      descripcion: 'Reúne 50 nubes en tu colección.',
      actual: totalFotos,
      objetivo: 50,
    }),

    // 2. Meteorología (10)
    crearLogro({
      id: 'aprendiz_del_cielo',
      grupo: 'meteorologia',
      icono: '🧭',
      titulo: 'Aprendiz del cielo',
      descripcion: 'Caza 3 géneros de nube distintos del álbum.',
      actual: generosDesbloqueados,
      objetivo: 3,
    }),
    crearLogro({
      id: 'medio_atlas',
      grupo: 'meteorologia',
      icono: '🗺️',
      titulo: 'Medio atlas',
      descripcion: 'Caza 5 géneros de nube distintos del álbum.',
      actual: generosDesbloqueados,
      objetivo: 5,
    }),
    crearLogro({
      id: 'maestro_de_las_nubes',
      grupo: 'meteorologia',
      icono: '🏆',
      titulo: 'Maestro de las nubes',
      descripcion: 'Completa los 10 géneros oficiales de nube.',
      actual: generosDesbloqueados,
      objetivo: 10,
    }),
    crearLogro({
      id: 'nubes_bajas',
      grupo: 'meteorologia',
      icono: '🌫️',
      titulo: 'Nubes bajas',
      descripcion: 'Caza estrato, estratocúmulo y nimboestrato.',
      actual: bajasCazadas,
      objetivo: 3,
    }),
    crearLogro({
      id: 'nubes_medias',
      grupo: 'meteorologia',
      icono: '⛅',
      titulo: 'Nubes medias',
      descripcion: 'Caza altocúmulo y altostrato.',
      actual: mediasCazadas,
      objetivo: 2,
    }),
    crearLogro({
      id: 'nubes_altas',
      grupo: 'meteorologia',
      icono: '❄️',
      titulo: 'Nubes altas',
      descripcion: 'Caza cirro, cirrocúmulo y cirrostrato.',
      actual: altasCazadas,
      objetivo: 3,
    }),
    crearLogro({
      id: 'cazatormentas',
      grupo: 'meteorologia',
      icono: '⛈️',
      titulo: 'Cazatormentas',
      descripcion: 'Captura un cumulonimbo.',
      actual: tieneGenero('cumulonimbo') ? 1 : 0,
      objetivo: 1,
    }),
    crearLogro({
      id: 'de_libro',
      grupo: 'meteorologia',
      icono: '📖',
      titulo: 'De libro',
      descripcion:
        'Consigue una identificación de nube con ≥ 95 % de confianza.',
      actual: maxConfianza >= 95 ? 1 : 0,
      objetivo: 1,
      etiquetaProgreso:
        maxConfianza >= 95
          ? '95 %+'
          : maxConfianza > 0
            ? `Máx. ${maxConfianza} %`
            : '0 %',
    }),
    crearLogro({
      id: 'fenomeno_raro',
      grupo: 'meteorologia',
      icono: '✦',
      titulo: 'Fenómeno raro',
      descripcion:
        'Caza una nube con rasgo especial (mammatus, lenticular, arcus…).',
      actual: fotosConRasgo > 0 ? 1 : 0,
      objetivo: 1,
    }),
    crearLogro({
      id: 'coleccionista_rarezas',
      grupo: 'meteorologia',
      icono: '💎',
      titulo: 'Coleccionista de rarezas',
      descripcion: 'Consigue 3 rasgos especiales distintos.',
      actual: rasgosDistintos.size,
      objetivo: 3,
    }),

    // 3. Creatividad y formas (6)
    crearLogro({
      id: 'se_ve_clarisimo',
      grupo: 'creatividad',
      icono: '👀',
      titulo: '¡Se ve clarísimo!',
      descripcion: 'Consigue una nota de 8 o más en una forma.',
      actual: maxNota >= 8 ? 1 : 0,
      objetivo: 1,
      etiquetaProgreso:
        maxNota >= 8
          ? `${maxNota}/10`
          : maxNota > 0
            ? `Máx. ${maxNota}/10`
            : '0/8',
    }),
    crearLogro({
      id: 'obra_maestra',
      grupo: 'creatividad',
      icono: '🌟',
      titulo: 'Obra maestra',
      descripcion: 'Consigue una puntuación perfecta de 10/10.',
      actual: maxNota === 10 ? 1 : 0,
      objetivo: 1,
    }),
    crearLogro({
      id: 'fe_ciega',
      grupo: 'creatividad',
      icono: '🫣',
      titulo: 'Fe ciega',
      descripcion:
        'Guarda una nube con nota ≤ 3 (solo tú la ves, pero tiene mérito).',
      actual: tieneNotaBaja ? 1 : 0,
      objetivo: 1,
    }),
    crearLogro({
      id: 'mente_versatil',
      grupo: 'creatividad',
      icono: '🧩',
      titulo: 'Mente versátil',
      descripcion: 'Dibuja formas de 3 categorías distintas.',
      actual: categoriasDistintas.size,
      objetivo: 3,
    }),
    crearLogro({
      id: 'enciclopedia_formas',
      grupo: 'creatividad',
      icono: '📚',
      titulo: 'Enciclopedia de formas',
      descripcion:
        'Cubre las 8 categorías concretas de forma (todas salvo «Otro»).',
      actual: categoriasConcretasDistintas.size,
      objetivo: CATEGORIAS_CONCRETAS.length,
    }),
    {
      id: 'bestiario',
      grupo: 'creatividad',
      icono: '🐉',
      titulo: 'Bestiario',
      descripcion: 'Guarda 5 animales o 3 criaturas fantásticas.',
      actual: bestiarioUsaCriaturas
        ? Math.min(totalCriaturas, 3)
        : Math.min(totalAnimales, 5),
      objetivo: bestiarioUsaCriaturas ? 3 : 5,
      desbloqueado: bestiarioDesbloqueado,
      etiquetaProgreso: bestiarioDesbloqueado
        ? 'Completado'
        : `${totalAnimales}/5 animales · ${totalCriaturas}/3 criaturas`,
    },

    // 4. Estilo de dibujo (3)
    crearLogro({
      id: 'minimalista',
      grupo: 'dibujo',
      icono: '〰️',
      titulo: 'Minimalista',
      descripcion: 'Consigue nota ≥ 8 dibujando con 1 solo trazo.',
      actual: tieneMinimalista ? 1 : 0,
      objetivo: 1,
    }),
    crearLogro({
      id: 'detallista',
      grupo: 'dibujo',
      icono: '✏️',
      titulo: 'Detallista',
      descripcion: 'Crea un dibujo con 4 o más trazos.',
      actual: tieneDetallista ? 1 : 0,
      objetivo: 1,
    }),
    crearLogro({
      id: 'a_todo_color',
      grupo: 'dibujo',
      icono: '🎨',
      titulo: 'A todo color',
      descripcion: 'Usa 3 o más colores distintos en un mismo dibujo.',
      actual: tieneATodoColor ? 1 : 0,
      objetivo: 1,
    }),

    // 5. Momentos, viajes y constancia (8)
    crearLogro({
      id: 'madrugador',
      grupo: 'tiempo',
      icono: '🌅',
      titulo: 'Madrugador',
      descripcion: 'Guarda una nube etiquetada al amanecer.',
      actual: tieneMadrugador ? 1 : 0,
      objetivo: 1,
    }),
    crearLogro({
      id: 'hora_dorada',
      grupo: 'tiempo',
      icono: '🌇',
      titulo: 'Hora dorada',
      descripcion: 'Guarda una nube etiquetada al atardecer.',
      actual: tieneHoraDorada ? 1 : 0,
      objetivo: 1,
    }),
    crearLogro({
      id: 'buho_celeste',
      grupo: 'tiempo',
      icono: '🦉',
      titulo: 'Búho celeste',
      descripcion: 'Guarda una nube al anochecer o de noche.',
      actual: tieneBuho ? 1 : 0,
      objetivo: 1,
    }),
    crearLogro({
      id: 'todo_el_dia',
      grupo: 'tiempo',
      icono: '🕒',
      titulo: 'Todo el día mirando arriba',
      descripcion: 'Registra nubes en 4 momentos del día distintos.',
      actual: momentosDistintos.size,
      objetivo: 4,
    }),
    crearLogro({
      id: 'viajero',
      grupo: 'tiempo',
      icono: '📍',
      titulo: 'Viajero',
      descripcion: 'Anota 3 lugares distintos en tus fotos.',
      actual: lugaresDistintos.size,
      objetivo: 3,
    }),
    crearLogro({
      id: 'racha_3',
      grupo: 'tiempo',
      icono: '🔥',
      titulo: 'Racha de 3 días',
      descripcion: 'Guarda al menos una nube durante 3 días seguidos.',
      actual: rachas.maxima,
      objetivo: 3,
    }),
    crearLogro({
      id: 'racha_7',
      grupo: 'tiempo',
      icono: '⚡',
      titulo: 'Racha de 7 días',
      descripcion: 'Guarda al menos una nube durante 7 días seguidos.',
      actual: rachas.maxima,
      objetivo: 7,
    }),
    crearLogro({
      id: 'cuatro_estaciones',
      grupo: 'tiempo',
      icono: '🍂',
      titulo: 'Cuatro estaciones',
      descripcion: 'Caza nubes en primavera, verano, otoño e invierno.',
      actual: estacionesDistintas.size,
      objetivo: 4,
    }),

    // 6. Combinaciones (3)
    crearLogro({
      id: 'zoologico_celeste',
      grupo: 'combinaciones',
      icono: '🦁',
      titulo: 'Zoológico celeste',
      descripcion: 'Encuentra un animal en 3 géneros de nube distintos.',
      actual: tiposConAnimal.size,
      objetivo: 3,
    }),
    crearLogro({
      id: 'maraton_nuboso',
      grupo: 'combinaciones',
      icono: '🏃',
      titulo: 'Maratón nuboso',
      descripcion: 'Guarda 3 o más nubes en un mismo día.',
      actual: maxFotosMismoDia,
      objetivo: 3,
    }),
    crearLogro({
      id: 'criatura_tormenta',
      grupo: 'combinaciones',
      icono: '🌩️',
      titulo: 'Criatura de tormenta',
      descripcion:
        'Encuentra una criatura fantástica en un cúmulo o cumulonimbo.',
      actual: tieneCriaturaTormenta ? 1 : 0,
      objetivo: 1,
    }),
  ]

  const desbloqueados = logros.filter((l) => l.desbloqueado).length

  return {
    album,
    logros,
    resumen: {
      desbloqueados,
      total: logros.length,
      albumDesbloqueados: generosDesbloqueados,
      albumTotal: GENEROS_ALBUM.length,
      rachaActual: rachas.actual,
      rachaMaxima: rachas.maxima,
      totalFotos,
    },
  }
}

export interface NovedadesLogrosFoto {
  nuevoGenero: ElementoAlbum | null
  nuevosLogros: EstadoLogro[]
}

/**
 * Compara el estado de logros antes y después de guardar `fotoId`
 * para saber exactamente qué género del álbum o logros acaba de desbloquear.
 */
export function detectarNovedadesFoto(
  fotosActuales: FotoGuardada[],
  fotoId: string,
): NovedadesLogrosFoto {
  const sinEsta = fotosActuales.filter((f) => f.id !== fotoId)
  if (sinEsta.length === fotosActuales.length) {
    return { nuevoGenero: null, nuevosLogros: [] }
  }

  const antes = evaluarLogros(sinEsta)
  const despues = evaluarLogros(fotosActuales)

  const generosAntes = new Set(
    antes.album.filter((g) => g.desbloqueado).map((g) => g.tipo),
  )
  const nuevoGenero =
    despues.album.find((g) => g.desbloqueado && !generosAntes.has(g.tipo)) ??
    null

  const logrosAntes = new Set(
    antes.logros.filter((l) => l.desbloqueado).map((l) => l.id),
  )
  const nuevosLogros = despues.logros.filter(
    (l) => l.desbloqueado && !logrosAntes.has(l.id),
  )

  return { nuevoGenero, nuevosLogros }
}
