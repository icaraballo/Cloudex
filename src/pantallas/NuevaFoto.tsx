import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { LEMA_APP, LIMITE_DIARIO_POR_DEFECTO, NOMBRE_APP } from '../config/app'
import { useAuth } from '../lib/authContext'
import { obtenerCupoHoy, type CupoHoy } from '../lib/coleccion'
import { recodificarFotoSinExif, type FotoProcesada } from '../lib/imagen'

interface NuevaFotoProps {
  onFotoLista: (foto: FotoProcesada) => void
}

export default function NuevaFoto({ onFotoLista }: NuevaFotoProps) {
  const navegar = useNavigate()
  const { perfil, cerrarSesion } = useAuth()
  const inputCamaraRef = useRef<HTMLInputElement | null>(null)
  const inputGaleriaRef = useRef<HTMLInputElement | null>(null)

  const [procesando, setProcesando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [cupo, setCupo] = useState<CupoHoy | null>(null)

  useEffect(() => {
    let activo = true
    obtenerCupoHoy(LIMITE_DIARIO_POR_DEFECTO)
      .then((res) => {
        if (activo) setCupo(res)
      })
      .catch(() => {})
    return () => {
      activo = false
    }
  }, [])

  async function manejarArchivo(e: ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0]
    // Limpiar el input permite volver a elegir la misma foto si se desea
    e.target.value = ''
    if (!archivo) return

    setError(null)
    setProcesando(true)

    try {
      const foto = await recodificarFotoSinExif(archivo)
      onFotoLista(foto)
      navegar('/editor')
    } catch (err) {
      const mensaje =
        err instanceof Error
          ? err.message
          : 'No se pudo procesar la foto. Prueba con otra.'
      setError(mensaje)
    } finally {
      setProcesando(false)
    }
  }

  const cupoAgotado = cupo !== null && cupo.restantes === 0

  return (
    <main className="pantalla-nueva">
      <nav className="barra-superior" aria-label="Navegación principal">
        <div className="nav-izquierda">
          <Link to="/comunidad" className="btn-chip enlace-chip">
            Comunidad
          </Link>
          <Link to="/coleccion" className="btn-chip enlace-chip">
            Mi colección
          </Link>
          <Link to="/logros" className="btn-chip enlace-chip">
            Logros
          </Link>
          {perfil?.esAdmin && (
            <Link to="/admin" className="btn-chip enlace-chip">
              Admin
            </Link>
          )}
          {cupo && (
            <span
              className={`insignia-cupo${cupo.restantes === 0 ? ' agotado' : ''}`}
              title={`Te quedan ${cupo.restantes} de ${cupo.limite} análisis hoy`}
            >
              {cupo.restantes}/{cupo.limite} hoy
            </span>
          )}
        </div>
        <div className="nav-derecha">
          {perfil?.apodo && (
            <Link
              to="/apodo"
              className="btn-texto enlace-texto"
              title="Cambiar tu apodo"
            >
              @{perfil.apodo}
            </Link>
          )}
          <button
            type="button"
            className="btn-texto"
            onClick={() => {
              void cerrarSesion().then(() =>
                navegar('/login', { replace: true }),
              )
            }}
          >
            Salir
          </button>
        </div>
      </nav>

      <header className="cabecera-marca">
        <h1>{NOMBRE_APP}</h1>
        <p className="lema">{LEMA_APP}</p>
      </header>

      <section className="tarjeta-subida" aria-label="Elegir foto de cielo">
        <p className="subtitulo-paso">
          1. Haz una foto al cielo o elige una de tu galería
        </p>

        <div className="acciones-foto">
          <button
            type="button"
            className="btn-primario"
            disabled={procesando || cupoAgotado}
            onClick={() => inputCamaraRef.current?.click()}
          >
            {procesando ? 'Preparando foto…' : 'Hacer foto'}
          </button>

          <button
            type="button"
            className="btn-secundario"
            disabled={procesando || cupoAgotado}
            onClick={() => inputGaleriaRef.current?.click()}
          >
            Elegir de la galería
          </button>
        </div>

        {cupoAgotado && (
          <div className="aviso-cupo-agotado" role="status">
            <p>
              Has llegado a tu límite de {cupo.limite} análisis hoy. ¡Mañana más
              nubes!
            </p>
            <Link to="/coleccion" className="btn-texto">
              Ver mi colección →
            </Link>
          </div>
        )}

        <input
          ref={inputCamaraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="oculto"
          onChange={manejarArchivo}
        />

        <input
          ref={inputGaleriaRef}
          type="file"
          accept="image/*"
          className="oculto"
          onChange={manejarArchivo}
        />

        {error && (
          <p className="mensaje-error" role="alert">
            {error}
          </p>
        )}
      </section>

      <footer className="aviso-privacidad">
        <p>
          <strong>Privacidad:</strong> tu foto se re-codifica en tu dispositivo
          para borrar cualquier dato GPS o metadato EXIF. Cuando la analices, se
          enviará a la IA únicamente para identificar la nube y tu dibujo.
        </p>
      </footer>
    </main>
  )
}
