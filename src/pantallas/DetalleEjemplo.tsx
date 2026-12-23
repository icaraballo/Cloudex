import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import AnilloNota from '../componentes/AnilloNota'
import FichaNube from '../componentes/FichaNube'
import Icono from '../componentes/Icono'
import VisorFotoTrazo from '../componentes/VisorFotoTrazo'
import { ETIQUETAS_CATEGORIA_FORMA } from '../lib/analisis'
import { EJEMPLOS } from '../lib/ejemplos'

export default function DetalleEjemplo() {
  const { id } = useParams<{ id: string }>()
  const navegar = useNavigate()
  // Regla 9: la foto siempre se muestra limpia primero
  const [mostrarDibujo, setMostrarDibujo] = useState(false)

  const ejemplo = EJEMPLOS.find((e) => e.id === id)
  if (!ejemplo) return <Navigate to="/ejemplos" replace />

  const { nube } = ejemplo

  return (
    <main className="pantalla-foto pantalla-resultado">
      <section className="foto-escenario foto-escenario-detalle">
        <VisorFotoTrazo
          foto={{ url: ejemplo.foto }}
          dibujo={ejemplo.dibujo}
          mostrarDibujo={mostrarDibujo}
          alt={
            mostrarDibujo
              ? `Foto de nube con el dibujo de «${ejemplo.textoForma}»`
              : 'Foto limpia de la nube'
          }
        />
        <header className="foto-cabecera">
          <button
            type="button"
            className="btn-icono"
            aria-label="Volver a los ejemplos"
            onClick={() => navegar('/ejemplos')}
          >
            <Icono nombre="atras" />
          </button>
          <span className="chip-cristal titulo-barra">Ejemplo</span>
          <span className="hueco-icono" aria-hidden="true" />
        </header>
        <button
          type="button"
          className="chip-cristal btn-revelar"
          aria-pressed={mostrarDibujo}
          onClick={() => setMostrarDibujo((v) => !v)}
        >
          <Icono nombre={mostrarDibujo ? 'ojoTachado' : 'ojo'} tamano={18} />
          {mostrarDibujo ? 'Ocultar el dibujo' : 'Ver el dibujo'}
        </button>
      </section>

      <section className="panel-inferior" aria-label="Resultado del análisis">
        {mostrarDibujo ? (
          <>
            <div className="cabecera-forma">
              <div className="cabecera-forma-textos">
                <span className="etiqueta-seccion">
                  La forma · {ETIQUETAS_CATEGORIA_FORMA[ejemplo.categoria]}
                </span>
                <h1 className="texto-forma-usuario">«{ejemplo.textoForma}»</h1>
              </div>
              <AnilloNota
                nota={ejemplo.nota}
                etiqueta={`Nota ${ejemplo.nota} sobre 10`}
              />
            </div>
            <p className="texto-comentario">{ejemplo.comentarioForma}</p>
          </>
        ) : (
          <div className="cabecera-forma-textos">
            <h1 className="titulo-rechazo">¿Qué forma ves?</h1>
            <p className="ayuda-campo">
              Mira bien la nube y luego pulsa «Ver el dibujo».
            </p>
          </div>
        )}

        <FichaNube
          tipo={nube.tipo}
          confianza={nube.confianza}
          rasgos={nube.rasgos}
          comentario={nube.comentario}
        />

        <button
          type="button"
          className="btn-primario"
          onClick={() => navegar('/')}
        >
          Probar con mi nube
        </button>
      </section>
    </main>
  )
}
