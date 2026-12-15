import { useEffect, useState, type ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { useAuth } from './lib/authContext'
import { type FotoProcesada } from './lib/imagen'
import Coleccion from './pantallas/Coleccion'
import DetalleFoto from './pantallas/DetalleFoto'
import Editor from './pantallas/Editor'
import Login from './pantallas/Login'
import Logros from './pantallas/Logros'
import NuevaFoto from './pantallas/NuevaFoto'
import Resultado, { type SesionAnalisis } from './pantallas/Resultado'

function RutaProtegida({ children }: { children: ReactNode }) {
  const { usuario, cargando } = useAuth()
  if (cargando) {
    return (
      <main className="pantalla-nueva">
        <p className="estado-centrado">Cargando sesión…</p>
      </main>
    )
  }
  if (!usuario) {
    return <Navigate to="/login" replace />
  }
  return <>{children}</>
}

export default function App() {
  const { usuario, cargando } = useAuth()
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
      <Route
        path="/login"
        element={
          cargando ? (
            <main className="pantalla-nueva">
              <p className="estado-centrado">Cargando sesión…</p>
            </main>
          ) : usuario ? (
            <Navigate to="/" replace />
          ) : (
            <Login />
          )
        }
      />
      <Route
        path="/"
        element={
          <RutaProtegida>
            <NuevaFoto onFotoLista={manejarFotoLista} />
          </RutaProtegida>
        }
      />
      <Route
        path="/editor"
        element={
          <RutaProtegida>
            <Editor
              foto={fotoActiva}
              onLimpiarFoto={manejarLimpiarFoto}
              onAnalisisListo={setSesionAnalisis}
            />
          </RutaProtegida>
        }
      />
      <Route
        path="/resultado"
        element={
          <RutaProtegida>
            <Resultado
              sesion={sesionAnalisis}
              onNuevaFoto={manejarLimpiarFoto}
            />
          </RutaProtegida>
        }
      />
      <Route
        path="/coleccion"
        element={
          <RutaProtegida>
            <Coleccion />
          </RutaProtegida>
        }
      />
      <Route
        path="/coleccion/:id"
        element={
          <RutaProtegida>
            <DetalleFoto />
          </RutaProtegida>
        }
      />
      <Route
        path="/logros"
        element={
          <RutaProtegida>
            <Logros />
          </RutaProtegida>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
