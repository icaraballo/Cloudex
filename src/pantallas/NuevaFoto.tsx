import { useRef, useState, type ChangeEvent } from 'react'
import { useNavigate } from 'react-router'
import { LEMA_APP, NOMBRE_APP } from '../config/app'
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

  return (
    <main className="pantalla-nueva">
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
            disabled={procesando}
            onClick={() => inputCamaraRef.current?.click()}
          >
            {procesando ? 'Preparando foto…' : 'Hacer foto'}
          </button>

          <button
            type="button"
            className="btn-secundario"
            disabled={procesando}
            onClick={() => inputGaleriaRef.current?.click()}
          >
            Elegir de la galería
          </button>
        </div>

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
