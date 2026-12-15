import { useEffect, useState } from 'react'
import { useAuth } from '../lib/authContext'
import {
  listarMisAvisosPendientes,
  marcarAvisoLeido,
  type AvisoInterno,
} from '../lib/comunidad'

export default function BannerAvisos() {
  const { usuario } = useAuth()
  const [avisos, setAvisos] = useState<AvisoInterno[]>([])
  const [cerrandoId, setCerrandoId] = useState<string | null>(null)

  const uid = usuario?.id ?? null

  useEffect(() => {
    if (!uid) return
    let activo = true
    listarMisAvisosPendientes()
      .then((lista) => {
        if (activo) setAvisos(lista)
      })
      .catch(() => {})
    return () => {
      activo = false
    }
  }, [uid])

  if (!uid || avisos.length === 0) return null

  const actual = avisos[0]

  async function manejarEntendido() {
    if (!actual || cerrandoId) return
    setCerrandoId(actual.id)
    try {
      await marcarAvisoLeido(actual.id)
      setAvisos((ant) => ant.filter((a) => a.id !== actual.id))
    } catch {
      // Si falla, lo dejamos visible para reintentar
    } finally {
      setCerrandoId(null)
    }
  }

  return (
    <aside className="banner-aviso-moderacion" role="status">
      <div className="banner-aviso-cabecera">
        <span className="etiqueta-seccion etiqueta-acento">
          Aviso de moderación
          {avisos.length > 1 ? ` (1 de ${avisos.length})` : ''}
        </span>
      </div>
      <p className="texto-comentario">{actual.mensaje}</p>
      <button
        type="button"
        className="btn-secundario"
        disabled={cerrandoId === actual.id}
        onClick={manejarEntendido}
      >
        {cerrandoId === actual.id ? 'Guardando…' : 'Entendido'}
      </button>
    </aside>
  )
}
