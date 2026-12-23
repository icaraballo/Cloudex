import { Link, useNavigate } from 'react-router'
import Icono from '../componentes/Icono'
import { ETIQUETAS_TIPO_NUBE } from '../lib/analisis'
import { EJEMPLOS } from '../lib/ejemplos'

/** Nubes de muestra para quien aún no tiene cuenta. */
export default function Ejemplos() {
  const navegar = useNavigate()

  return (
    <main className="pantalla-coleccion">
      <header className="cabecera-seccion">
        <h1 className="titulo-pantalla">Así funciona</h1>
        <button
          type="button"
          className="btn-icono"
          aria-label="Volver"
          onClick={() => navegar('/')}
        >
          <Icono nombre="cerrar" />
        </button>
      </header>

      <ol className="pasos-ejemplos">
        <li>Haz una foto a una nube.</li>
        <li>Dibuja encima lo que ves y ponle nombre.</li>
        <li>La IA te dice qué nube es y cuánto se parece a tu dibujo.</li>
      </ol>

      <p className="ayuda-campo">
        Nubes reales analizadas con Cloudex. Toca una e intenta adivinar la
        forma antes de ver el dibujo.
      </p>

      <section className="lista-feed-comunidad" aria-label="Nubes de ejemplo">
        {EJEMPLOS.map((ejemplo, i) => (
          <Link
            key={ejemplo.id}
            to={`/ejemplos/${ejemplo.id}`}
            className="tarjeta-feed"
          >
            <div className="feed-marco">
              <img
                src={ejemplo.foto}
                alt={`Nube de ejemplo ${i + 1}`}
                className="feed-img feed-img-ejemplo"
                loading={i === 0 ? 'eager' : 'lazy'}
              />
              <div className="feed-info">
                <div className="feed-textos">
                  <h2 className="feed-forma">¿Qué ves aquí?</h2>
                  <p className="feed-meta">
                    {ETIQUETAS_TIPO_NUBE[ejemplo.nube.tipo].nombre}
                  </p>
                </div>
                <Icono nombre="ojo" />
              </div>
            </div>
          </Link>
        ))}
      </section>

      <button
        type="button"
        className="btn-primario"
        onClick={() => navegar('/')}
      >
        Probar con mi nube
      </button>
    </main>
  )
}
