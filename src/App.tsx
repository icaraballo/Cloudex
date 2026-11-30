import { useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { type FotoProcesada } from './lib/imagen'
import Editor from './pantallas/Editor'
import NuevaFoto from './pantallas/NuevaFoto'

export default function App() {
  const [fotoActiva, setFotoActiva] = useState<FotoProcesada | null>(null)

  useEffect(() => {
    return () => {
      if (fotoActiva) {
        URL.revokeObjectURL(fotoActiva.url)
      }
    }
  }, [fotoActiva])

  function manejarFotoLista(nuevaFoto: FotoProcesada) {
    setFotoActiva((anterior) => {
      if (anterior) {
        URL.revokeObjectURL(anterior.url)
      }
      return nuevaFoto
    })
  }

  function manejarLimpiarFoto() {
    setFotoActiva((anterior) => {
      if (anterior) {
        URL.revokeObjectURL(anterior.url)
      }
      return null
    })
  }

  return (
    <Routes>
      <Route path="/" element={<NuevaFoto onFotoLista={manejarFotoLista} />} />
      <Route
        path="/editor"
        element={
          <Editor foto={fotoActiva} onLimpiarFoto={manejarLimpiarFoto} />
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
