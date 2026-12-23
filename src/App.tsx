import { useEffect, useState, type ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import BannerAvisos from './componentes/BannerAvisos'
import BarraInferior from './componentes/BarraInferior'
import { RUTA_PRIVACIDAD } from './config/app'
import { useAuth } from './lib/authContext'
import { type FotoProcesada } from './lib/imagen'
import AdminModeracion from './pantallas/AdminModeracion'
import BorrarCuenta from './pantallas/BorrarCuenta'
import Coleccion from './pantallas/Coleccion'
import Comunidad from './pantallas/Comunidad'
import DetalleComunidad from './pantallas/DetalleComunidad'
import DetalleFoto from './pantallas/DetalleFoto'
import Editor from './pantallas/Editor'
import DetalleEjemplo from './pantallas/DetalleEjemplo'
import Ejemplos from './pantallas/Ejemplos'
import ElegirApodo from './pantallas/ElegirApodo'
import Login from './pantallas/Login'
import Logros from './pantallas/Logros'
import NuevaFoto from './pantallas/NuevaFoto'
import Resultado, { type SesionAnalisis } from './pantallas/Resultado'

function RutaProtegida({
  children,
  permitirSinApodo = false,
  conBarra = false,
}: {
  children: ReactNode
  permitirSinApodo?: boolean
  conBarra?: boolean
}) {
  const { usuario, perfil, cargando, cargandoPerfil, cerrarSesion } = useAuth()
  if (cargando || (usuario && (cargandoPerfil || !perfil))) {
    return (
      <main className="pantalla-nueva">
        <p className="estado-centrado">Cargando sesión…</p>
      </main>
    )
  }
  if (!usuario) {
    return <Navigate to="/login" replace />
  }
  if (perfil?.estadoCuenta === 'expulsado') {
    return (
      <main className="pantalla-nueva">
        <section className="tarjeta-subida" role="alert">
          <h1 className="titulo-apodo">Cuenta suspendida</h1>
          <p className="texto-comentario">
            Tu acceso a Cloudex ha sido suspendido por moderación.
          </p>
          {perfil.motivoSancion && (
            <p className="ayuda-campo">Motivo: {perfil.motivoSancion}</p>
          )}
          <p className="ayuda-campo">
            También puedes{' '}
            <a href={`${RUTA_PRIVACIDAD}#borrar-cuenta`}>
              pedir que se borren tus datos
            </a>
            .
          </p>
          <button
            type="button"
            className="btn-secundario"
            onClick={() => {
              void cerrarSesion()
            }}
          >
            Cerrar sesión
          </button>
        </section>
      </main>
    )
  }
  if (!permitirSinApodo && !perfil?.apodo) {
    return <Navigate to="/apodo" replace />
  }
  return (
    <>
      {!permitirSinApodo && <BannerAvisos />}
      {conBarra ? (
        <div className="con-barra-inferior">
          {children}
          <BarraInferior />
        </div>
      ) : (
        children
      )}
    </>
  )
}

export default function App() {
  const { usuario, cargando } = useAuth()
  const { pathname } = useLocation()

  // Cada pantalla empieza arriba (si no, Resultado se abre con el scroll
  // que tenía el Editor y la foto queda fuera de la vista)
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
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
        path="/apodo"
        element={
          <RutaProtegida permitirSinApodo>
            <ElegirApodo />
          </RutaProtegida>
        }
      />
      <Route
        path="/borrar-cuenta"
        element={
          <RutaProtegida permitirSinApodo>
            <BorrarCuenta />
          </RutaProtegida>
        }
      />
      {/* Sin registrarse: nubes de muestra que van dentro de la propia web */}
      <Route path="/ejemplos" element={<Ejemplos />} />
      <Route path="/ejemplos/:id" element={<DetalleEjemplo />} />
      <Route
        path="/"
        element={
          <RutaProtegida conBarra>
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
          <RutaProtegida conBarra>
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
          <RutaProtegida conBarra>
            <Logros />
          </RutaProtegida>
        }
      />
      <Route
        path="/comunidad"
        element={
          <RutaProtegida conBarra>
            <Comunidad />
          </RutaProtegida>
        }
      />
      <Route
        path="/comunidad/:id"
        element={
          <RutaProtegida>
            <DetalleComunidad />
          </RutaProtegida>
        }
      />
      <Route
        path="/admin"
        element={
          <RutaProtegida>
            <AdminModeracion />
          </RutaProtegida>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
