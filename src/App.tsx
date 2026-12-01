import { useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { type FotoProcesada } from './lib/imagen'
import Editor from './pantallas/Editor'
import NuevaFoto from './pantallas/NuevaFoto'
import Resultado, { type SesionAnalisis } from './pantallas/Resultado'

export default function App() {
  const [fotoActiva, setFotoActiva] = useState<FotoProcesada | null>(null)
  const [sesionAnalisis, setSesionAnalisis] = useState<SesionAnalisis | null>(
    null,
  )

  useEffect(() => {
    return () => {
      if (fotoActiva) {
        URL.revokeObjectURL(fotoActiva.url)
      }
    }
  }, [fotoActiva])

  function manejarFotoLista(nuevaFoto: FotoProcesada) {
    setSesionAnalisis(null)
    setFotoActiva((anterior) => {
      if (anterior) {
        URL.revokeObjectURL(anterior.url)
      }
      return nuevaFoto
    })
  }

  function manejarLimpiarFoto() {
    setSesionAnalisis(null)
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
          <Editor
            foto={fotoActiva}
            onLimpiarFoto={manejarLimpiarFoto}
            onAnalisisListo={setSesionAnalisis}
          />
        }
      />
      <Route
        path="/resultado"
        element={
          <Resultado sesion={sesionAnalisis} onNuevaFoto={manejarLimpiarFoto} />
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
