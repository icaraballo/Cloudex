import { RUTA_PRIVACIDAD } from '../config/app'
import { enlaceOpinar } from '../lib/opinar'
import Icono from './Icono'

/** Pie común de las apps: «Opinar» a la vista y la versión con «Privacidad» al lado. */
export default function PieApp() {
  return (
    <footer className="pie-app">
      <a
        className="pie-app-opinar"
        href={enlaceOpinar()}
        target="_blank"
        rel="noopener noreferrer"
      >
        <Icono nombre="opinar" tamano={18} />
        Opinar
      </a>
      <span className="pie-app-version">
        v{__VERSION__} · <a href={RUTA_PRIVACIDAD}>Privacidad</a>
      </span>
    </footer>
  )
}
