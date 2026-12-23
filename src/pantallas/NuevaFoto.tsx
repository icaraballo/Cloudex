import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import Icono from '../componentes/Icono'
import MenuApodo from '../componentes/MenuApodo'
import PieApp from '../componentes/PieApp'
import { LIMITE_DIARIO_POR_DEFECTO, NOMBRE_APP } from '../config/app'
import { obtenerCupoHoy, type CupoHoy } from '../lib/coleccion'
import { recodificarFotoSinExif, type FotoProcesada } from '../lib/imagen'

interface NuevaFotoProps {
  onFotoLista: (foto: FotoProcesada) => void
}

export default function NuevaFoto({ onFotoLista }: NuevaFotoProps) {
  const navegar = useNavigate()
  const inputCamaraRef = useRef<HTMLInputElement | null>(null)
  const inputGaleriaRef = useRef<HTMLInputElement | null>(null)

  const [procesando, setProcesando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [cupo, setCupo] = useState<CupoHoy | null>(null)
  const [mostrarPrivacidad, setMostrarPrivacidad] = useState(false)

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
  const bloqueado = procesando || cupoAgotado

  return (
    <main className="pantalla-cielo">
      <header className="cielo-cabecera">
        <MenuApodo />
        {cupo && (
          <span
            className={`chip-cristal insignia-cupo${cupo.restantes === 0 ? ' agotado' : ''}`}
            title={`Te quedan ${cupo.restantes} de ${cupo.limite} análisis hoy`}
          >
            {cupo.restantes}/{cupo.limite} hoy
          </span>
        )}
      </header>

      <section className="cielo-centro" aria-label="Elegir foto de cielo">
        <h1 className="cielo-marca">{NOMBRE_APP}</h1>
        <p className="cielo-titular">
          Haz una foto al cielo o elige una de tu galería
        </p>

        {cupoAgotado && (
          <div className="aviso-cristal" role="status">
            <p>
              Has llegado a tu límite de {cupo.limite} análisis hoy. ¡Mañana más
              nubes!
            </p>
            <Link to="/coleccion" className="btn-texto">
              Ver mi colección →
            </Link>
          </div>
        )}

        {mostrarPrivacidad && (
          <div className="aviso-cristal" id="aviso-privacidad" role="note">
            <p>
              <strong>Privacidad:</strong> tu foto se re-codifica en tu
              dispositivo para borrar cualquier dato GPS o metadato EXIF. Cuando
              la analices, se enviará a la IA únicamente para identificar la
              nube y tu dibujo.
            </p>
          </div>
        )}

        {error && (
          <p className="mensaje-error aviso-cristal" role="alert">
            {error}
          </p>
        )}
      </section>

      <div className="cielo-acciones">
        <button
          type="button"
          className="btn-redondo"
          aria-label="Elegir de la galería"
          disabled={bloqueado}
          onClick={() => inputGaleriaRef.current?.click()}
        >
          <Icono nombre="galeria" />
        </button>

        <button
          type="button"
          className={`btn-obturador${procesando ? ' procesando' : ''}`}
          aria-label={procesando ? 'Preparando foto…' : 'Hacer foto'}
          disabled={bloqueado}
          onClick={() => inputCamaraRef.current?.click()}
        >
          {procesando && <span className="spinner" aria-hidden="true" />}
        </button>

        <button
          type="button"
          className={`btn-redondo${mostrarPrivacidad ? ' activo' : ''}`}
          aria-label="Aviso de privacidad"
          aria-expanded={mostrarPrivacidad}
          aria-controls="aviso-privacidad"
          onClick={() => setMostrarPrivacidad((v) => !v)}
        >
          <Icono nombre="candado" />
        </button>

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
      </div>

      <PieApp />
    </main>
  )
}
