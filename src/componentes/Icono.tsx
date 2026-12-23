// Iconos SVG de línea propios (sin librería): 24×24, trazo con currentColor.
// Cada icono es una lista de trazados; añadir uno nuevo es añadir una entrada.

const TRAZADOS = {
  camara: [
    'M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z',
    'M12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
  ],
  galeria: [
    'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
    'M3 16l5-5 4 4 3-3 6 6',
    'M15.5 9.5h.01',
  ],
  candado: [
    'M6 11h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1z',
    'M8 11V8a4 4 0 0 1 8 0v3',
    'M12 15v2',
  ],
  coleccion: ['M4 4h6v6H4z', 'M14 4h6v6h-6z', 'M4 14h6v6H4z', 'M14 14h6v6h-6z'],
  comunidad: [
    'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
    'M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6',
    'M16 4.3a3.5 3.5 0 0 1 0 6.4',
    'M18 14.4c1.8.9 3 2.9 3 5.6',
  ],
  logros: [
    'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z',
  ],
  atras: ['M15 5l-7 7 7 7'],
  deshacer: ['M9 14L4 9l5-5', 'M4 9h10a6 6 0 0 1 0 12h-3'],
  papelera: [
    'M4 7h16',
    'M10 11v6',
    'M14 11v6',
    'M6 7l1 13h10l1-13',
    'M9 7V4h6v3',
  ],
  pin: [
    'M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z',
    'M12 11.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  ],
  ojo: [
    'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z',
    'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  ],
  ojoTachado: [
    'M3 3l18 18',
    'M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-2.6 3.4',
    'M6.4 6.4C3.6 8.2 2 12 2 12s3.6 7 10 7c1.9 0 3.5-.6 4.9-1.4',
    'M9.9 9.9a3 3 0 0 0 4.2 4.2',
  ],
  bandera: ['M5 21V4', 'M5 4h11l-2 4 2 4H5'],
  cerrarTrazo: [
    'M4 9c0-2.8 3.6-5 8-5s8 2.2 8 5-3.6 5-8 5c-1.6 0-3.1-.3-4.3-.8',
    'M7.7 13.2C6 14 5 15.3 5 17c0 1.7 1.3 3 3 3',
  ],
  mas: ['M12 5v14', 'M5 12h14'],
  menos: ['M5 12h14'],
  salir: ['M15 4h4v16h-4', 'M10 8l-4 4 4 4', 'M6 12h10'],
  usuario: [
    'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
    'M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7',
  ],
  escudo: ['M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z'],
  lapiz: ['M4 20h4L19 9l-4-4L4 16z', 'M14 6l4 4'],
  flechaAbajo: ['M6 9l6 6 6-6'],
  cerrar: ['M6 6l12 12', 'M18 6L6 18'],
  opinar: [
    'M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
  ],
} as const

export type NombreIcono = keyof typeof TRAZADOS

interface IconoProps {
  nombre: NombreIcono
  tamano?: number
  grosor?: number
  className?: string
}

export default function Icono({
  nombre,
  tamano = 22,
  grosor = 2,
  className,
}: IconoProps) {
  return (
    <svg
      className={className ? `icono ${className}` : 'icono'}
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={grosor}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {TRAZADOS[nombre].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}
