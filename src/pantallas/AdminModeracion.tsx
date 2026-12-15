import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import VisorFotoTrazo from '../componentes/VisorFotoTrazo'
import { useAuth } from '../lib/authContext'
import {
  listarCasosAdmin,
  MOTIVOS_REPORTE,
  resolverCasoAdmin,
  type CasoAdmin,
  type MotivoReporte,
} from '../lib/comunidad'
import { type EstadoCuenta } from '../lib/perfil'

function etiquetaMotivo(motivo: MotivoReporte): string {
  return MOTIVOS_REPORTE.find((m) => m.valor === motivo)?.etiqueta ?? motivo
}

function etiquetaEstadoCuenta(estado: EstadoCuenta): string {
  if (estado === 'expulsado') return 'Expulsado'
  if (estado === 'restringido_comunidad') return 'Restringido en Comunidad'
  return 'Activo'
}

interface TarjetaCasoAdminProps {
  caso: CasoAdmin
  onResuelto: () => void
}

function TarjetaCasoAdmin({ caso, onResuelto }: TarjetaCasoAdminProps) {
  const [mostrarDibujo, setMostrarDibujo] = useState(false)
  const [accionFoto, setAccionFoto] = useState<'aprobar' | 'retirar' | 'sin_cambio'>(
    caso.estadoModeracion === 'en_revision' ? 'retirar' : 'aprobar',
  )
  const [motivoFoto, setMotivoFoto] = useState(caso.motivoRetirada ?? '')
  const [mensajeAviso, setMensajeAviso] = useState('')
  const [accionUsuario, setAccionUsuario] = useState<EstadoCuenta | ''>('')
  const [motivoSancion, setMotivoSancion] = useState(
    caso.autorMotivoSancion ?? '',
  )
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function manejarAplicar() {
    if (guardando) return
    setGuardando(true)
    setError(null)
    try {
      await resolverCasoAdmin({
        fotoId: caso.fotoId,
        accionFoto,
        motivoFoto,
        mensajeAviso,
        accionUsuario: accionUsuario || null,
        motivoSancion,
      })
      onResuelto()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo resolver el caso.',
      )
      setGuardando(false)
    }
  }

  return (
    <article className="tarjeta-resultado tarjeta-caso-admin">
      <div className="cabecera-tarjeta">
        <span className="etiqueta-seccion">@{caso.autorApodo}</span>
        <span
          className={`insignia-visibilidad${caso.estadoModeracion === 'en_revision' ? ' publica' : ''}`}
        >
          {caso.estadoModeracion === 'en_revision'
            ? 'En revisión (oculta)'
            : caso.estadoModeracion === 'retirada'
              ? 'Retirada'
              : 'Activa'}
        </span>
      </div>

      {caso.urlFirmada && (
        <>
          <VisorFotoTrazo
            foto={{ url: caso.urlFirmada }}
            dibujo={caso.trazo}
            mostrarDibujo={mostrarDibujo}
            alt={`Foto reportada de @${caso.autorApodo}`}
          />
          <button
            type="button"
            className="btn-secundario"
            onClick={() => setMostrarDibujo((v) => !v)}
          >
            {mostrarDibujo ? 'Ocultar dibujo' : 'Ver dibujo del autor'}
          </button>
        </>
      )}

      <p className="texto-forma-usuario">«{caso.textoForma}»</p>

      <div className="bloque-info-admin">
        <p className="ayuda-campo">
          <strong>Historial del autor:</strong> estado{' '}
          <strong>{etiquetaEstadoCuenta(caso.autorEstadoCuenta)}</strong> ·{' '}
          {caso.autorFotosRetiradas}{' '}
          {caso.autorFotosRetiradas === 1
            ? 'foto retirada'
            : 'fotos retiradas'}{' '}
          · {caso.autorAvisosTotales}{' '}
          {caso.autorAvisosTotales === 1 ? 'aviso enviado' : 'avisos enviados'}
        </p>

        {caso.veredictoIAModeracion && (
          <p className="ayuda-campo">
            <strong>Veredicto IA ({caso.veredictoIAModeracion}):</strong>{' '}
            {caso.comentarioIAModeracion}
          </p>
        )}

        {caso.reportes.length > 0 && (
          <div className="lista-reportes-admin">
            <span className="etiqueta-campo">
              Reportes pendientes ({caso.reportesPendientes}):
            </span>
            <ul className="lista-novedades-logros">
              {caso.reportes.map((r) => (
                <li key={r.id} className="ayuda-campo">
                  <strong>{etiquetaMotivo(r.motivo)}</strong> (@
                  {r.reportador_apodo})
                  {r.detalle ? ` — «${r.detalle}»` : ''}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="formulario-apodo">
        <label className="etiqueta-campo">
          Acción sobre la foto
          <select
            className="selector-filtro"
            value={accionFoto}
            onChange={(e) =>
              setAccionFoto(
                e.target.value as 'aprobar' | 'retirar' | 'sin_cambio',
              )
            }
            disabled={guardando}
          >
            <option value="aprobar">
              Aprobar (desestimar reportes y mantener en Comunidad)
            </option>
            <option value="retirar">
              Retirar de Comunidad (ocultar definitivamente)
            </option>
            <option value="sin_cambio">Sin cambio sobre la foto</option>
          </select>
        </label>

        {accionFoto === 'retirar' && (
          <input
            type="text"
            className="campo-texto"
            placeholder="Motivo visible para el autor (opcional)"
            value={motivoFoto}
            onChange={(e) => setMotivoFoto(e.target.value)}
            disabled={guardando}
          />
        )}

        <label className="etiqueta-campo">
          Enviar comentario / aviso al autor (opcional)
          <input
            type="text"
            className="campo-texto"
            placeholder="Le aparecerá en su app hasta que pulse Entendido"
            maxLength={500}
            value={mensajeAviso}
            onChange={(e) => setMensajeAviso(e.target.value)}
            disabled={guardando}
          />
        </label>

        {!caso.autorEsAdmin && (
          <>
            <label className="etiqueta-campo">
              Acción sobre @{caso.autorApodo}
              <select
                className="selector-filtro"
                value={accionUsuario}
                onChange={(e) =>
                  setAccionUsuario(e.target.value as EstadoCuenta | '')
                }
                disabled={guardando}
              >
                <option value="">Mantener estado actual</option>
                <option value="activo">Dejar cuenta activa</option>
                <option value="restringido_comunidad">
                  Restringir en Comunidad (solo uso privado)
                </option>
                <option value="expulsado">Expulsar de la app</option>
              </select>
            </label>

            {(accionUsuario === 'restringido_comunidad' ||
              accionUsuario === 'expulsado') && (
              <input
                type="text"
                className="campo-texto"
                placeholder="Motivo de la sanción (opcional)"
                value={motivoSancion}
                onChange={(e) => setMotivoSancion(e.target.value)}
                disabled={guardando}
              />
            )}
          </>
        )}

        {error && (
          <p className="mensaje-error" role="alert">
            {error}
          </p>
        )}

        <button
          type="button"
          className="btn-primario"
          disabled={guardando}
          onClick={manejarAplicar}
        >
          {guardando ? 'Aplicando…' : 'Aplicar resolución'}
        </button>
      </div>
    </article>
  )
}

export default function AdminModeracion() {
  const navegar = useNavigate()
  const { perfil } = useAuth()

  const [casos, setCasos] = useState<CasoAdmin[]>([])
  const [pestana, setPestana] = useState<'pendientes' | 'ia_ok' | 'retiradas'>(
    'pendientes',
  )
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [recarga, setRecarga] = useState(0)

  const esAdmin = Boolean(perfil?.esAdmin)

  useEffect(() => {
    if (!esAdmin) return
    let activo = true
    listarCasosAdmin()
      .then((lista) => {
        if (activo) {
          setCasos(lista)
          setCargando(false)
        }
      })
      .catch((err) => {
        if (activo) {
          setError(
            err instanceof Error
              ? err.message
              : 'No se pudo cargar el buzón de moderación.',
          )
          setCargando(false)
        }
      })
    return () => {
      activo = false
    }
  }, [esAdmin, recarga])

  if (!esAdmin) {
    return <Navigate to="/" replace />
  }

  const pendientes = casos.filter(
    (c) =>
      c.estadoModeracion === 'en_revision' ||
      (c.estadoModeracion === 'activa' &&
        c.reportesPendientes > 0 &&
        c.veredictoIAModeracion !== 'ok'),
  )
  const revisadasIAOk = casos.filter(
    (c) =>
      c.estadoModeracion === 'activa' &&
      c.reportesPendientes > 0 &&
      c.veredictoIAModeracion === 'ok',
  )
  const retiradas = casos.filter((c) => c.estadoModeracion === 'retirada')

  const listaActual =
    pestana === 'pendientes'
      ? pendientes
      : pestana === 'ia_ok'
        ? revisadasIAOk
        : retiradas

  return (
    <main className="pantalla-resultado">
      <header className="barra-superior">
        <button
          type="button"
          className="btn-texto"
          onClick={() => navegar('/comunidad')}
        >
          ← Comunidad
        </button>
        <span className="titulo-barra">Buzón Admin</span>
        <button
          type="button"
          className="btn-texto"
          onClick={() => {
            setCargando(true)
            setRecarga((n) => n + 1)
          }}
        >
          Actualizar
        </button>
      </header>

      <div className="grupo-orden" role="tablist" aria-label="Secciones admin">
        <button
          type="button"
          role="tab"
          aria-selected={pestana === 'pendientes'}
          className={`btn-chip${pestana === 'pendientes' ? ' activo' : ''}`}
          onClick={() => setPestana('pendientes')}
        >
          Pendientes ({pendientes.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={pestana === 'ia_ok'}
          className={`btn-chip${pestana === 'ia_ok' ? ' activo' : ''}`}
          onClick={() => setPestana('ia_ok')}
        >
          IA dijo OK ({revisadasIAOk.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={pestana === 'retiradas'}
          className={`btn-chip${pestana === 'retiradas' ? ' activo' : ''}`}
          onClick={() => setPestana('retiradas')}
        >
          Retiradas ({retiradas.length})
        </button>
      </div>

      {cargando && <p className="estado-centrado">Cargando buzón…</p>}

      {error && (
        <p className="mensaje-error" role="alert">
          {error}
        </p>
      )}

      {!cargando && !error && listaActual.length === 0 && (
        <section className="estado-vacio">
          <p>No hay casos en esta sección. Todo en orden.</p>
        </section>
      )}

      {!cargando &&
        listaActual.map((caso) => (
          <TarjetaCasoAdmin
            key={caso.fotoId}
            caso={caso}
            onResuelto={() => {
              setCargando(true)
              setRecarga((n) => n + 1)
            }}
          />
        ))}
    </main>
  )
}
