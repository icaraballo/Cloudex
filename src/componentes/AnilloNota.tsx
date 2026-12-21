import { formatearNota } from '../lib/formato'

interface AnilloNotaProps {
  nota: number
  maximo?: number
  etiqueta: string
}

const RADIO = 26
const CIRCUNFERENCIA = 2 * Math.PI * RADIO

/** Nota en anillo: el arco amarillo crece con la nota (0 a `maximo`). */
export default function AnilloNota({
  nota,
  maximo = 10,
  etiqueta,
}: AnilloNotaProps) {
  const fraccion = Math.min(1, Math.max(0, nota / maximo))
  const texto = formatearNota(nota)

  return (
    <div className="anillo-nota" role="img" aria-label={etiqueta}>
      <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
        <circle className="anillo-fondo" cx="32" cy="32" r={RADIO} />
        <circle
          className="anillo-arco"
          cx="32"
          cy="32"
          r={RADIO}
          strokeDasharray={CIRCUNFERENCIA}
          strokeDashoffset={CIRCUNFERENCIA * (1 - fraccion)}
        />
      </svg>
      <span className="anillo-valor" aria-hidden="true">
        {texto}
      </span>
    </div>
  )
}
