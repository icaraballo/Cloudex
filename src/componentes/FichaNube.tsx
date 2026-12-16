import {
  formatearRasgoEspecial,
  formatearTituloNube,
  type TipoNube,
} from '../lib/analisis'

interface FichaNubeProps {
  tipo: TipoNube
  confianza: number
  rasgos: readonly string[]
  comentario: string
}

/** Ficha del tipo de nube: nombre, confianza, rasgos especiales y comentario. */
export default function FichaNube({
  tipo,
  confianza,
  rasgos,
  comentario,
}: FichaNubeProps) {
  return (
    <section className="ficha-nube" aria-label="Tipo de nube">
      <div className="ficha-nube-cabecera">
        <h2 className="titulo-nube">{formatearTituloNube(tipo, confianza)}</h2>
        <span className="insignia-porcentaje">{confianza} %</span>
      </div>

      {rasgos.length > 0 && (
        <div className="lista-rasgos" aria-label="Rasgos especiales">
          {rasgos.map((rasgo) => (
            <span key={rasgo} className="insignia-rasgo">
              ✦ {formatearRasgoEspecial(rasgo)}
            </span>
          ))}
        </div>
      )}

      <p className="texto-comentario">{comentario}</p>
    </section>
  )
}
