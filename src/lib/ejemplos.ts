import { type CategoriaForma, type TipoNube } from './analisis'
import { crearDibujo, GROSOR_TRAZO_DEFECTO, type Dibujo } from './trazo'

/**
 * Nubes de muestra que se ven sin registrarse (/ejemplos). Son fotos de Iñigo con
 * su dibujo y el análisis que dio la IA en su día. Van dentro de la web
 * (public/ejemplos/): verlas no toca Supabase ni gasta análisis.
 */
export interface Ejemplo {
  id: string
  foto: string
  dibujo: Dibujo
  textoForma: string
  categoria: CategoriaForma
  nota: number
  comentarioForma: string
  nube: {
    tipo: TipoNube
    confianza: number
    rasgos: string[]
    comentario: string
  }
}

/** Los puntos van en milésimas («x,y x,y …») para que el fichero sea legible. */
function dibujoDe(color: string, cerrado: boolean, milesimas: string): Dibujo {
  const puntos = milesimas.split(' ').map((par): [number, number] => {
    const [x, y] = par.split(',').map(Number)
    return [x / 1000, y / 1000]
  })
  return crearDibujo([{ color, grosor: GROSOR_TRAZO_DEFECTO, cerrado, puntos }])
}

export const EJEMPLOS: readonly Ejemplo[] = [
  {
    id: 'croissant',
    foto: '/ejemplos/croissant.jpg',
    dibujo: dibujoDe(
      '#F97316',
      false,
      '368,646 397,655 430,664 461,671 489,674 511,675 532,676 556,676 579,674 601,673 622,668 636,658 643,640 634,619 611,600 589,585 566,572 539,560 516,551 497,545 479,539 459,533 430,528 404,521 381,512 367,497 347,481 325,474 302,471 278,471 257,475 238,481 216,490 191,494 170,496 144,501 122,509 101,518 80,529 59,543 44,560 33,583 30,608 33,626 49,638 78,648 104,652 130,654 157,657 180,656 203,651 227,647 249,643 272,640 293,641 314,642 336,644 358,648 385,648 419,649 455,651 483,656',
    ),
    textoForma: 'Croissant',
    categoria: 'comida',
    nota: 7,
    comentarioForma:
      'Tiene esa clásica forma curvada y abombada que recuerda perfectamente a un buen cruasán recién horneado.',
    nube: {
      tipo: 'estratocumulo',
      confianza: 85,
      rasgos: [],
      comentario:
        'Los estratocúmulos forman capas nubosas grises o blanquecinas, a menudo con partes oscuras. Suelen indicar tiempo estable o cambios ligeros, sin grandes precipitaciones.',
    },
  },
  {
    id: 'nino-tumbado',
    foto: '/ejemplos/nino-tumbado.jpg',
    dibujo: dibujoDe(
      '#111827',
      false,
      '57,462 79,466 102,469 128,470 145,470 163,459 160,438 178,431 197,436 217,434 233,408 237,386 228,355 216,333 200,313 184,304 169,293 153,281 136,266 123,252 136,236 157,228 174,226 193,226 216,230 235,241 252,254 278,272 315,290 349,299 374,294 390,279 391,254 383,229 375,206 393,200 414,212 433,226 452,240 476,249 500,258 520,269 536,277 558,285 581,292 603,293 630,285 653,280 674,276 699,270 726,263 748,249 762,232 777,209 792,183 805,153 817,120 824,92 830,71 837,43 840,19 839,6',
    ),
    textoForma: 'Niño tumbado boca abajo',
    categoria: 'persona_cara',
    nota: 6,
    comentarioForma:
      'Con un poco de imaginación, esa nube superior parece la silueta de alguien descansando plácidamente en el cielo.',
    nube: {
      tipo: 'cumulo',
      confianza: 85,
      rasgos: [],
      comentario:
        'Los cúmulos son nubes de desarrollo vertical con bases planas y cúpulas algodonosas, típicas de los días despejados y soleados.',
    },
  },
  {
    id: 'perro',
    foto: '/ejemplos/perro.jpg',
    dibujo: dibujoDe(
      '#EF4444',
      true,
      '718,288 694,278 671,271 639,259 600,238 538,211 486,196 445,199 413,216 385,240 363,264 350,285 344,312 350,338 376,386 423,443 491,486 571,500 651,498 720,481 769,445 785,391 765,324 735,267 708,237 694,230',
    ),
    textoForma: 'Perro',
    categoria: 'animal',
    nota: 6,
    comentarioForma:
      'Se distingue una silueta que recuerda a la cabeza de un can en la parte izquierda del círculo, con las orejas caídas.',
    nube: {
      tipo: 'altocumulo',
      confianza: 90,
      rasgos: ['undulatus'],
      comentario:
        'Estos altocúmulos forman un patrón ondulado conocido como cielo empedrado, situado a media altura en la atmósfera.',
    },
  },
]
