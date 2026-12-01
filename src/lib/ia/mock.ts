import { type CategoriaForma, type RespuestaNube } from '../analisis'
import { type EntradaAnalisis, type ProveedorIA } from './tipos'

interface PlantillaMock {
  nube: RespuestaNube['nube']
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

function deducirCategoria(textoNormalizado: string): CategoriaForma {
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
    /(sombrero|espada|llave|corazon|estrella|corona|paraguas|taza|libro|guitarra|lampara|barco)/.test(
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

function esperar(ms: number): Promise<void> {
  return new Promise((resolver) => {
    setTimeout(resolver, ms)
  })
}

export const proveedorMock: ProveedorIA = {
  id: 'mock',
  modelo: 'cloudex-mock-v1',

  async analizar(entrada: EntradaAnalisis): Promise<unknown> {
    const textoLimpio = entrada.textoForma.trim()
    const normalizado = normalizarTexto(textoLimpio)

    // Latencia realista (1,2–1,7 s) para validar estados de carga en la interfaz
    const retrasoMs =
      1200 + (hashSimple(normalizado, entrada.imagenConTrazo.size) % 500)
    await esperar(retrasoMs)

    // Atajo para probar el flujo de rechazo «no es cielo» sin IA real
    if (PALABRAS_RECHAZO.some((palabra) => normalizado.includes(palabra))) {
      return {
        es_cielo: false,
        motivo_rechazo:
          'No se distingue cielo ni nubes reales en la imagen. Prueba con una foto mirando hacia arriba en exteriores.',
        nube: null,
        forma: null,
      }
    }

    // Atajos opcionales para probar baja confianza (<60 %) y rasgos especiales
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
      const indice =
        hashSimple(normalizado, entrada.imagenConTrazo.size) %
        PLANTILLAS_MOCK.length
      plantilla = PLANTILLAS_MOCK[indice]
    }

    return {
      es_cielo: true,
      motivo_rechazo: null,
      nube: plantilla.nube,
      forma: {
        categoria: deducirCategoria(normalizado),
        nota: plantilla.notaBase,
        comentario: plantilla.comentarioForma(textoLimpio),
      },
    }
  },
}
