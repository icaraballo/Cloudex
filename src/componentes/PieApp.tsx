import { RUTA_PRIVACIDAD } from '../config/app'

/** Pie común de las apps: la versión con «Privacidad» al lado. */
export default function PieApp() {
  return (
    <footer className="pie-app">
      <span className="pie-app-version">
        v{__VERSION__} · <a href={RUTA_PRIVACIDAD}>Privacidad</a>
      </span>
    </footer>
  )
}
