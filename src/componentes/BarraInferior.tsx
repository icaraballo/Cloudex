import { NavLink } from 'react-router'
import Icono, { type NombreIcono } from './Icono'

// Única navegación entre secciones. Sale en Inicio, Mi colección,
// Comunidad y Logros; no en Editor, Resultado ni en los detalles.
const SECCIONES: ReadonlyArray<{
  ruta: string
  etiqueta: string
  icono: NombreIcono
}> = [
  { ruta: '/', etiqueta: 'Cámara', icono: 'camara' },
  { ruta: '/coleccion', etiqueta: 'Colección', icono: 'coleccion' },
  { ruta: '/comunidad', etiqueta: 'Comunidad', icono: 'comunidad' },
  { ruta: '/logros', etiqueta: 'Logros', icono: 'logros' },
]

export default function BarraInferior() {
  return (
    <nav className="barra-inferior" aria-label="Secciones">
      {SECCIONES.map((seccion) => (
        <NavLink
          key={seccion.ruta}
          to={seccion.ruta}
          end
          aria-label={seccion.etiqueta}
          className={({ isActive }) =>
            `barra-inferior-item${isActive ? ' activo' : ''}`
          }
        >
          {({ isActive }) => (
            <>
              <Icono nombre={seccion.icono} />
              {isActive && (
                <span className="barra-inferior-etiqueta">
                  {seccion.etiqueta}
                </span>
              )}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}
